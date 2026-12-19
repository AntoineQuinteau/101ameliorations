import { test, expect } from '@playwright/test'
import { INITIAL_MAP_CENTER } from '../src/config/serviceArea'
import { dismissInstallBanner } from './support/dismissInstallBanner'
import { stubReportRow } from './support/stubReportRow'

// Throwaway: only exists to prove the configured browser executable
// actually launches before building the real specs. Safe to keep — cheap
// and catches a broken browser/config combo immediately.
test('map page loads', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveTitle(/101am/i)
})

// Spec §6.1 follow-up: the maps.me-style icon control set. Covers presence
// and basic interaction, not visual layout (see docs/plans — manual check
// on a real phone covers overlap/positioning).
test('map floating controls are present and interactive', async ({ page }) => {
  await page.goto('/')
  await dismissInstallBanner(page)

  const layerButton = page.getByRole('button', { name: 'Vue satellite' })
  const filtersButton = page.getByRole('button', { name: 'Filtres' })
  // exact: true — "Zoomer" would otherwise substring-match "Dézoomer" too.
  const zoomInButton = page.getByRole('button', { name: 'Zoomer', exact: true })
  const zoomOutButton = page.getByRole('button', { name: 'Dézoomer' })
  const locateButton = page.getByRole('button', { name: 'Me localiser' })

  await expect(layerButton).toBeVisible()
  await expect(filtersButton).toBeVisible()
  await expect(zoomInButton).toBeVisible()
  await expect(zoomOutButton).toBeVisible()
  await expect(locateButton).toBeVisible()
  await expect(page.getByRole('link', { name: 'Se connecter' })).toBeVisible()

  // Layer toggle keeps a stable accessible name (see MapLayerToggle's
  // docblock on why — a toggle's name shouldn't flip with its own pressed
  // state) and instead communicates the switch via aria-pressed.
  await expect(layerButton).toHaveAttribute('aria-pressed', 'false')
  await layerButton.click()
  await expect(layerButton).toHaveAttribute('aria-pressed', 'true')

  // Zoom buttons actually drive the Leaflet map, not just render: the
  // initial zoom is 10 (INITIAL_MAP_ZOOM) and the configured minimum is 8
  // (MIN_MAP_ZOOM, src/config/serviceArea.ts) — enough zoom-outs reach it
  // and the button disables itself there, same as the "+" button at the max.
  // Leaflet's zoomOut() animates (~250ms, longer under CI load) and a
  // second call while that animation is still running is a no-op rather
  // than queued, so clicking in a tight loop with no wait can swallow
  // clicks and get stuck short of the minimum. expect.poll retries the
  // click itself (not just the assertion) until the button actually reaches
  // `disabled`, which tolerates however many of those clicks land — a short
  // per-click timeout (rather than Playwright's default) keeps a click that
  // lands just as the button disables from hanging until the button becomes
  // enabled again, which it never will.
  await expect(zoomOutButton).toBeEnabled()
  await expect
    .poll(
      async () => {
        await zoomOutButton.click({ timeout: 1_000 }).catch(() => {})
        return zoomOutButton.isDisabled()
      },
      { timeout: 10_000 },
    )
    .toBe(true)
})

// "À propos" sheet (spec §6.1): the one entry point to the export and the
// legal/privacy pages, replacing the three footer chips.
test('about sheet opens from the map and links to export, legal and privacy pages', async ({
  page,
}) => {
  await page.goto('/')
  await dismissInstallBanner(page)

  // Wait for the map controls first: a count of 0 straight after goto would
  // pass before anything has rendered.
  const aboutButton = page.getByRole('button', { name: 'À propos' })
  await expect(aboutButton).toBeVisible()

  // The old footer chips are gone; their targets now live in the sheet.
  await expect(page.getByRole('link', { name: 'Mentions légales' })).toHaveCount(0)

  await aboutButton.click()
  await expect(aboutButton).toHaveAttribute('aria-pressed', 'true')

  await expect(page.getByRole('link', { name: /Export des données/ })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Mentions légales' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Politique de confidentialité' })).toBeVisible()

  // Escape closes it.
  await page.keyboard.press('Escape')
  await expect(page.getByRole('link', { name: 'Mentions légales' })).toHaveCount(0)

  await aboutButton.click()
  await page.getByRole('link', { name: 'Mentions légales' }).click()
  await expect(page).toHaveURL(/\/mentions-legales$/)
})

