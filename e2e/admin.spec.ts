import { test, expect } from '@playwright/test'
import { loginAs } from './support/login'
import { staffEmail } from './support/staff'

/**
 * /admin (spec §6.6). The roles tab is admin-only — see
 * src/features/admin/AdminPage.tsx's `isAdmin = role === 'admin'` gate,
 * which conditionally renders both the "Rôles" tab button and its content.
 */
test.describe('admin', () => {
  test('admin sees the report table, triage queue, and roles tab', async ({ page, isMobile }) => {
    await page.goto('/login')
    await loginAs(page, staffEmail('admin'))

    await page.goto('/admin')
    await expect(page.getByRole('heading', { name: 'Administration' })).toBeVisible()

    // Report listing (default tab): a table from 768px, a card list below.
    if (isMobile) {
      await expect(page.getByRole('list', { name: 'Signalements' })).toBeVisible()
      await expect(page.getByRole('table')).toBeHidden()
    } else {
      await expect(page.getByRole('table')).toBeVisible()
      await expect(page.locator('tbody tr').first()).toBeVisible()
    }

    // Triage queue tab.
    await page.getByRole('button', { name: 'À trier' }).click()
    await expect(
      page.getByText('Signalements « nouveau » depuis plus de 7 jours, sans suite pour le moment.'),
    ).toBeVisible()

    // Roles tab: visible and functional for admin. RoleManagement has no
    // <h2> of its own (fr.admin.roles.title is defined but unused there —
    // see the AdminPage tab button, which already says "Rôles"), so assert
    // on its search form instead.
    const rolesTabButton = page.getByRole('button', { name: 'Rôles' })
    await expect(rolesTabButton).toBeVisible()
    await rolesTabButton.click()
    await expect(page.getByLabel('Adresse email')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Rechercher' })).toBeVisible()
  })

  test('moderator does not see the roles tab', async ({ page }) => {
    await page.goto('/login')
    await loginAs(page, staffEmail('moderator'))

    await page.goto('/admin')
    await expect(page.getByRole('heading', { name: 'Administration' })).toBeVisible()

    // Report table and triage queue are still visible for a moderator...
    await expect(page.getByRole('button', { name: 'Signalements' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'À trier' })).toBeVisible()

    // ...but the roles tab must not be, per the permissions table (spec §2:
    // "Gérer les rôles" is admin-only).
    await expect(page.getByRole('button', { name: 'Rôles' })).toHaveCount(0)
  })

  test('the commune filter narrows the listing and is kept in the URL', async ({ page }) => {
    await page.goto('/login')
    await loginAs(page, staffEmail('moderator'))
    await page.goto('/admin')

    const select = page.getByLabel('Commune')
    // The seed's reports are located: at least one commune besides "any".
    await expect.poll(async () => select.locator('option').count()).toBeGreaterThan(1)
    const option = select.locator('option').nth(1)
    const value = await option.getAttribute('value')
    const label = (await option.innerText()).replace(/ \(\d+\)$/, '')
    // The listing keeps the previous rows on screen, marked `aria-busy`, while
    // the filtered ones load: "not busy" only means the new rows are shown
    // once the filtered request has answered — checked any earlier, it can
    // still be the unfiltered page, whose first row is in another commune.
    const filtered = page.waitForResponse(
      (res) =>
        res.request().method() === 'GET' &&
        res.url().includes('/rest/v1/reports_public') &&
        res.url().includes(`insee_code=eq.${value}`),
    )
    await select.selectOption(value!)
    await expect(page).toHaveURL(new RegExp(`commune=${value}`))
    await filtered
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0)

    // Every report listed is in that commune: its detail page says so.
    await page.locator('a[href^="/s"]:visible').first().click()
    await expect(page.getByText(`Commune : ${label}`)).toBeVisible()
  })

  for (const role of ['moderator', 'authority'] as const) {
    test(`${role} sees the help tab on roles and statuses`, async ({ page }) => {
      await page.goto('/login')
      await loginAs(page, staffEmail(role))
      await page.goto('/admin')

      await page.getByRole('button', { name: 'Aide', exact: true }).click()
      await expect(page).toHaveURL(/tab=help/)
      // The same guide as the public /statuts page, plus the staff-only line.
      await expect(
        page.getByRole('heading', { name: 'Ce que veut dire chaque statut' }),
      ).toBeVisible()
      await expect(page.getByRole('heading', { name: 'Toutes les permissions' })).toBeVisible()
      await expect(page.getByText(/apparaît dans l'onglet « À trier »/)).toBeVisible()
    })
  }

  // Both entry points are offered to staff on every device; the route itself
  // is guarded by RequireRole and RLS.
  for (const role of ['admin', 'moderator', 'authority'] as const) {
    test(`${role} can reach /admin from the map shortcut and from /me`, async ({ page }) => {
      await page.goto('/login')
      await loginAs(page, staffEmail(role))
      await page.goto('/')

      await page.getByRole('link', { name: /^Administration/ }).click()
      await expect(page).toHaveURL(/\/admin$/)
      await expect(page.getByRole('heading', { name: 'Administration' })).toBeVisible()

      await page.goto('/me')
      await page.getByRole('link', { name: "Accéder à l'administration" }).click()
      await expect(page).toHaveURL(/\/admin$/)
    })
  }

  test('/admin fits the screen on every tab and a report opens from the listing', async ({
    page,
  }) => {
    await page.goto('/login')
    await loginAs(page, staffEmail('admin'))
    await page.goto('/admin')
    await expect(page.getByRole('heading', { name: 'Administration' })).toBeVisible()

    const hasHorizontalScroll = () =>
      page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      )

    // Each tab is measured once its content is there, not while its spinner
    // (role="status") is: an empty panel can't overflow.
    for (const tab of ['À trier', 'Rôles', 'Aide']) {
      await page.getByRole('button', { name: tab, exact: true }).click()
      await expect(page.getByRole('status')).toHaveCount(0)
      expect(await hasHorizontalScroll()).toBe(false)
    }

    await page.getByRole('button', { name: 'Signalements', exact: true }).click()
    const firstReport = page.locator('a[href^="/s"]:visible').first()
    await expect(firstReport).toBeVisible()
    expect(await hasHorizontalScroll()).toBe(false)

    await firstReport.click()
    await expect(page).toHaveURL(/\/s\d+$/)
  })

  test('the report listing sorts server-side, keeps the sort in the URL and resets it', async ({
    page,
    isMobile,
  }) => {
    await page.goto('/login')
    await loginAs(page, staffEmail('admin'))
    await page.goto('/admin')
    await expect(page.getByRole('heading', { name: 'Administration' })).toBeVisible()

    // The counts as displayed, in listing order: table cells from 768px,
    // card text ("Aucune confirmation" / "1 confirmation" / "N confirmations"
    // and the same for comments) below.
    async function counts(kind: 'confirmations' | 'comments'): Promise<number[]> {
      if (isMobile) {
        const cards = await page.getByRole('list', { name: 'Signalements' }).getByRole('listitem')
        const texts = await cards.allInnerTexts()
        const word = kind === 'confirmations' ? /(\d+) confirmation/ : /(\d+) commentaire/
        return texts.map((text) => Number(word.exec(text)?.[1] ?? 0))
      }
      // 1-based: selection, reference, title, status, category, created at.
      const column = kind === 'confirmations' ? 7 : 8
      const cells = await page.locator(`tbody tr td:nth-child(${column})`).allInnerTexts()
      return cells.map(Number)
    }
    const settled = () => expect(page.locator('[aria-busy="true"]')).toHaveCount(0)
    const isSorted = (values: number[], direction: 'asc' | 'desc') =>
      values.every(
        (value, i) =>
          i === 0 || (direction === 'desc' ? values[i - 1] >= value : values[i - 1] <= value),
      )

    // Polled, not read once: the URL changes a render before the new rows
    // arrive, so the order is only expected to settle.
    async function expectSorted(kind: 'confirmations' | 'comments', direction: 'asc' | 'desc') {
      await expect
        .poll(async () => {
          const values = await counts(kind)
          return values.length > 1 && isSorted(values, direction)
        })
        .toBe(true)
    }

    await expect(page).not.toHaveURL(/sort=|dir=/)

    async function sortBy(
      kind: 'confirmations' | 'comments',
      direction: 'asc' | 'desc',
      mobileLabel: string,
    ) {
      if (isMobile) {
        await page.getByLabel('Trier par').selectOption({ label: mobileLabel })
      } else {
        const header = page.getByRole('columnheader', {
          name: kind === 'confirmations' ? 'Confirmations' : 'Commentaires',
        })
        const button = header.getByRole('button')
        const active = (await header.getAttribute('aria-sort')) !== null
        // An inactive column sorts descending first; the active one flips.
        if (direction === 'asc' && !active) await button.click()
        await button.click()
      }
      await expect(page).toHaveURL(
        direction === 'desc'
          ? new RegExp(`sort=${kind}(&|$)`)
          : kind === 'confirmations'
            ? /sort=confirmations&dir=asc/
            : /sort=comments&dir=asc/,
      )
      await settled()
    }

    await sortBy('confirmations', 'desc', 'Plus confirmés')
    if (!isMobile) {
      await expect(page.getByRole('columnheader', { name: 'Confirmations' })).toHaveAttribute(
        'aria-sort',
        'descending',
      )
    }
    await expectSorted('confirmations', 'desc')

    await sortBy('confirmations', 'asc', 'Moins confirmés')
    if (!isMobile) {
      await expect(page.getByRole('columnheader', { name: 'Confirmations' })).toHaveAttribute(
        'aria-sort',
        'ascending',
      )
    }
    await expectSorted('confirmations', 'asc')

    // The sort survives a reload, URL and order both.
    await page.reload()
    await expect(page).toHaveURL(/sort=confirmations&dir=asc/)
    await settled()
    await expectSorted('confirmations', 'asc')
    if (!isMobile) {
      await expect(page.getByRole('columnheader', { name: 'Confirmations' })).toHaveAttribute(
        'aria-sort',
        'ascending',
      )
    } else {
      await expect(page.getByLabel('Trier par')).toHaveValue('confirmations:asc')
    }

    // Keyboard: a header is a button reachable and activable without a mouse.
    if (!isMobile) {
      const commentsButton = page
        .getByRole('columnheader', { name: 'Commentaires' })
        .getByRole('button')
      await commentsButton.focus()
      await page.keyboard.press('Enter')
      await expect(page).toHaveURL(/sort=comments(&|$)/)
      await settled()
      await expect(commentsButton).toBeFocused()
      await expectSorted('comments', 'desc')
    } else {
      await sortBy('comments', 'desc', 'Plus commentés')
      await expectSorted('comments', 'desc')
    }

    // Changing the sort returns to page 1; "Réinitialiser" restores the default.
    await page.getByRole('button', { name: 'Page suivante' }).click()
    await expect(page).toHaveURL(/page=2/)
    await settled()
    await sortBy('confirmations', 'desc', 'Plus confirmés')
    await expect(page).not.toHaveURL(/page=/)

    await page.getByRole('button', { name: 'Réinitialiser' }).click()
    await expect(page).not.toHaveURL(/sort=|dir=|page=/)
  })
})
