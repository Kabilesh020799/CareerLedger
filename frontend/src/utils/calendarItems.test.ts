import { describe, expect, it } from 'vitest'
import type { CalendarEvent } from '../types/calendar'
import { applicationScheduleEntries } from './calendarItems'

function entry(uid: string, applicationId: string | null, startsAt: string): CalendarEvent {
  return { uid, kind: 'EVENT', applicationId, summary: uid, description: '', location: null, startsAt, endsAt: startsAt }
}

describe('applicationScheduleEntries', () => {
  it('returns only the application entries in chronological order', () => {
    const events = [
      entry('late', 'application-1', '2099-09-02T10:00:00.000Z'),
      entry('other', 'application-2', '2099-09-01T10:00:00.000Z'),
      entry('unlinked', null, '2099-09-01T09:00:00.000Z'),
      entry('early', 'application-1', '2099-09-01T10:00:00.000Z'),
    ]
    expect(applicationScheduleEntries(events, 'application-1').map((event) => event.uid)).toEqual(['early', 'late'])
  })
})