// Status guide (spec §6.1): public, reached from the About sheet.
test('about sheet opens the status guide', async ({ page }) => {
  await page.goto('/')
  await dismissInstallBanner(page)

  await page.getByRole('button', { name: 'À propos' }).click()
  await page.getByRole('link', { name: 'Statuts et rôles' }).click()
  await expect(page).toHaveURL(/\/statuts$/)
  await expect(page.getByRole('heading', { name: 'Statuts et rôles', level: 1 })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Toutes les permissions' })).toBeVisible()
  // The staff-only line stays on /admin.
  await expect(page.getByText(/apparaît dans l'onglet « À trier »/)).toHaveCount(0)
  await expect(
    page.getByText("Vérifié par l'association et transmis à la collectivité concernée."),
  ).toBeVisible()
})

// Spec §6.7: only the desktop filters card carries the export link; on mobile
// the About sheet is the way to it (covered above).
test('filters panel links to the data export on desktop only', async ({ page, isMobile }) => {
  await page.goto('/')
  await dismissInstallBanner(page)

  await page.getByRole('button', { name: 'Filtres' }).click()
  const exportLink = page.getByRole('link', { name: /Télécharger toutes les données/ })
  if (isMobile) {
    await expect(page.getByRole('dialog', { name: 'Filtres' })).toBeVisible()
    await expect(exportLink).toHaveCount(0)
    return
  }
  await exportLink.click()
  await expect(page).toHaveURL(/\/export$/)
})

test('staff admin shortcut is not offered to a signed-out visitor', async ({ page }) => {
  await page.goto('/')
  await dismissInstallBanner(page)

  // AdminShortcut renders nothing until auth has resolved, so a count of 0 right
  // after goto proves nothing: wait for something that only appears afterwards.
  await expect(page.getByRole('link', { name: 'Se connecter' })).toBeVisible()
  await expect(page.getByRole('link', { name: /^Administration/ })).toHaveCount(0)
})

// A click on the map while the About sheet is open only dismisses the sheet,
// like clicking outside a popover; it must not also drop a report pin.
test('clicking the map with the About sheet open only closes it', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a long press, not a click, picks a point on touch devices')

  // No report on the map: a marker or cluster that happens to sit under the
  // clicked point (any report near the centre, seeded or left by another
  // spec) would take the click and open its own detail instead.
  await page.route('**/rest/v1/rpc/reports_in_bbox*', (route) => route.fulfill({ json: [] }))
  await page.goto('/')
  await dismissInstallBanner(page)

  const aboutButton = page.getByRole('button', { name: 'À propos' })
  await expect(aboutButton).toBeVisible()
  await aboutButton.click()
  await expect(page.getByRole('dialog', { name: 'À propos' })).toBeVisible()

  const reportHere = page.getByRole('button', { name: 'Signaler ici', exact: true })
  await page.mouse.click(640, 300)
  await expect(page.getByRole('dialog', { name: 'À propos' })).toHaveCount(0)
  await expect(reportHere).toHaveCount(0)

  // The next click is a normal pick again.
  await page.mouse.click(640, 300)
  await expect(reportHere).toBeVisible()
})

// The hover preview opens at the bottom of the screen, so for a marker down
// there it opens right under the pointer. It must not take the pointer from
// the marker: the marker would lose its hover, the preview would close, and
// the two would flicker for as long as the pointer stayed.
test('the hover preview does not take the pointer from the marker under it', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'no hover on touch')

  // About 0.00025° of latitude per pixel at the desktop initial zoom (12):
  // this puts the marker some 280px below the centre, where the preview opens.
  const [lat, lng] = INITIAL_MAP_CENTER
  await page.route('**/rest/v1/rpc/reports_in_bbox*', (route) =>
    route.fulfill({ json: [stubReportRow(lat - 0.07, lng)] }),
  )
  await page.goto('/')
  await dismissInstallBanner(page)

  const marker = page.locator('.leaflet-marker-icon.leaflet-interactive').first()
  await marker.hover()
  const previewTitle = page.getByRole('heading', { name: 'Signalement de test' })
  await expect(previewTitle).toBeVisible()

  const markerBox = await marker.boundingBox()
  const titleBox = await previewTitle.boundingBox()
  if (!markerBox || !titleBox) throw new Error('marker or preview not laid out')
  const x = markerBox.x + markerBox.width / 2
  const y = markerBox.y + markerBox.height / 2
  // Guards the test itself: the marker has to be under the preview.
  expect(y).toBeGreaterThan(titleBox.y)

  const hitsMarker = await page.evaluate(
    ([px, py]) =>
      document.elementFromPoint(px, py)?.closest('.leaflet-marker-icon.leaflet-interactive') !=
      null,
    [x, y],
  )
  expect(hitsMarker).toBe(true)
})
