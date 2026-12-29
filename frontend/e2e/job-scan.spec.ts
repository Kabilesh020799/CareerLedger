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
        postedOn: '2026-11-28',
        postedOnApproximate: false,
        location: 'Remote',
        sourceUrl: 'https://example.invalid/post',
        fitScore: 4.6,
      }, {
        row: 3,
        company: 'Other Company',
        role: 'Data Analyst',
        dateFound: '2026-12-03',
        postedOn: '2026-12-01',
        postedOnApproximate: true,
        location: 'Toronto, ON',
        sourceUrl: null,
        fitScore: null,
      }] },
      { id: 2, title: 'India Founding Engineer', jobs: [{
        row: 2,
        company: 'Founders Inc',
        role: 'Founding Engineer',
        dateFound: '2026-11-29',
        postedOn: null,
        postedOnApproximate: false,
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
  await expect(page.getByText('Example Company · Remote · Found 2026-12-01')).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: 'Platform Engineer' })).toContainText('Posted 2026-11-28')
  await expect(page.getByRole('listitem').filter({ hasText: 'Data Analyst' })).toContainText('Posted about 2026-12-01')
  await expect(page.getByRole('link', { name: 'Open posting for Platform Engineer at Example Company' })).toHaveAttribute('href', 'https://example.invalid/post')
  await expect(page.getByRole('heading', { name: 'Founding Engineer' })).toHaveCount(0)

  await page.getByRole('tab', { name: 'India Founding Engineer, 1 job' }).click()
  await expect(page.getByRole('heading', { name: 'Founding Engineer' })).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: 'Founding Engineer' })).not.toContainText('Posted')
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

test("shows the jobs Job Scan found today on the dashboard and opens their tab", async ({ page }) => {
  await signInAsDemoUser(page)
  await page.clock.setFixedTime(new Date('2026-12-20T10:00:00'))
  const scanJob = (row: number, role: string, dateFound: string, fitScore: number | null = null) => ({
    row, role, company: `${role} Co`, dateFound, postedOn: null, postedOnApproximate: false, location: 'Remote', sourceUrl: `https://example.invalid/${row}`, fitScore,
  })
  await page.route('**/api/job-scan', (route) => route.fulfill({
    json: { tabs: [
      { id: 1, title: 'Ontario Software Engineer', jobs: [
        { ...scanJob(2, 'Platform Engineer', '2026-12-20', 3.5), postedOn: '2026-12-18' },
        scanJob(3, 'Yesterday Analyst', '2026-12-19', 5),
        scanJob(4, 'Newest Engineer', '2026-12-20'),
      ] },
      { id: 2, title: 'India Founding Engineer', jobs: [
        { ...scanJob(2, 'Founding Engineer', '12/20/2026', 4.8), postedOn: '2026-12-17', postedOnApproximate: true },
      ] },
    ] },
  }))

  await page.goto('/dashboard')
  const panel = page.getByRole('region', { name: 'Jobs found today' })
  await expect(panel.getByLabel('3 jobs found today')).toBeVisible()
  await expect(panel.getByRole('list', { name: 'Jobs found today' }).getByRole('heading')).toHaveText(['Newest Engineer', 'Platform Engineer', 'Founding Engineer'])
  const rows = panel.getByRole('listitem')
  await expect(rows.filter({ hasText: 'Platform Engineer' }).getByText('Posted 2026-12-18')).toBeVisible()
  await expect(rows.filter({ hasText: 'Newest Engineer' })).not.toContainText('Posted')
  await expect(panel.getByText('Yesterday Analyst')).toHaveCount(0)
  await expect(panel.getByRole('link', { name: 'Open posting for Platform Engineer at Platform Engineer Co' })).toHaveAttribute('href', 'https://example.invalid/2')

  await expect(panel.getByRole('tab', { name: 'Ontario Software Engineer, 2 jobs today' })).toBeVisible()
  await panel.getByRole('tab', { name: 'India Founding Engineer, 1 job today' }).click()
  await expect(panel.getByRole('list', { name: 'Jobs found today' }).getByRole('heading')).toHaveText(['Founding Engineer'])
  await expect(panel.getByText('Posted about 2026-12-17')).toBeVisible()
  await panel.getByRole('link', { name: 'Open Job Scan' }).click()
  await expect(page).toHaveURL(/\/job-scan\?tab=2$/)
  await expect(page.getByRole('tab', { name: 'India Founding Engineer, 1 job' })).toHaveAttribute('aria-selected', 'true')
})

