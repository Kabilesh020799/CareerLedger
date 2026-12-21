import { expect, test, type Page } from '@playwright/test'
import { signInAsDemoUser } from './support/demo-auth'

async function expectNoPageOverflow(page: Page) {
  const dimensions = await page.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }))
  expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth + 1)
}

async function expectInternalHorizontalScroll(locator: ReturnType<Page['locator']>) {
  const dimensions = await locator.evaluate((element) => ({
    clientWidth: element.clientWidth,
    scrollWidth: element.scrollWidth,
  }))
  expect(dimensions.scrollWidth).toBeGreaterThan(dimensions.clientWidth)
}

test('waits for workspace initialization before rendering protected screens', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  let releaseWorkspaceRequest: (() => void) | undefined
  const workspaceRequestPending = new Promise<void>((resolve) => {
    releaseWorkspaceRequest = resolve
  })

  await page.route('**/api/workspaces', async (route) => {
    await workspaceRequestPending
    await route.continue()
  })
  await signInAsDemoUser(page)

  await expect(page.getByText('Loading workspace…')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Open more navigation' })).toHaveCount(0)

  releaseWorkspaceRequest?.()
  await expect(page.getByRole('button', { name: 'Open more navigation' })).toBeVisible()
  await page.unroute('**/api/workspaces')
})

test('phone workflows fit the viewport and use status tabs for the board', async ({ page }) => {
  test.setTimeout(60_000)
  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto('/login')
  await expectNoPageOverflow(page)
  await signInAsDemoUser(page)

  const membershipsResponse = await page.request.get('http://127.0.0.1:3001/api/workspaces')
  expect(membershipsResponse.ok()).toBe(true)
  const memberships = await membershipsResponse.json()
  const workspaceId = memberships[0]?.workspace?.id as string | undefined
  if (!workspaceId) throw new Error('The signed-in test user has no workspace')
  const currentSprintResponse = await page.request.get(
    'http://127.0.0.1:3001/api/sprints/current',
    { headers: { 'X-Workspace-Id': workspaceId } },
  )
  expect(currentSprintResponse.ok()).toBe(true)
  const currentSprint = await currentSprintResponse.json()
  if (!currentSprint.sprint) {
    const sprintResponse = await page.request.post(
      'http://127.0.0.1:3001/api/sprints/start',
      { data: {}, headers: { 'X-Workspace-Id': workspaceId } },
    )
    expect(sprintResponse.ok()).toBe(true)
  }

  const menuButton = page.getByRole('button', { name: 'Open more navigation' })
  await expect(menuButton).toBeVisible()
  await menuButton.click()
  await expect(page.getByRole('navigation', { name: 'Primary navigation' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Dashboard', exact: true })).toBeFocused()
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).overflow)).toBe('hidden')
  await page.keyboard.press('Escape')
  await expect(menuButton).toBeFocused()
  await expect(menuButton).toHaveAttribute('aria-expanded', 'false')
  await menuButton.click()
  await page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('link', { name: 'Board', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Application board' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Open more navigation' })).toHaveAttribute('aria-expanded', 'false')
  await expectNoPageOverflow(page)
  const statusTabs = page.getByRole('tablist', { name: 'Choose board status' })
  await expect(statusTabs).toBeVisible()
  await expectInternalHorizontalScroll(statusTabs)
  await page.getByRole('tab', { name: /Interview/ }).click()
  await expect(page.getByRole('tabpanel', { name: /Interview/ })).toBeVisible()
  await expect(page.getByRole('tabpanel', { name: /Applied/ })).toBeHidden()

  const routes = [
    ['/applications', 'Applications'],
    ['/applications/new', 'Add application'],
    ['/applications/demo-shopify-frontend', 'Frontend Developer'],
    ['/applications/demo-shopify-frontend/edit', 'Edit application'],
    ['/dashboard', 'Dashboard'],
    ['/resumes', 'Resumes'],
    ['/gmail', 'Email sync'],
  ] as const

  for (const [route, heading] of routes) {
    await page.goto(route)
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible()
    await expectNoPageOverflow(page)
  }

  await page.goto('/applications')
  await expect(page.getByRole('heading', { name: 'Applications' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Open Shopify application' })).toBeVisible()

  const suffix = Date.now()
  let applicationId: string | undefined
  let resumeVersionId: string | undefined
  try {
    const resumeResponse = await page.request.post('http://127.0.0.1:3001/api/resumes', {
      data: { name: `Responsive resume ${suffix}` },
    })
    expect(resumeResponse.ok()).toBe(true)
    resumeVersionId = (await resumeResponse.json()).id

    const applicationResponse = await page.request.post('http://127.0.0.1:3001/api/applications', {
      data: {
        company: `Responsive verification ${suffix}`,
        jobTitle: 'Interface Engineer',
        status: 'INTERVIEW',
        resumeVersionId,
      },
    })
    expect(applicationResponse.ok()).toBe(true)
    applicationId = (await applicationResponse.json()).id

    await page.goto('/dashboard')
    await page.getByRole('tab', { name: 'By resume tag' }).click()
    await expect(page.getByRole('row', { name: `Outcomes for Responsive resume ${suffix}` })).toBeVisible()
    await expectNoPageOverflow(page)
    await expectInternalHorizontalScroll(page.getByRole('region', { name: 'Scrollable resume outcome comparison' }))
    await page.getByRole('tab', { name: 'By source' }).click()
    await expectInternalHorizontalScroll(page.getByRole('region', { name: 'Scrollable source outcome comparison' }))

    await page.goto(`/applications/${applicationId}`)
    await page.getByRole('button', { name: 'Delete', exact: true }).click()
    const dialog = page.getByRole('alertdialog')
    await expect(dialog).toBeVisible()
    const dialogBounds = await dialog.boundingBox()
    expect(dialogBounds).not.toBeNull()
    expect(dialogBounds!.x).toBeGreaterThanOrEqual(0)
    expect(dialogBounds!.x + dialogBounds!.width).toBeLessThanOrEqual(320)
    await expect(dialog.getByRole('button', { name: 'Delete application' })).toBeVisible()
    await dialog.getByRole('button', { name: 'Cancel' }).click()
  } finally {
    if (applicationId) {
      await page.request.delete(`http://127.0.0.1:3001/api/applications/${applicationId}`)
    }
    if (resumeVersionId) {
      await page.request.delete(`http://127.0.0.1:3001/api/resumes/${resumeVersionId}`)
    }
  }
})

test('tablet layout uses available width and adaptive form columns', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 })
  await signInAsDemoUser(page)

  await expect(page.getByRole('button', { name: 'Open more navigation' })).toBeVisible()
  await expectNoPageOverflow(page)
  await page.goto('/applications/new')
  await expect(page.getByRole('heading', { name: 'Add application' })).toBeVisible()

  const company = await page.getByLabel('Company').boundingBox()
  const jobTitle = await page.getByLabel('Job title').boundingBox()
  expect(company).not.toBeNull()
  expect(jobTitle).not.toBeNull()
  expect(company!.y).toBe(jobTitle!.y)
  expect(company!.x).toBeLessThan(jobTitle!.x)
  await expectNoPageOverflow(page)

  for (const route of ['/dashboard', '/resumes', '/gmail', '/board']) {
    await page.goto(route)
    await expectNoPageOverflow(page)
  }
})

