import { expect, test } from '@playwright/test'
import { signInAsDemoUser } from './support/demo-auth'

test('settings sections are reachable from one tab strip', async ({ page }) => {
  await signInAsDemoUser(page)
  await page.goto('/profile')

  const sections = page.getByRole('navigation', { name: 'Settings sections' })
  await expect(sections).toBeVisible()
  await sections.getByRole('link', { name: 'Data' }).click()
  await expect(page).toHaveURL(/\/data$/)
  await expect(page.getByRole('heading', { name: 'Data and backups' })).toBeVisible()
  await expect(sections.getByRole('link', { name: 'Data' })).toHaveAttribute('aria-current', 'page')

  await sections.getByRole('link', { name: 'Team' }).click()
  await expect(page).toHaveURL(/\/team$/)
  await expect(page.getByRole('heading', { name: 'Team workspace' })).toBeVisible()
})

test('application details show documents and reminders beside the timeline on desktop', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await signInAsDemoUser(page)
  await page.getByRole('link', { name: 'Shopify' }).click()

  const timeline = page.locator('#timeline')
  const reminders = page.locator('#reminders')
  await expect(timeline).toBeVisible()
  await expect(reminders).toBeVisible()

  const timelineBox = await timeline.boundingBox()
  const remindersBox = await reminders.boundingBox()
  expect(timelineBox).not.toBeNull()
  expect(remindersBox).not.toBeNull()
  // The reminders panel sits in the right-hand column, not below the timeline.
  expect(remindersBox!.x).toBeGreaterThan(timelineBox!.x + timelineBox!.width - 1)
})

test('calendar shows a seven-day month grid on desktop', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await signInAsDemoUser(page)
  await page.getByRole('link', { name: 'Calendar' }).click()
  await expect(page).toHaveURL(/\/calendar$/)

  for (const day of ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']) {
    await expect(page.getByText(day, { exact: true }).first()).toBeVisible()
  }
  await expect(page.getByRole('heading', { name: 'Calendar', level: 1 })).toBeVisible()
})