test('hides the dashboard job panel for accounts without Job Scan', async ({ page }) => {
  await signInAsDemoUser(page)
  await page.route('**/api/job-scan', (route) => route.fulfill({ status: 404, json: {} }))
  await page.goto('/dashboard')
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Jobs found today' })).toHaveCount(0)
})

test('remembers which scanned jobs were opened across reloads on the dashboard and in Job Scan', async ({ page }) => {
  await signInAsDemoUser(page)
  await page.clock.setFixedTime(new Date('2026-12-20T10:00:00'))
  // Unique links keep this test independent of views saved by earlier runs.
  const run = Date.now()
  const link = (name: string) => `https://example.invalid/${run}/${name}`
  await page.route('**/example.invalid/**', (route) => route.fulfill({ body: 'Posting' }))
  await page.route('**/api/job-scan', (route) => route.fulfill({
    json: { tabs: [{ id: 1, title: 'Ontario Software Engineer', jobs: [
      { row: 2, role: 'Platform Engineer', company: 'Acme', dateFound: '2026-12-20', postedOn: '2026-12-18', postedOnApproximate: false, location: 'Remote', sourceUrl: link('platform'), fitScore: 4.5 },
      { row: 3, role: 'Data Analyst', company: 'Beta', dateFound: '2026-12-20', postedOn: null, postedOnApproximate: false, location: 'Toronto, ON', sourceUrl: link('analyst'), fitScore: null },
    ] }] },
  }))

  await page.goto('/dashboard')
  const panel = page.getByRole('region', { name: 'Jobs found today' })
  const rows = panel.getByRole('list', { name: 'Jobs found today' }).getByRole('listitem')
  const platformRow = rows.filter({ hasText: 'Platform Engineer' })
  await expect(panel.getByText('0 of 2 viewed')).toBeVisible()
  await expect(platformRow).toContainText('Not viewed yet')

  const popup = page.waitForEvent('popup')
  const saved = page.waitForResponse((response) => response.url().endsWith('/api/job-scan/views') && response.request().method() === 'PUT')
  await panel.getByRole('link', { name: 'Open posting for Platform Engineer at Acme' }).click()
  await (await popup).close()
  expect((await saved).status()).toBe(200)
  await expect(platformRow).toContainText('Viewed')
  await expect(panel.getByText('1 of 2 viewed')).toBeVisible()

  await page.reload()
  await expect(panel.getByText('1 of 2 viewed')).toBeVisible()
  await expect(platformRow).toContainText('Viewed')
  await expect(panel.getByRole('link', { name: 'Open posting for Platform Engineer at Acme' })).toHaveText('Open again')
  await panel.getByText('Hide viewed').click()
  await expect(rows.getByRole('heading')).toHaveText(['Data Analyst'])

  await page.goto('/job-scan')
  await page.getByRole('combobox', { name: 'Filter by viewed status' }).selectOption({ label: 'Viewed' })
  const headings = page.getByRole('main').getByRole('heading', { level: 2 })
  await expect(headings).toHaveText(['Platform Engineer'])
  await page.getByRole('button', { name: 'Mark Platform Engineer at Acme as not viewed' }).click()
  await expect(page.getByText('No jobs in Ontario Software Engineer match your search and filters.')).toBeVisible()
  await page.getByRole('combobox', { name: 'Filter by viewed status' }).selectOption({ label: 'Not viewed' })
  await expect(headings).toHaveText(['Platform Engineer', 'Data Analyst'])

  await page.reload()
  await page.getByRole('combobox', { name: 'Filter by viewed status' }).selectOption({ label: 'Viewed' })
  await expect(page.getByText('No jobs in Ontario Software Engineer match your search and filters.')).toBeVisible()
})
