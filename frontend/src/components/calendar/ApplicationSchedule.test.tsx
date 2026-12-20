import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useCalendarEvents, useCreateCalendarItem } from '../../hooks/useCalendar'
import type { CalendarEvent } from '../../types/calendar'
import { AppProvider } from '../ui/AppProvider'
import { ApplicationSchedule } from './ApplicationSchedule'

vi.mock('../../hooks/useCalendar', () => ({ useCalendarEvents: vi.fn(), useCreateCalendarItem: vi.fn() }))

const interview = {
  uid: 'interview-1@job-application-tracker',
  kind: 'INTERVIEW',
  applicationId: 'application-1',
  summary: 'Interview: Acme — Engineer',
  description: '',
  location: null,
  startsAt: '2099-08-15T13:30:00.000Z',
  endsAt: '2099-08-15T14:30:00.000Z',
} satisfies CalendarEvent

const createMutation = { mutateAsync: vi.fn(), isPending: false, isError: false, error: null }

function renderSchedule() {
  return render(<AppProvider><ApplicationSchedule applicationId="application-1" /></AppProvider>)
}

describe('ApplicationSchedule', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(useCreateCalendarItem).mockReturnValue(createMutation as never)
    vi.mocked(useCalendarEvents).mockReturnValue({ data: [interview], isPending: false, isError: false } as never)
  })
  afterEach(cleanup)

  it('lists calendar entries linked to this application', () => {
    renderSchedule()
    expect(screen.getByRole('article', { name: 'Interview: Acme — Engineer' })).toBeVisible()
  })

  it('shows an empty state when nothing is scheduled for the application', () => {
    vi.mocked(useCalendarEvents).mockReturnValue({ data: [], isPending: false, isError: false } as never)
    renderSchedule()
    expect(screen.getByText('Nothing scheduled')).toBeVisible()
  })

  it('shows a retry-able error when the calendar cannot load', () => {
    vi.mocked(useCalendarEvents).mockReturnValue({ data: undefined, isPending: false, isError: true, error: new Error('down') } as never)
    renderSchedule()
    expect(screen.getByText('Unable to load schedule')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Retry' })).toBeVisible()
  })

  it('submits an event for this application with its start time', async () => {
    const user = userEvent.setup()
    createMutation.mutateAsync.mockResolvedValue({})
    renderSchedule()

    await user.type(screen.getByLabelText(/Title/), 'Panel interview')
    await user.type(screen.getByLabelText(/Starts/), '2099-08-16T09:00')
    await user.click(screen.getByRole('button', { name: 'Add to calendar' }))

    expect(createMutation.mutateAsync).toHaveBeenCalledWith(expect.objectContaining({
      type: 'EVENT',
      title: 'Panel interview',
      applicationId: 'application-1',
      endsAt: null,
    }))
  })

  it('blocks submission when the title is missing', async () => {
    const user = userEvent.setup()
    renderSchedule()
    await user.type(screen.getByLabelText(/Starts/), '2099-08-16T09:00')
    await user.click(screen.getByRole('button', { name: 'Add to calendar' }))
    expect(await screen.findByText('Title is required')).toBeVisible()
    expect(createMutation.mutateAsync).not.toHaveBeenCalled()
  })
})
