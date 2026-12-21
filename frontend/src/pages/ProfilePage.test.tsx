import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppProvider } from '../components/ui/AppProvider'
import { useAccountProfile, useDeleteAccount, useResendEmailVerification, useUpdateProfile } from '../hooks/accountHooks'
import { useDashboardSummary } from '../hooks/useDashboardSummary'
import { ProfilePage } from './ProfilePage'

vi.mock('../hooks/accountHooks', () => ({
  useAccountProfile: vi.fn(), useUpdateProfile: vi.fn(), useDeleteAccount: vi.fn(), useResendEmailVerification: vi.fn(),
}))
vi.mock('../hooks/useDashboardSummary', () => ({ useDashboardSummary: vi.fn() }))

const statusCounts = { SAVED: 1, APPLIED: 2, SCREENING: 1, ASSESSMENT: 0, INTERVIEW: 2, OFFER: 1, REJECTED: 1, WITHDRAWN: 0 }

function renderPage() {
  return render(<AppProvider><MemoryRouter><ProfilePage /></MemoryRouter></AppProvider>)
}

describe('ProfilePage', () => {
  const updateMutate = vi.fn()
  const deleteMutate = vi.fn()
  const resendMutate = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(useAccountProfile).mockReturnValue({ isPending: false, isError: false, data: { id: 'user-1', username: 'person', email: 'person@example.com', name: 'Person Name', avatarUrl: null, emailVerified: false, emailDeliveryAvailable: true, authMethods: { password: true, google: false } } } as never)
    vi.mocked(useUpdateProfile).mockReturnValue({ mutate: updateMutate, isPending: false, isError: false, isSuccess: false } as never)
    vi.mocked(useDeleteAccount).mockReturnValue({ mutate: deleteMutate, reset: vi.fn(), isPending: false, isError: false } as never)
    vi.mocked(useResendEmailVerification).mockReturnValue({ mutate: resendMutate, isPending: false, isSuccess: false } as never)
    vi.mocked(useDashboardSummary).mockReturnValue({ isPending: false, isError: false, data: { totalApplications: 8, createdThisWeek: 3, statusCounts } } as never)
  })
  afterEach(cleanup)

  it('introduces the account with name, handle, verification, and sign-in methods', () => {
    renderPage()
    const summary = screen.getByRole('region', { name: 'Profile summary' })
    expect(within(summary).getByRole('heading', { name: 'Person Name' })).toBeInTheDocument()
    expect(within(summary).getByText('@person')).toBeInTheDocument()
    expect(within(summary).getByText('Unverified')).toBeInTheDocument()
    const security = screen.getByRole('region', { name: 'Sign-in and security' })
    expect(within(security).getByText('Enabled')).toBeInTheDocument()
    expect(within(security).getByText('Not connected')).toBeInTheDocument()
  })

  it('updates the display name only after a change and offers email verification', async () => {
    const user = userEvent.setup()
    renderPage()
    expect(screen.getByText('Email not verified')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Resend verification' }))
    expect(resendMutate).toHaveBeenCalledWith('person@example.com')
    expect(screen.getByRole('button', { name: 'Save profile' })).toBeDisabled()
    const name = screen.getByLabelText(/Display name/)
    await user.clear(name); await user.type(name, 'Updated Person')
    await user.click(screen.getByRole('button', { name: 'Save profile' }))
    expect(updateMutate).toHaveBeenCalledWith({ name: 'Updated Person' }, expect.objectContaining({ onSuccess: expect.any(Function) }))
  })

  it('discards unsaved display name changes', async () => {
    const user = userEvent.setup()
    renderPage()
    const name = screen.getByLabelText(/Display name/)
    await user.clear(name); await user.type(name, 'Draft')
    await user.click(screen.getByRole('button', { name: 'Discard changes' }))
    expect(name).toHaveValue('Person Name')
    expect(screen.getByRole('button', { name: 'Save profile' })).toBeDisabled()
  })

  it('shows a validation error for a too-short display name', async () => {
    const user = userEvent.setup()
    renderPage()
    const name = screen.getByLabelText(/Display name/)
    await user.clear(name); await user.type(name, 'A')
    await user.click(screen.getByRole('button', { name: 'Save profile' }))
    expect(await screen.findByText('Name must be at least 2 characters')).toBeInTheDocument()
    expect(updateMutate).not.toHaveBeenCalled()
  })

  it('summarises search activity from the dashboard', () => {
    renderPage()
    const snapshot = screen.getByRole('region', { name: 'Your search at a glance' })
    expect(within(snapshot).getByText('Tracked').nextSibling).toHaveTextContent('8')
    expect(within(snapshot).getByText('In progress').nextSibling).toHaveTextContent('5')
    expect(within(snapshot).getByText('Offers').nextSibling).toHaveTextContent('1')
    expect(within(snapshot).getByText('3 applications added this week.')).toBeInTheDocument()
  })

  it('invites the user to add an application when the ledger is empty', () => {
    vi.mocked(useDashboardSummary).mockReturnValue({ isPending: false, isError: false, data: { totalApplications: 0, createdThisWeek: 0, statusCounts: {} } } as never)
    renderPage()
    expect(screen.getByRole('link', { name: 'Add application' })).toHaveAttribute('href', '/applications/new')
  })

  it('keeps profile settings usable when the activity summary fails', () => {
    vi.mocked(useDashboardSummary).mockReturnValue({ isPending: false, isError: true, data: undefined } as never)
    renderPage()
    expect(screen.getByText(/search summary is unavailable/)).toBeInTheDocument()
    expect(screen.getByLabelText(/Display name/)).toBeEnabled()
  })

  it('asks for confirmation in a dialog before deleting the account', async () => {
    const user = userEvent.setup()
    renderPage()
    expect(screen.queryByLabelText(/Type your email to confirm/)).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Delete account…' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete your account?' })
    await user.type(within(dialog).getByLabelText(/Type your email to confirm/), 'person@example.com')
    await user.type(within(dialog).getByLabelText(/Current password/), 'CurrentPassword1')
    await user.click(within(dialog).getByRole('button', { name: 'Permanently delete account' }))
    expect(deleteMutate).toHaveBeenCalledWith({ email: 'person@example.com', password: 'CurrentPassword1' }, expect.objectContaining({ onSuccess: expect.any(Function) }))
  })
})
