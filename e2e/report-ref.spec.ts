import { test, expect, type Page } from '@playwright/test'
import { INITIAL_MAP_CENTER } from '../src/config/serviceArea'
import { dismissInstallBanner } from './support/dismissInstallBanner'
import { stubReportRow } from './support/stubReportRow'

// Spec §4 and §6.3: a report's reference ("S45783") is shown on its detail, whose URL is
// /s45783; /S45783 and the legacy /k/<uuid> lead there. The Worker answers fresh requests
// with a 301 in production; these check the app's own redirects (the dev server has no
// Worker). Everything is stubbed, so the spec needs no seed data.

const [lat, lng] = INITIAL_MAP_CENTER
const row = stubReportRow(lat, lng, { number: 45783 })

async function stubBackend(page: Page) {
  // Photos, comments, status history, confirmations… all empty; registered first so
  // the more specific route below wins.
  await page.route('**/rest/v1/**', (route) => route.fulfill({ json: [] }))
  await page.route('**/rest/v1/reports_public*', (route) => route.fulfill({ json: row }))
}

const heading = (page: Page) => page.getByRole('heading', { name: 'Signalement de test' })

test('the detail at /s<number> shows the reference', async ({ page }) => {
  await stubBackend(page)
  await page.goto('/s45783')
  await dismissInstallBanner(page)
  await expect(heading(page)).toBeVisible()
  await expect(page.getByText('S45783', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Copier la référence S45783' })).toBeVisible()
})

test('the uppercase spelling redirects to the canonical URL', async ({ page }) => {
  await stubBackend(page)
  await page.goto('/S45783')
  await expect(page).toHaveURL(/\/s45783$/)
  await expect(heading(page)).toBeVisible()
})

test('a legacy /k/<uuid> link redirects to the report number', async ({ page }) => {
  await stubBackend(page)
  await page.goto(`/k/${row.id}`)
  await expect(page).toHaveURL(/\/s45783$/)
  await expect(heading(page)).toBeVisible()
})

test('an unknown number says the report cannot be found', async ({ page }) => {
  // maybeSingle() reads an empty array as "no such report".
  await page.route('**/rest/v1/**', (route) => route.fulfill({ json: [] }))
  await page.goto('/s99999')
  await expect(page.getByRole('heading', { name: 'Signalement introuvable' })).toBeVisible()
})

test('any other single-segment path is the 404 page', async ({ page }) => {
  await page.goto('/sfoo')
  await expect(page.getByRole('heading', { name: 'Page introuvable' })).toBeVisible()
})
