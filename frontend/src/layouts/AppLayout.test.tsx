import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppProvider } from '../components/ui/AppProvider'
import { useGmailUpdateReviews } from '../hooks/useGmailUpdateReviews'
import { useLogout } from '../hooks/useLogout'
import { useSession } from '../hooks/useSession'
import { useWorkspace } from '../hooks/useWorkspace'
import { AppLayout } from './AppLayout'

vi.mock('../hooks/useSession', () => ({ useSession: vi.fn() }))
vi.mock('../hooks/useLogout', () => ({ useLogout: vi.fn() }))
vi.mock('../hooks/useGmailUpdateReviews', () => ({ useGmailUpdateReviews: vi.fn() }))
vi.mock('../hooks/useWorkspace', () => ({ useWorkspace: vi.fn() }))

function renderLayout(path = '/applications') {
  return render(<AppProvider><MemoryRouter initialEntries={[path]}><Routes><Route element={<AppLayout />}><Route path="*" element={<p>Page content</p>} /></Route></Routes></MemoryRouter></AppProvider>)
}

describe('AppLayout', () => {
  beforeEach(() => {
    vi.mocked(useSession).mockReturnValue({ data: { user: { id: 'user-1', username: 'person', email: 'person@example.com', name: 'Person Name', avatarUrl: null, emailVerifiedAt: null, isAdmin: false, gmailSyncEnabled: false } } } as never)
    vi.mocked(useLogout).mockReturnValue({ mutate: vi.fn(), isPending: false, isError: false } as never)
    vi.mocked(useGmailUpdateReviews).mockReturnValue({ data: [] } as never)
    vi.mocked(useWorkspace).mockReturnValue({ isError: false, isLoading: false, isReady: true, workspaceId: null, memberships: [], setWorkspaceId: vi.fn(), refetch: vi.fn() } as never)
  })
  afterEach(cleanup)

  it('opens the profile from the signed-in user at the bottom of the sidebar', async () => {
    const user = userEvent.setup()
    renderLayout()
    await user.click(screen.getByRole('button', { name: 'Open more navigation' }))
    const profileLink = screen.getByRole('link', { name: 'Open profile for Person Name' })
    expect(profileLink).toHaveAttribute('href', '/profile')
    expect(within(profileLink).getByText('View profile')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Settings/ }))
    const primary = screen.getByRole('navigation', { name: 'Primary navigation' })
    expect(within(primary).getByRole('link', { name: 'Notifications' })).toBeInTheDocument()
    expect(within(primary).queryByRole('link', { name: 'Profile' })).not.toBeInTheDocument()
  })

  it('marks the profile link as current on the profile page', async () => {
    const user = userEvent.setup()
    renderLayout('/profile')
    await user.click(screen.getByRole('button', { name: 'Open more navigation' }))
    expect(screen.getByRole('link', { name: 'Open profile for Person Name' })).toHaveAttribute('aria-current', 'page')
  })

  it('falls back to the username when no display name is set', async () => {
    const user = userEvent.setup()
    vi.mocked(useSession).mockReturnValue({ data: { user: { id: 'user-1', username: 'person', email: 'person@example.com', name: null, avatarUrl: null, emailVerifiedAt: null, isAdmin: false, gmailSyncEnabled: false } } } as never)
    renderLayout()
    await user.click(screen.getByRole('button', { name: 'Open more navigation' }))
    expect(screen.getByRole('link', { name: 'Open profile for person' })).toBeInTheDocument()
  })
})
