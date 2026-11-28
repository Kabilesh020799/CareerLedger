import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AppProvider } from '../ui/AppProvider'
import { applicationStatusTokens } from '../ui/palette'
import { StatusBadge } from './StatusBadge'

describe('StatusBadge', () => {
  it('renders the applied status as a compact title-case badge', () => {
    render(<AppProvider><StatusBadge status="APPLIED" /></AppProvider>)

    const badge = screen.getByText('Applied')
    expect(badge).toBeInTheDocument()
    expect(badge).toHaveClass('chakra-badge')
  })

  it('maps every workflow status to its own ledger status token', () => {
    expect(applicationStatusTokens).toEqual({
      SAVED: 'saved',
      APPLIED: 'applied',
      SCREENING: 'screening',
      ASSESSMENT: 'assessment',
      INTERVIEW: 'interview',
      OFFER: 'offer',
      REJECTED: 'rejected',
      WITHDRAWN: 'withdrawn',
    })
    expect(new Set(Object.values(applicationStatusTokens)).size).toBe(8)
  })
})
