import { expect, test } from '@playwright/test'
import { signInAsDemoUser } from './support/demo-auth'

test('profile introduces the account and summarises search activity', async ({ page }) => {
  await signInAsDemoUser(page)
  await page.goto('/profile')

  const summary = page.getByRole('region', { name: 'Profile summary' })
  await expect(summary).toBeVisible()
  await expect(summary.getByText(`@${process.env.DEMO_USER_USERNAME}`)).toBeVisible()
  await expect(page.getByRole('region', { name: 'Sign-in and security' }).getByText('Enabled')).toBeVisible()

  const snapshot = page.getByRole('region', { name: 'Your search at a glance' })
  await expect(snapshot.getByText('Tracked')).toBeVisible()
  await snapshot.getByRole('link', { name: 'Open dashboard' }).click()
  await expect(page).toHaveURL(/\/dashboard$/)
})

test('display name changes can be discarded or saved', async ({ page }) => {
  await signInAsDemoUser(page)
  await page.goto('/profile')

  const save = page.getByRole('button', { name: 'Save profile' })
  const name = page.getByLabel('Display name')
  const original = await name.inputValue()
  await expect(save).toBeDisabled()

  await name.fill('Draft name')
  await page.getByRole('button', { name: 'Discard changes' }).click()
  await expect(name).toHaveValue(original)
  await expect(save).toBeDisabled()

  await name.fill('Ledger Keeper')
  await save.click()
  await expect(page.getByRole('status').filter({ hasText: 'Profile updated.' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Profile summary' }).getByRole('heading', { name: 'Ledger Keeper' })).toBeVisible()

  await page.reload()
  await expect(page.getByLabel('Display name')).toHaveValue('Ledger Keeper')

  await page.getByLabel('Display name').fill(original)
  await page.getByRole('button', { name: 'Save profile' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Profile updated.' })).toBeVisible()
})

test('account deletion asks for confirmation and rejects a wrong email', async ({ page }) => {
  await signInAsDemoUser(page)
  await page.goto('/profile')

  await page.getByRole('button', { name: 'Delete account…' }).click()
  const dialog = page.getByRole('alertdialog', { name: 'Delete your account?' })
  await expect(dialog).toBeVisible()
  await dialog.getByLabel('Type your email to confirm').fill('someone-else@example.invalid')
  await dialog.getByLabel('Current password').fill('WrongPassword1')
  await dialog.getByRole('button', { name: 'Permanently delete account' }).click()
  await expect(dialog.getByRole('alert')).toContainText('Account confirmation failed')

  await dialog.getByRole('button', { name: 'Keep my account' }).click()
  await expect(dialog).toBeHidden()
  await expect(page).toHaveURL(/\/profile$/)
})

test('the signed-in user at the bottom of the sidebar opens the profile', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await signInAsDemoUser(page)

  const profileLink = page.getByRole('link', { name: /^Open profile for / })
  await expect(profileLink).toBeVisible()
  await expect(profileLink).toContainText('View profile')
  await profileLink.click()
  await expect(page).toHaveURL(/\/profile$/)
  await expect(page.getByRole('heading', { name: 'Profile', level: 1 })).toBeVisible()
  await expect(profileLink).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('link', { name: 'Profile', exact: true })).toHaveCount(0)
})

test('the profile is reachable from More navigation on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await signInAsDemoUser(page)

  await page.getByRole('button', { name: 'Open more navigation' }).click()
  await page.getByRole('link', { name: /^Open profile for / }).click()
  await expect(page).toHaveURL(/\/profile$/)
  await expect(page.getByRole('region', { name: 'Profile summary' })).toBeVisible()
})
