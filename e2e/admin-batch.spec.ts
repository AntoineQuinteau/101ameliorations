import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { loginAs } from './support/login'
import { staffEmail } from './support/staff'

/**
 * Selection and batch actions of /admin (spec §6.6, §9 step 10): select the
 * page, export the selection as the transmission CSV, change its status in
 * one go, and see the reports the chosen status leaves out listed apart.
 *
 * Works on reports this test creates itself, with a title marker unique to
 * the run, and filters the table down to them through the search: the seed's
 * reports are shared with every other spec running in parallel.
 */

interface Api {
  restUrl: string
  apikey: string
  accessToken: string
}

/** Where and how the app reaches Supabase, read off one of its own requests
 * (so the spec needs no configuration of its own), with the signed-in
 * user's token (the app keeps its session in localStorage). Call it with
 * `action` being the navigation that makes the app query the database. */
async function captureApi(page: Page, action: () => Promise<unknown>): Promise<Api> {
  const request = page.waitForRequest((req) => req.url().includes('/rest/v1/reports_public'))
  await action()
  const captured = await request
  const accessToken = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((name) => name.endsWith('-auth-token'))
    const session = JSON.parse(localStorage.getItem(key ?? '') ?? '{}') as {
      access_token?: string
    }
    return session.access_token ?? ''
  })
  return {
    restUrl: `${new URL(captured.url()).origin}/rest/v1`,
    apikey: captured.headers()['apikey'] ?? '',
    accessToken,
  }
}

/** Creates a `new` report through `create_report`, as the signed-in user. */
async function createReport(page: Page, api: Api, title: string): Promise<void> {
  const response = await page.request.post(`${api.restUrl}/rpc/create_report`, {
    headers: { apikey: api.apikey, authorization: `Bearer ${api.accessToken}` },
    data: {
      lat: 43.49,
      lng: -1.47,
      category: 'category_1',
      category_other: null,
      importance: 'medium',
      title,
      description: null,
      proposed_solution: null,
    },
  })
  expect(response.status()).toBe(200)
}

/** The visible selection checkbox of the page (table header from 768px, the
 * "Toute la page" box above the cards below). */
function pageCheckbox(page: Page) {
  return page
    .getByRole('checkbox', { name: 'Sélectionner les signalements de cette page' })
    .locator('visible=true')
}

function reportCheckbox(page: Page, ref: string) {
  return page.getByRole('checkbox', { name: `Sélectionner ${ref}` }).locator('visible=true')
}

/** The references listed, in the visible layout. */
async function listedRefs(page: Page): Promise<string[]> {
  const labels = await page
    .getByRole('checkbox', { name: /^Sélectionner S\d+$/ })
    .locator('visible=true')
    .evaluateAll((boxes) => boxes.map((box) => box.getAttribute('aria-label') ?? ''))
  return labels.map((label) => label.replace('Sélectionner ', ''))
}

