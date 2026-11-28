import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AppProvider } from './AppProvider'
import { SettingsTabs } from './SettingsTabs'

describe('SettingsTabs', () => {
  it('lists every settings section as a link and marks the current one', () => {
    render(
      <AppProvider>
        <MemoryRouter initialEntries={['/team']}>
          <SettingsTabs />
        </MemoryRouter>
      </AppProvider>,
    )

    const nav = screen.getByRole('navigation', { name: 'Settings sections' })
    expect(nav).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/profile')
    expect(screen.getByRole('link', { name: 'Notifications' })).toHaveAttribute('href', '/notifications')
    expect(screen.getByRole('link', { name: 'Data' })).toHaveAttribute('href', '/data')
    expect(screen.getByRole('link', { name: 'Team' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Profile' })).not.toHaveAttribute('aria-current')
  })
})
