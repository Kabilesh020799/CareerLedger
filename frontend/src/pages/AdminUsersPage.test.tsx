import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppProvider } from '../components/ui/AppProvider'
import { useAdminUsers } from '../hooks/useAdminUsers'
import { useSetAdminGmailSync, useSetAdminUserPassword, useUpdateAdminUser } from '../hooks/useAdminUserMutations'
import { AdminUsersPage } from './AdminUsersPage'

vi.mock('../hooks/useAdminUsers', () => ({ useAdminUsers: vi.fn() }))
vi.mock('../hooks/useAdminUserMutations', () => ({
  useUpdateAdminUser: vi.fn(),
  useSetAdminUserPassword: vi.fn(),
  useSetAdminGmailSync: vi.fn(),
}))

const alex = {
  id: 'user-1',
  username: 'alex',
  email: 'alex@example.com',
  name: 'Alex',
  emailVerifiedAt: null,
  createdAt: '2026-08-01T00:00:00.000Z',
  authMethods: { password: true, google: false },
  applicationCount: 4,
  workspaceCount: 1,
  gmailSyncEnabled: false,
}

describe('AdminUsersPage', () => {
  const updateMutate = vi.fn()
  const passwordMutate = vi.fn()
  const gmailSyncMutate = vi.fn()

  afterEach(() => cleanup())

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(useAdminUsers).mockReturnValue({
      isPending: false,
      isError: false,
      data: {
        summary: { totalUsers: 2, verifiedUsers: 1, passwordUsers: 2, googleUsers: 1 },
        users: [alex],
        pagination: { page: 1, pageSize: 25, totalItems: 1, totalPages: 1 },
      },
    } as never)
    vi.mocked(useUpdateAdminUser).mockReturnValue({ mutate: updateMutate, isPending: false, isError: false } as never)
    vi.mocked(useSetAdminUserPassword).mockReturnValue({ mutate: passwordMutate, isPending: false, isError: false } as never)
    vi.mocked(useSetAdminGmailSync).mockReturnValue({ mutate: gmailSyncMutate, isPending: false, isError: false } as never)
  })

  function renderPage() {
    render(<AppProvider><MemoryRouter><AdminUsersPage /></MemoryRouter></AppProvider>)
  }

  it('turns Gmail sync access on for an account without changing its other details', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(screen.getByLabelText('Email sync for alex@example.com'))

    expect(gmailSyncMutate).toHaveBeenCalledWith({ userId: 'user-1', enabled: true })
  })

  it('shows account totals and non-sensitive user details', () => {
    renderPage()
    expect(screen.getByText('User accounts')).toBeInTheDocument()
    expect(screen.getByText('alex@example.com')).toBeInTheDocument()
    expect(screen.getByText('Unverified')).toBeInTheDocument()
    expect(screen.getByText('4')).toBeInTheDocument()
  })

  it('edits a user details and saves the changed values for that account', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(screen.getByRole('button', { name: 'Edit alex@example.com' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('heading', { name: 'Edit user details' })).toBeInTheDocument()
    expect(within(dialog).getByLabelText(/Name/)).toHaveValue('Alex')
    expect(within(dialog).getByLabelText(/Username/)).toHaveValue('alex')
    expect(within(dialog).getByLabelText(/Email/)).toHaveValue('alex@example.com')

    await user.clear(within(dialog).getByLabelText(/Name/))
    await user.type(within(dialog).getByLabelText(/Name/), 'Alexandra Reid')
    await user.click(within(dialog).getByRole('button', { name: 'Save details' }))

    await waitFor(() => expect(updateMutate).toHaveBeenCalledTimes(1))
    expect(updateMutate.mock.calls[0][0]).toEqual({
      userId: 'user-1',
      input: { name: 'Alexandra Reid', username: 'alex', email: 'alex@example.com' },
    })
  })

  it('blocks an invalid email in the edit dialog without saving', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(screen.getByRole('button', { name: 'Edit alex@example.com' }))
    const dialog = await screen.findByRole('dialog')
    await user.clear(within(dialog).getByLabelText(/Email/))
    await user.type(within(dialog).getByLabelText(/Email/), 'not-an-email')
    await user.click(within(dialog).getByRole('button', { name: 'Save details' }))

    expect(await within(dialog).findByText('Enter a valid email address')).toBeInTheDocument()
    expect(updateMutate).not.toHaveBeenCalled()
  })

  it('sets a new password only when both password entries match', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(screen.getByRole('button', { name: 'Set password for alex@example.com' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText(/Set a new password for alex@example.com/)).toBeInTheDocument()

    await user.type(within(dialog).getByLabelText('New password'), 'NewSecurePassword1')
    await user.type(within(dialog).getByLabelText('Confirm new password'), 'DifferentPassword1')
    await user.click(within(dialog).getByRole('button', { name: 'Set password' }))
    expect(await within(dialog).findByText('Passwords do not match')).toBeInTheDocument()
    expect(passwordMutate).not.toHaveBeenCalled()

    await user.clear(within(dialog).getByLabelText('Confirm new password'))
    await user.type(within(dialog).getByLabelText('Confirm new password'), 'NewSecurePassword1')
    await user.click(within(dialog).getByRole('button', { name: 'Set password' }))

    await waitFor(() => expect(passwordMutate).toHaveBeenCalledTimes(1))
    expect(passwordMutate.mock.calls[0][0]).toEqual({ userId: 'user-1', password: 'NewSecurePassword1' })
  })
})