test('a moderator exports a selection and changes its status by batch', async ({ page }) => {
  await page.goto('/login')
  await loginAs(page, staffEmail('moderator'))
  const api = await captureApi(page, () => page.goto('/admin'))

  const marker = `Lot e2e ${Date.now()}-${Math.floor(Math.random() * 1e6)}`
  for (const index of [1, 2, 3]) await createReport(page, api, `${marker} n${index}`)

  await page.goto(`/admin?q=${encodeURIComponent(marker)}`)
  await expect.poll(() => listedRefs(page)).toHaveLength(3)
  const [first, second, third] = await listedRefs(page)

  // Select the whole page: the action bar counts it.
  await pageCheckbox(page).check()
  const bar = page.getByRole('region', { name: 'Actions sur la sélection' })
  await expect(bar.getByText('3 signalements sélectionnés')).toBeVisible()

  // Export: the transmission CSV, one line per report, in reference order.
  const downloadPromise = page.waitForEvent('download')
  await bar.getByRole('button', { name: 'Exporter la sélection' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(
    /^101ameliorations-[a-z0-9-]+-\d{4}-\d{2}-\d{2}\.csv$/,
  )
  const csv = await readFile(await download.path(), 'utf8')
  const lines = csv.replace(/^\uFEFF/, '').split('\r\n')
  expect(lines[0]).toMatch(/^Référence;Lien fiche;Latitude;Longitude;Adresse;Commune;/)
  expect(lines.slice(1).map((line) => line.split(';')[0])).toEqual(
    [first, second, third].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1))),
  )
  // Exporting changes nothing: the selection is still there.
  await expect(bar.getByText('3 signalements sélectionnés')).toBeVisible()

  // Transmit two of them: the dialog asks for a recipient, and confirming
  // waits for the file to be downloaded, which freezes the list.
  await reportCheckbox(page, third).uncheck()
  await expect(bar.getByText('2 signalements sélectionnés')).toBeVisible()
  await bar.getByRole('button', { name: 'Transmettre' }).click()
  const transmission = page.getByRole('dialog', { name: 'Transmettre à une collectivité' })
  await expect(transmission.getByText('2 nouveaux signalements, 0 relances')).toBeVisible()
  const confirm = transmission.getByRole('button', { name: 'Confirmer l’envoi' })
  await expect(confirm).toBeDisabled()
  const recipient = `Mairie e2e ${Date.now()}`
  await transmission.getByLabel('Destinataire').fill(recipient)
  const transmissionDownload = page.waitForEvent('download')
  await transmission.getByRole('button', { name: 'Télécharger le CSV' }).click()
  await transmissionDownload
  await expect(
    transmission.getByText('La liste est figée sur le fichier téléchargé.'),
  ).toBeVisible()
  await expect(
    transmission.getByText(
      `2 signalements passeront à « Transmis », 0 relances seront enregistrées. Confirmez-vous avoir envoyé le fichier à ${recipient} ?`,
    ),
  ).toBeVisible()
  await confirm.click()
  await expect(transmission).toBeHidden()
  await expect(
    page.getByText(
      `Transmission à ${recipient} enregistrée : 2 signalements transmis, 0 relances.`,
    ),
  ).toBeVisible()
  await expect(bar).toBeHidden()

  // "Transmis" is never offered by hand.
  await pageCheckbox(page).check()
  await bar.getByRole('button', { name: 'Changer le statut' }).click()
  let dialog = page.getByRole('dialog', { name: 'Changer le statut de la sélection' })
  expect(
    await dialog.getByLabel('Nouveau statut').locator('option:not([disabled])').allInnerTexts(),
  ).not.toContain('Transmis')
  await dialog.getByRole('button', { name: 'Annuler' }).click()

  // Reject the page: the two transmitted reports may not be rejected, so the
  // dialog lists them apart and only the new one changes.
  await bar.getByRole('button', { name: 'Changer le statut' }).click()
  dialog = page.getByRole('dialog', { name: 'Changer le statut de la sélection' })
  await dialog.getByLabel('Nouveau statut').selectOption({ label: 'Rejeté' })
  await expect(dialog.getByText('1 signalement passera à « Rejeté ».')).toBeVisible()
  await expect(
    dialog.getByText(
      '2 signalements ne peuvent pas passer à « Rejeté » et seront retirés de la sélection :',
    ),
  ).toBeVisible()
  await expect(dialog.getByText(new RegExp(`^${first} — .*\\(Transmis\\)$`))).toBeVisible()
  await dialog.getByLabel('Note commune (facultative)').fill('Hors périmètre')
  await dialog.getByRole('button', { name: 'Changer 1 statut' }).click()
  await expect(page.getByText('1 signalement est passé à « Rejeté ».')).toBeVisible()

  // The report's history shows the batch change with its note.
  await page.goto(`/s${third.slice(1)}`)
  const history = page.getByRole('region', { name: 'Historique des statuts' })
  await expect(history.getByText('Hors périmètre')).toBeVisible()
})

test('an authority is offered only its own transitions', async ({ page }) => {
  await page.goto('/login')
  await loginAs(page, staffEmail('authority'))
  const api = await captureApi(page, () => page.goto('/admin'))

  const marker = `Lot e2e autorite ${Date.now()}-${Math.floor(Math.random() * 1e6)}`
  await createReport(page, api, `${marker} n1`)
  await page.goto(`/admin?q=${encodeURIComponent(marker)}`)
  await expect.poll(() => listedRefs(page)).toHaveLength(1)

  await pageCheckbox(page).check()
  const bar = page.getByRole('region', { name: 'Actions sur la sélection' })
  await bar.getByRole('button', { name: 'Changer le statut' }).click()
  const dialog = page.getByRole('dialog', { name: 'Changer le statut de la sélection' })
  const options = await dialog
    .getByLabel('Nouveau statut')
    .locator('option:not([disabled])')
    .allInnerTexts()
  expect(options).toEqual(['Pris en compte'])
})
