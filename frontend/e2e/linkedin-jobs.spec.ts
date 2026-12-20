import { expect, test } from '@playwright/test'
import { chooseCustomSelectOption } from './support/custom-select'
import { signInAsDemoUser } from './support/demo-auth'

test('searches LinkedIn jobs from the side panel and pages through results', async ({ page }) => {
  await signInAsDemoUser(page)
  await page.route('**/api/linkedin-jobs?*', (route) => {
    const params = new URL(route.request().url()).searchParams
    const resultPage = Number(params.get('page'))
    return route.fulfill({ json: {
      jobs: [{
        id: String(resultPage),
        title: `${params.get('q')} ${resultPage}`,
        company: 'Example Company',
        location: params.get('location'),
        postedOn: '2026-12-01',
        postedAgo: '1 day ago',
        url: `https://www.linkedin.com/jobs/view/${resultPage}`,
      }],
      page: resultPage,
      hasNextPage: resultPage === 1,
    } })
  })

  const navigation = page.getByRole('navigation', { name: 'Primary navigation' })
  await navigation.getByRole('button', { name: 'Tools' }).click()
  await navigation.getByRole('link', { name: 'LinkedIn Jobs' }).click()
  await expect(page.getByRole('heading', { name: 'LinkedIn Jobs' })).toBeVisible()

  await page.getByRole('button', { name: 'Search jobs' }).click()
  await expect(page.getByText('Enter keywords to search')).toBeVisible()

  await page.getByLabel('Keywords').fill('Platform Engineer')
  await page.getByLabel('Location').fill('Canada')
  await page.getByRole('button', { name: 'Search jobs' }).click()
  await expect(page.getByRole('heading', { name: 'Platform Engineer 1' })).toBeVisible()
  await expect(page.getByText('Example Company · Canada · 1 day ago')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Open Platform Engineer 1 at Example Company on LinkedIn' })).toHaveAttribute('href', 'https://www.linkedin.com/jobs/view/1')

  await page.getByRole('button', { name: 'Next page' }).click()
  await expect(page.getByRole('heading', { name: 'Platform Engineer 2' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Platform Engineer 2' })).toBeVisible()
  await expect(page.getByLabel('Keywords')).toHaveValue('Platform Engineer')
})

test('explains on mobile when LinkedIn job search is not set up', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await signInAsDemoUser(page)

  await page.getByRole('button', { name: 'Open more navigation' }).click()
  await page.getByRole('button', { name: 'Tools' }).click()
  await page.getByRole('link', { name: 'LinkedIn Jobs' }).click()
  await page.getByLabel('Keywords').fill('Engineer')
  await page.getByRole('button', { name: 'Search jobs' }).click()
  await expect(page.getByText('LinkedIn job search is not available for this account')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

test('filters LinkedIn jobs by date posted and sorts them by date', async ({ page }) => {
  await signInAsDemoUser(page)
  let searches = 0
  await page.route('**/api/linkedin-jobs?*', (route) => {
    searches += 1
    const period = new URL(route.request().url()).searchParams.get('postedWithin') ?? 'any'
    const job = (id: string, title: string, postedOn: string) => ({ id, title: `${title} (${period})`, company: 'Example', location: null, postedOn, postedAgo: null, url: null })
    return route.fulfill({ json: { jobs: [job('1', 'Older', '2026-12-01'), job('2', 'Newer', '2026-12-10')], page: 1, hasNextPage: false } })
  })
  await page.goto('/linkedin-jobs?q=Engineer')
  const titles = page.getByRole('list', { name: 'LinkedIn jobs' }).getByRole('heading')
  await expect(titles).toHaveText(['Older (any)', 'Newer (any)'])

  await chooseCustomSelectOption(page, 'Sort by', 'Newest first')
  await expect(titles).toHaveText(['Newer (any)', 'Older (any)'])
  expect(searches).toBe(1)

  await chooseCustomSelectOption(page, 'Date posted', 'Past 24 hours')
  await expect(titles).toHaveText(['Newer (day)', 'Older (day)'])
  await page.reload()
  await expect(titles).toHaveText(['Newer (day)', 'Older (day)'])
})
