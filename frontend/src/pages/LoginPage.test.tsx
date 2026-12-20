import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppProvider } from '../components/ui/AppProvider'
import { LoginPage } from './LoginPage'

const passwordLogin = vi.hoisted(() => ({ mutateAsync: vi.fn() }))

vi.mock('../hooks/useSession', () => ({
  useSession: () => ({ data: { user: null } }),
}))

vi.mock('../hooks/usePasswordLogin', () => ({
  usePasswordLogin: () => ({
    mutateAsync: passwordLogin.mutateAsync,
    isPending: false,
    isError: false,
  }),
}))

describe('production HTTP login', () => {
  beforeEach(() => vi.clearAllMocks())
  afterEach(() => {
    cleanup()
    vi.unstubAllEnvs()
  })

  it('offers password login and warns that credentials are not encrypted', () => {
    vi.stubEnv('VITE_ENABLE_PASSWORD_LOGIN', 'true')
    vi.stubEnv('VITE_ENABLE_GOOGLE_LOGIN', 'false')
    vi.stubEnv('VITE_INSECURE_HTTP_DEPLOYMENT', 'true')

    render(
      <AppProvider>
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>
      </AppProvider>,
    )

    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
    expect(screen.getByText('CareerLedger')).toBeInTheDocument()
    expect(screen.getByText('Your job search, organized.')).toBeInTheDocument()
    expect(screen.getByText('Insecure HTTP connection')).toBeInTheDocument()
    expect(screen.getByLabelText('Username')).toBeInTheDocument()
    expect(screen.getByLabelText('Password')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Forgot your password?' })).toHaveAttribute('href', '/forgot-password')
    expect(screen.queryByRole('link', { name: 'Continue with Google' })).not.toBeInTheDocument()
  })

  it('offers remember me unchecked and sends the choice with a password sign-in', async () => {
    vi.stubEnv('VITE_ENABLE_PASSWORD_LOGIN', 'true')
    vi.stubEnv('VITE_ENABLE_GOOGLE_LOGIN', 'false')
    vi.stubEnv('VITE_INSECURE_HTTP_DEPLOYMENT', 'false')
    const user = userEvent.setup()

    render(
      <AppProvider>
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>
      </AppProvider>,
    )

    const rememberMe = screen.getByRole('checkbox', { name: 'Remember me on this device' })
    expect(rememberMe).not.toBeChecked()

    await user.type(screen.getByLabelText('Username'), 'demo')
    await user.type(screen.getByLabelText('Password'), 'ValidTestPassword1')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    await waitFor(() => expect(passwordLogin.mutateAsync).toHaveBeenCalledTimes(1))
    expect(passwordLogin.mutateAsync).toHaveBeenLastCalledWith(
      { username: 'demo', password: 'ValidTestPassword1', rememberMe: false },
    )

    await user.click(rememberMe)
    expect(rememberMe).toBeChecked()
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    await waitFor(() => expect(passwordLogin.mutateAsync).toHaveBeenCalledTimes(2))
    expect(passwordLogin.mutateAsync).toHaveBeenLastCalledWith(
      { username: 'demo', password: 'ValidTestPassword1', rememberMe: true },
    )
  })

  it('carries the remember me choice into Google sign-in', async () => {
    vi.stubEnv('VITE_ENABLE_PASSWORD_LOGIN', 'false')
    vi.stubEnv('VITE_ENABLE_GOOGLE_LOGIN', 'true')
    vi.stubEnv('VITE_INSECURE_HTTP_DEPLOYMENT', 'false')
    const user = userEvent.setup()

    render(
      <AppProvider>
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>
      </AppProvider>,
    )

    const googleLink = screen.getByRole('link', { name: 'Continue with Google' })
    expect(googleLink.getAttribute('href')).toMatch(/\/auth\/google$/)

    await user.click(screen.getByRole('checkbox', { name: 'Remember me on this device' }))
    expect(googleLink.getAttribute('href')).toMatch(/\/auth\/google\?rememberMe=true$/)
  })
})
