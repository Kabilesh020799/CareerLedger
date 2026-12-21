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
