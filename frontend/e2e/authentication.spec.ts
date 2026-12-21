import { expect, test, type BrowserContext } from '@playwright/test'
import { chooseCustomSelectOption } from './support/custom-select'
import { signInAsDemoUser } from './support/demo-auth'

test('create an account and enter its private workspace', async ({ page }) => {
  const suffix = `${Date.now()}-${test.info().parallelIndex}`
  await page.goto('/login')
  await page.getByRole('link', { name: 'Create an account' }).click()

  await page.getByLabel('Name', { exact: true }).fill('Signup User')
  await page.getByLabel('Username', { exact: true }).fill(`signup_${suffix}`)
  await page.getByLabel('Email', { exact: true }).fill(`signup-${suffix}@example.com`)
  await page.getByLabel('Password', { exact: true }).fill('SecurePassword1')
  await page.getByLabel('Confirm password').fill('SecurePassword1')
  await page.getByRole('button', { name: 'Create account' }).click()

  await expect(page).toHaveURL(/\/applications$/)
  await expect(page.getByRole('heading', { name: 'Applications', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'No applications yet', exact: true })).toBeVisible()
})

test('switch and retain the application color theme', async ({ page }) => {
  await page.goto('/login')
  await expect(page.getByText('CareerLedger', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Your job search, organized.', exact: true })).toBeVisible()
  await page.evaluate(() => window.localStorage.removeItem('job-tracker-color-mode'))
  await page.reload()

  await expect(page.getByRole('button', { name: 'Sign in', exact: true }))
    .toHaveCSS('background-color', 'rgb(29, 86, 64)')
  await expect(page.locator('body')).toHaveCSS('color', 'rgb(27, 29, 24)')

  await page.getByRole('button', { name: 'Switch to dark theme' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.getByRole('button', { name: 'Switch to light theme' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Sign in', exact: true }))
    .toHaveCSS('background-color', 'rgb(143, 207, 174)')
  await expect(page.locator('body')).toHaveCSS('color', 'rgb(236, 235, 227)')

  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await signInAsDemoUser(page)
  const signOutButton = page.getByRole('button', { name: 'Sign out' })
  const lightThemeButton = page.getByRole('button', { name: 'Switch to light theme' })
  await expect(lightThemeButton).toBeVisible()
  const signOutBounds = await signOutButton.boundingBox()
  const lightThemeBounds = await lightThemeButton.boundingBox()
  expect(signOutBounds).not.toBeNull()
  expect(lightThemeBounds).not.toBeNull()
  expect(lightThemeBounds!.y).toBe(signOutBounds!.y)

  await page.getByRole('button', { name: 'Switch to light theme' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
})

test('sign in with the demo user and access its applications', async ({ page }) => {
  await signInAsDemoUser(page)

  await expect(page.getByRole('heading', { name: 'Applications' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Shopify' })).toBeVisible()
})

async function sessionCookie(context: BrowserContext) {
  const cookie = (await context.cookies()).find((candidate) => candidate.name === 'job-tracker-session')
  expect(cookie).toBeDefined()
  return cookie!
}

test('keep a remembered sign-in on new pages until the user signs out', async ({ page, context }) => {
  await signInAsDemoUser(page, { rememberMe: true })

  const thirtyDaysFromNow = Date.now() / 1000 + 29 * 24 * 60 * 60
  expect((await sessionCookie(context)).expires).toBeGreaterThan(thirtyDaysFromNow)

  const laterPage = await context.newPage()
  await laterPage.goto('/applications')
  await expect(laterPage.getByRole('heading', { name: 'Applications' })).toBeVisible()

  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await laterPage.goto('/applications')
  await expect(laterPage).toHaveURL(/\/login$/)
})

test('end a sign-in without Remember me with the browser session', async ({ page, context }) => {
  await signInAsDemoUser(page)

  expect((await sessionCookie(context)).expires).toBe(-1)
})

test('hides email synchronization from accounts an administrator has not enabled', async ({ page }) => {
  await signInAsDemoUser(page)
  await expect(page.getByRole('heading', { name: 'Applications' })).toBeVisible()

  await expect(page.getByRole('link', { name: 'Email sync' })).toHaveCount(0)
})

test('view authenticated dashboard totals, pipeline rates, and source outcomes', async ({ page }) => {
  await signInAsDemoUser(page)
  const summaryResponse = await page.request.get(
    'http://127.0.0.1:3001/api/dashboard/summary',
  )
  expect(summaryResponse.ok()).toBe(true)
  const summary = await summaryResponse.json()

  await page.getByRole('link', { name: 'Dashboard' }).click()

  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
  await expect(
    page.getByRole('article', { name: 'Total applications' }).getByText(
      String(summary.totalApplications),
      { exact: true },
    ),
  ).toBeVisible()
  await expect(page.getByRole('article', { name: 'Screening progression' }))
    .toContainText(`${summary.conversionRates.screening}%`)
  await expect(page.getByRole('article', { name: 'Interview progression' }))
    .toContainText(`${summary.conversionRates.interview}%`)
  await expect(page.getByRole('article', { name: 'Offer progression' }))
    .toContainText(`${summary.conversionRates.offer}%`)

  const companyWebsite = summary.sourceOutcomes.find(
    (outcome: { source: string }) => outcome.source === 'Company Website',
  )
  expect(companyWebsite).toBeTruthy()
  const sourceRow = page.getByRole('row', { name: 'Outcomes for Company Website' })
  await expect(sourceRow).toContainText(String(companyWebsite.submittedApplications))
  await expect(sourceRow).toContainText(`${companyWebsite.outcomeRates.response}%`)
  await expect(sourceRow).toContainText(`${companyWebsite.outcomeRates.interview}%`)
  await expect(sourceRow).toContainText(`${companyWebsite.outcomeRates.offer}%`)
})

test('create a reminder from an inactive application suggestion', async ({ page }) => {
  await signInAsDemoUser(page)

  const existingRemindersResponse = await page.request.get(
    'http://127.0.0.1:3001/api/applications/demo-cove-quality-engineer/reminders',
  )
  expect(existingRemindersResponse.ok()).toBe(true)
  const existingReminders = await existingRemindersResponse.json()
  for (const reminder of existingReminders) {
    if (reminder.type === 'FOLLOW_UP') {
      const deleteResponse = await page.request.delete(
        `http://127.0.0.1:3001/api/reminders/${reminder.id}`,
      )
      expect(deleteResponse.ok()).toBe(true)
    }
  }

  await page.getByRole('link', { name: 'Dashboard' }).click()

  const suggestion = page.getByRole('article', { name: 'Follow up with Cove Labs' })
  await expect(suggestion).toBeVisible()
  await expect(suggestion.getByRole('link', { name: 'Cove Labs — Quality Engineer' }))
    .toHaveAttribute('href', '/applications/demo-cove-quality-engineer')
  await suggestion.getByRole('button', { name: 'Add follow-up' }).click()

  await expect(page.getByRole('button', { name: 'Add follow-up' })).not.toBeVisible()
  const reminder = page.getByRole('article', { name: 'Follow up with Cove Labs' })
  await expect(reminder.getByRole('button', { name: 'Complete' })).toBeVisible()
  await reminder.getByRole('link', { name: /Cove Labs/ }).click()

  const applicationReminder = page.getByRole('article', {
    name: 'Follow up with Cove Labs',
  })
  await applicationReminder.getByRole('button', { name: 'Delete' }).click()
  await page.getByRole('button', { name: 'Delete reminder' }).click()
  await expect(applicationReminder).not.toBeVisible()
})

test('create, complete, reopen, and delete an application reminder', async ({ page }) => {
  const suffix = Date.now()
  const company = `Reminder verification ${suffix}`
  const description = `Submit the take-home assessment ${suffix}`
  await signInAsDemoUser(page)

  await page.getByRole('link', { name: 'Add application' }).click()
  await page.getByLabel('Company').fill(company)
  await page.getByLabel('Job title').fill('Reminder Engineer')
  await chooseCustomSelectOption(page, 'Status', 'Assessment')
  await page.getByRole('button', { name: 'Create application' }).click()
  await expect(page.getByRole('heading', { name: 'Reminder Engineer' })).toBeVisible()
  await expect(page).toHaveURL(/\/applications\/(?!new$)[^/]+$/)
  const applicationUrl = page.url()

  await page.getByLabel(/Reminder type/).selectOption('DEADLINE')
  await page.getByLabel(/Description/).fill(description)
  await page.getByLabel(/Due date and time/).fill('2099-08-15T09:30')
  await page.getByRole('button', { name: 'Add reminder' }).click()
  await expect(page.getByRole('article', { name: description })).toBeVisible()

  await page.getByRole('link', { name: 'Dashboard' }).click()
  const dashboardReminder = page.getByRole('article', { name: description })
  await expect(dashboardReminder).toBeVisible()
  await expect(dashboardReminder.getByRole('link', { name: new RegExp(company) }))
    .toHaveAttribute('href', new URL(applicationUrl).pathname)
  await dashboardReminder.getByRole('button', { name: 'Complete' }).click()
  await expect(dashboardReminder).not.toBeVisible()

  await page.goto(applicationUrl)
  const completedReminder = page.getByRole('article', { name: description })
  await expect(completedReminder.getByText('Completed')).toBeVisible()
  await completedReminder.getByRole('button', { name: 'Reopen' }).click()
  await expect(completedReminder.getByText('Upcoming')).toBeVisible()
  await completedReminder.getByRole('button', { name: 'Delete' }).click()
  await page.getByRole('button', { name: 'Delete reminder' }).click()
  await expect(page.getByRole('article', { name: description })).not.toBeVisible()

  const cascadeDescription = 'Verify application reminder cascade'
  await page.getByLabel(/Reminder type/).selectOption('FOLLOW_UP')
  await page.getByLabel(/Description/).fill(cascadeDescription)
  await page.getByLabel(/Due date and time/).fill('2099-08-16T09:30')
  await page.getByRole('button', { name: 'Add reminder' }).click()
  await expect(page.getByRole('article', { name: cascadeDescription })).toBeVisible()

  const applicationId = new URL(applicationUrl).pathname.split('/').at(-1)
  const remindersResponse = await page.request.get(
    `http://127.0.0.1:3001/api/applications/${applicationId}/reminders`,
  )
  expect(remindersResponse.ok()).toBe(true)
  const reminders = await remindersResponse.json()
  const cascadeReminder = reminders.find(
    (reminder: { description: string }) => reminder.description === cascadeDescription,
  )
  expect(cascadeReminder?.id).toBeTruthy()

  await page.getByRole('button', { name: 'Delete', exact: true }).last().click()
  await page.getByRole('button', { name: 'Delete application' }).click()
  await expect(page).toHaveURL(/\/applications$/)

  const cascadeResponse = await page.request.patch(
    `http://127.0.0.1:3001/api/reminders/${cascadeReminder.id}`,
    { data: { completed: true } },
  )
  expect(cascadeResponse.status()).toBe(404)
})

test('schedule an event under an application and see it on the calendar', async ({ page }) => {
  const suffix = Date.now()
  const company = `Schedule verification ${suffix}`
  const title = `Panel interview ${suffix}`
  await signInAsDemoUser(page)

  await page.getByRole('link', { name: 'Add application' }).click()
  await page.getByLabel('Company').fill(company)
  await page.getByLabel('Job title').fill('Schedule Engineer')
  await page.getByRole('button', { name: 'Create application' }).click()
  await expect(page.getByRole('heading', { name: 'Schedule Engineer' })).toBeVisible()
  const applicationUrl = page.url()

  const schedule = page.locator('#schedule')
  const now = new Date()
  const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  await schedule.getByLabel(/Item type/).selectOption('EVENT')
  await schedule.getByLabel(/Title/).fill(title)
  await schedule.getByLabel(/Starts/).fill(`${day}T15:00`)
  await schedule.getByLabel('Ends').fill(`${day}T16:00`)
  await schedule.getByRole('button', { name: 'Add to calendar' }).click()
  await expect(schedule.getByRole('article', { name: title })).toBeVisible()

  await page.getByRole('link', { name: 'Calendar', exact: true }).click()
  await expect(page).toHaveURL(/\/calendar$/)
  await expect(page.getByRole('link', { name: title }).first()).toBeVisible()

  const exportResponse = await page.request.get('http://127.0.0.1:3001/api/calendar/export')
  expect(exportResponse.ok()).toBe(true)
  expect(await exportResponse.text()).toContain(`SUMMARY:${title}`)

  await page.goto(applicationUrl)
  await page.getByRole('button', { name: 'Delete', exact: true }).last().click()
  await page.getByRole('button', { name: 'Delete application' }).click()
  await expect(page).toHaveURL(/\/applications$/)

  const afterDelete = await page.request.get('http://127.0.0.1:3001/api/calendar/export')
  expect(await afterDelete.text()).not.toContain(`SUMMARY:${title}`)
})

test('search, filter, sort, and retain application discovery controls', async ({ page }) => {
  await signInAsDemoUser(page)

  await page.getByLabel('Search').fill('shopify')
  await chooseCustomSelectOption(page, 'Status', 'Interview')
  await page.getByRole('button', { name: 'More filters' }).click()
  await page.getByLabel('Applied from').fill('2026-08-20')
  await page.getByLabel('Applied to').fill('2026-08-10')
  await expect(page.getByText('From date must be before or equal to to date')).toBeVisible()
  await expect(page).not.toHaveURL(/appliedFrom=/)
  await page.getByLabel('Applied from').fill('')
  await page.getByLabel('Applied to').fill('')
  await page.getByLabel('Source').fill('Company Website')
  await expect(page).toHaveURL(/search=shopify/)
  await expect(page).toHaveURL(/status=INTERVIEW/)
  await expect(page.getByRole('link', { name: 'Shopify' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'RBC', exact: true })).toHaveCount(0)

  await page.reload()
  await expect(page.getByLabel('Search')).toHaveValue('shopify')
  await expect(page.getByRole('link', { name: 'Shopify' })).toBeVisible()

  await page.getByRole('button', { name: 'Clear filters' }).first().click()
  await expect(page).not.toHaveURL(/search=/)
  await expect(page.getByLabel('Search')).toHaveValue('')
  await expect(page.getByRole('combobox', { name: 'Status' })).toContainText('All statuses')
  await expect(page.getByLabel('Source')).toHaveValue('')
  await chooseCustomSelectOption(page, 'Sort by', 'Company')
  await chooseCustomSelectOption(page, 'Order', 'Ascending')
  await expect(page.getByRole('row').nth(1)).toContainText('Atlas')
})

test('move an application across the board and record its timeline', async ({ page }) => {
  const company = `Board verification ${Date.now()}`
  await signInAsDemoUser(page)

  await page.getByRole('link', { name: 'Add application' }).click()
  await page.getByLabel('Company').fill(company)
  await page.getByLabel('Job title').fill('Pipeline Engineer')
  await chooseCustomSelectOption(page, 'Status', 'Applied')
  await page.getByRole('button', { name: 'Create application' }).click()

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
    const firstSprintResponse = await page.request.post(
      'http://127.0.0.1:3001/api/sprints/start',
      { data: {}, headers: { 'X-Workspace-Id': workspaceId } },
    )
    expect(firstSprintResponse.ok()).toBe(true)
  }
  await page.getByRole('link', { name: 'Board', exact: true }).click()
  const card = page.getByRole('article', {
    name: `${company}, Pipeline Engineer`,
  })
  const screeningColumn = page.getByRole('tabpanel', {
    name: /Screening/,
  })
  const applicationHref = await card.getByRole('link', { name: company }).getAttribute('href')
  const applicationId = applicationHref?.split('/').at(-1)
  if (!applicationId) throw new Error('Created application link is missing its ID')
  const dataTransfer = await page.evaluateHandle(() => new DataTransfer())
  await dataTransfer.evaluate((transfer, id) => transfer.setData('text/plain', id), applicationId)
  await card.dispatchEvent('dragstart', { dataTransfer })
  await screeningColumn.dispatchEvent('dragenter', { dataTransfer })
  await screeningColumn.dispatchEvent('dragover', { dataTransfer })
  await screeningColumn.dispatchEvent('drop', { dataTransfer })
  await card.dispatchEvent('dragend', { dataTransfer })
  await expect(screeningColumn.getByRole('article', {
    name: `${company}, Pipeline Engineer`,
  })).toBeVisible()

  const movedCard = screeningColumn.getByRole('article', {
    name: `${company}, Pipeline Engineer`,
  })
  await movedCard.getByRole('button', { name: `Move ${company} to another status` }).click()
  await page.getByRole('menuitem', { name: 'Interview' }).click()
  const interviewColumn = page.getByRole('tabpanel', {
    name: /Interview/,
  })
  await expect(interviewColumn.getByRole('article', {
    name: `${company}, Pipeline Engineer`,
  })).toBeVisible()

  await interviewColumn.getByRole('link', { name: company }).click()
  await expect(page.getByText('Status changed from APPLIED to SCREENING')).toBeVisible()
  await expect(page.getByText('Status changed from SCREENING to INTERVIEW')).toBeVisible()

  await page.getByRole('button', { name: 'Delete' }).click()
  await page.getByRole('button', { name: 'Delete application' }).click()
  await expect(page).toHaveURL(/\/applications$/)
})

test('add a note and record a status change in the application timeline', async ({ page }) => {
  await signInAsDemoUser(page)

  await page.getByRole('link', { name: 'Add application' }).click()
  await page.getByLabel('Company').fill('Timeline verification')
  await page.getByLabel('Job title').fill('Test Engineer')
  await chooseCustomSelectOption(page, 'Status', 'Applied')
  await page.getByRole('button', { name: 'Create application' }).click()

  await expect(page.getByText('No timeline activity yet')).toBeVisible()
  await page.getByLabel(/Occurrence date/).fill('2026-08-07')
  await page.getByRole('textbox', { name: 'Note', exact: true }).fill('Followed up with the recruiter.')
  await page.getByRole('button', { name: 'Add note' }).click()
  await expect(page.getByText('Followed up with the recruiter.')).toBeVisible()

  await page.getByRole('link', { name: 'Edit', exact: true }).click()
  await chooseCustomSelectOption(page, 'Status', 'Interview')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Status changed from APPLIED to INTERVIEW')).toBeVisible()

  await page.getByRole('button', { name: 'Delete' }).click()
  await page.getByRole('button', { name: 'Delete application' }).click()
  await expect(page).toHaveURL(/\/applications$/)
})
