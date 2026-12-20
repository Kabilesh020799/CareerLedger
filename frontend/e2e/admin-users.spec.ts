import { expect, test, type APIRequestContext } from '@playwright/test'
import { signInAsDemoUser } from './support/demo-auth'

const apiBaseUrl = 'http://127.0.0.1:3001/api'

async function createPasswordAccount(request: APIRequestContext, username: string, email: string) {
  const response = await request.post(`${apiBaseUrl}/auth/signup`, {
    data: { name: 'Managed Person', username, email, password: 'SecurePassword1' },
  })
  expect(response.status()).toBe(201)
}

test('administrator edits account details and sets a new password', async ({ page, request }) => {
  const suffix = `${Date.now()}-${test.info().parallelIndex}`
  const username = `admin_target_${suffix}`
  const email = `admin-target-${suffix}@example.com`
  await createPasswordAccount(request, username, email)

  await signInAsDemoUser(page)
  await page.goto('/admin/users')
  await page.getByLabel('Search users').fill(username)
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await expect(page.getByText(email, { exact: true })).toBeVisible()

  await page.getByRole('button', { name: `Edit ${email}` }).click()
  const editDialog = page.getByRole('dialog', { name: 'Edit user details' })
  await editDialog.getByLabel('Name', { exact: true }).fill('Renamed Person')
  await editDialog.getByRole('button', { name: 'Save details' }).click()
  await expect(editDialog).toBeHidden()
  await expect(page.getByText('Renamed Person', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: `Set password for ${email}` }).click()
  const passwordDialog = page.getByRole('dialog', { name: 'Set password' })
  await passwordDialog.getByLabel('New password', { exact: true }).fill('ResetPassword1')
  await passwordDialog.getByLabel('Confirm new password').fill('ResetPassword1')
  await passwordDialog.getByRole('button', { name: 'Set password' }).click()
  await expect(passwordDialog).toBeHidden()

  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await page.getByLabel('Username').fill(username)
  await page.getByLabel('Password').fill('ResetPassword1')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/applications$/)
})

test('administrator turns Email sync on for a single account', async ({ page, request }) => {
  const suffix = `${Date.now()}-${test.info().parallelIndex}`
  const username = `admin_sync_${suffix}`
  const email = `admin-sync-${suffix}@example.com`
  await createPasswordAccount(request, username, email)

  await signInAsDemoUser(page)
  await page.goto('/admin/users')
  await page.getByLabel('Search users').fill(username)
  await page.getByRole('button', { name: 'Search', exact: true }).click()

  const emailSync = page.getByLabel(`Email sync for ${email}`)
  await expect(emailSync).not.toBeChecked()
  await emailSync.click({ force: true })
  await expect(emailSync).toBeChecked()
  await expect(page.getByText('Email sync enabled', { exact: true })).toBeVisible()
})

test('administrator is told when an edited username is already taken', async ({ page, request }) => {
  const suffix = `${Date.now()}-${test.info().parallelIndex}`
  const username = `admin_target_${suffix}`
  const takenUsername = `admin_taken_${suffix}`
  const email = `admin-target-${suffix}@example.com`
  await createPasswordAccount(request, username, email)
  await createPasswordAccount(request, takenUsername, `admin-taken-${suffix}@example.com`)

  await signInAsDemoUser(page)
  await page.goto('/admin/users')
  await page.getByLabel('Search users').fill(username)
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await page.getByRole('button', { name: `Edit ${email}` }).click()

  const editDialog = page.getByRole('dialog', { name: 'Edit user details' })
  await editDialog.getByLabel('Username').fill(takenUsername)
  await editDialog.getByRole('button', { name: 'Save details' }).click()

  await expect(editDialog.getByText('Another account already uses that username or email')).toBeVisible()
  await expect(editDialog).toBeVisible()
})