test('desktop layout keeps persistent navigation beside bounded content', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await signInAsDemoUser(page)

  await expect(page.getByRole('button', { name: 'Open more navigation' })).toBeHidden()
  await expect(page.getByRole('navigation', { name: 'Primary navigation' })).toBeVisible()
  const header = await page.locator('header').boundingBox()
  const main = await page.locator('main').boundingBox()
  expect(header).not.toBeNull()
  expect(main).not.toBeNull()
  expect(main!.x).toBeGreaterThanOrEqual(header!.x + header!.width)
  await expectNoPageOverflow(page)

  await page.getByRole('link', { name: 'Dashboard' }).click()
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
  await expectNoPageOverflow(page)
})

test('keeps the desktop sidebar within the viewport height while long pages scroll', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 })
  await signInAsDemoUser(page)
  const signOut = page.getByRole('button', { name: 'Sign out' })
  await expect(signOut).toBeVisible()

  const sidebar = page.locator('header').first()
  const expectSidebarInViewport = async () => {
    const bounds = await sidebar.boundingBox()
    expect(bounds).not.toBeNull()
    expect(bounds!.y).toBeGreaterThanOrEqual(-1)
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(768 + 1)
    await expect(signOut).toBeInViewport()
  }
  await expectSidebarInViewport()

  // The seeded applications list is taller than the window, so the page scrolls but the sidebar stays put.
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeGreaterThan(768)
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
  await expectSidebarInViewport()
})
