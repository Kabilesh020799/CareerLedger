import { expect, test } from '@playwright/test'
import { signInAsDemoUser } from './support/demo-auth'

test('opens Job Scan from navigation, switches spreadsheet tabs, narrows the list and reflects live changes', async ({ page }) => {
  await signInAsDemoUser(page)
  await page.clock.install()
  let role = 'Platform Engineer'
  await page.route('**/api/job-scan', (route) => route.fulfill({
    json: { tabs: [
      { id: 1, title: 'Ontario Software Engineer', jobs: [{
        row: 2,
        company: 'Example Company',
        role,
        dateFound: '2026-12-01',
        location: 'Remote',
        sourceUrl: 'https://example.invalid/post',
        fitScore: 4.6,
      }, {
        row: 3,
        company: 'Other Company',
        role: 'Data Analyst',
        dateFound: '2026-12-03',
        location: 'Toronto, ON',
        sourceUrl: null,
        fitScore: null,
      }] },
      { id: 2, title: 'India Founding Engineer', jobs: [{
        row: 2,
        company: 'Founders Inc',
        role: 'Founding Engineer',
        dateFound: '2026-11-29',
        location: 'Hyderabad',
        sourceUrl: 'https://example.invalid/founding',
        fitScore: null,
      }] },
    ] },
  }))

  const navigation = page.getByRole('navigation', { name: 'Primary navigation' })
  await navigation.getByRole('button', { name: 'Tools' }).click()
  await navigation.getByRole('link', { name: 'Job Scan' }).click()
  await expect(page.getByRole('heading', { name: 'Job Scan' })).toBeVisible()
  const ontarioTab = page.getByRole('tab', { name: 'Ontario Software Engineer, 2 jobs' })
  await expect(ontarioTab).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('heading', { name: 'Platform Engineer' })).toBeVisible()
  await expect(page.getByLabel('Fit score 4.6 out of 5')).toHaveText('Fit 4.6/5')

  const headings = page.getByRole('main').getByRole('heading', { level: 2 })
  await page.getByRole('combobox', { name: 'Sort jobs' }).selectOption({ label: 'Newest first' })
  await expect(headings).toHaveText(['Data Analyst', 'Platform Engineer'])
  await page.getByRole('combobox', { name: 'Sort jobs' }).selectOption({ label: 'Highest fit first' })
  await expect(headings).toHaveText(['Platform Engineer', 'Data Analyst'])
  await page.getByRole('textbox', { name: 'Search jobs' }).fill('toronto')
  await expect(headings).toHaveText(['Data Analyst'])
  await expect(page.getByText('1–1 of 1 matching jobs (2 in tab)')).toBeVisible()
  await page.getByRole('combobox', { name: 'Filter by company' }).selectOption('Example Company')
  await expect(page.getByText('No jobs in Ontario Software Engineer match your search and filters.')).toBeVisible()
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await expect(headings).toHaveCount(2)
  await expect(page.getByText('Example Company · Remote · 2026-12-01')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Open posting for Platform Engineer at Example Company' })).toHaveAttribute('href', 'https://example.invalid/post')
  await expect(page.getByRole('heading', { name: 'Founding Engineer' })).toHaveCount(0)

  await page.getByRole('tab', { name: 'India Founding Engineer, 1 job' }).click()
  await expect(page.getByRole('heading', { name: 'Founding Engineer' })).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Sort jobs' }).getByRole('option', { name: 'Highest fit first' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Open posting for Founding Engineer at Founders Inc' })).toHaveAttribute('href', 'https://example.invalid/founding')
  await expect(page.getByRole('heading', { name: 'Platform Engineer' })).toHaveCount(0)

  await ontarioTab.click()
  role = 'Staff Platform Engineer'
  await page.clock.fastForward(60_000)
  await expect(page.getByRole('heading', { name: role, exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Platform Engineer', exact: true })).toHaveCount(0)

  role = 'Principal Platform Engineer'
  await page.getByRole('button', { name: 'Refresh jobs' }).click()
  await expect(page.getByRole('heading', { name: role, exact: true })).toBeVisible()
})

test('opens Job Scan on mobile and explains an unavailable connection', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await signInAsDemoUser(page)
  await page.route('**/api/job-scan', (route) => route.fulfill({ status: 404, json: {} }))

  await page.getByRole('button', { name: 'Open more navigation' }).click()
  await page.getByRole('button', { name: 'Tools' }).click()
  await page.getByRole('link', { name: 'Job Scan' }).click()
  await expect(page.getByText('Job Scan is not connected for this account')).toBeVisible()
})
