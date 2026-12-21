import { describe, expect, it } from 'vitest'
import { getProfileDisplayName, summarizeProfileSnapshot } from './profileSnapshot'

describe('summarizeProfileSnapshot', () => {
  it('counts applied through interview as in progress and reports interviews and offers', () => {
    expect(summarizeProfileSnapshot(12, { SAVED: 2, APPLIED: 3, SCREENING: 1, ASSESSMENT: 1, INTERVIEW: 2, OFFER: 1, REJECTED: 1, WITHDRAWN: 1 }))
      .toEqual({ tracked: 12, inProgress: 7, interviewing: 2, offers: 1 })
  })

  it('treats missing statuses as zero', () => {
    expect(summarizeProfileSnapshot(0, {})).toEqual({ tracked: 0, inProgress: 0, interviewing: 0, offers: 0 })
  })
})

describe('getProfileDisplayName', () => {
  it('prefers the display name, then username, then the email local part', () => {
    expect(getProfileDisplayName({ name: ' Ada ', username: 'ada', email: 'ada@example.com' })).toBe('Ada')
    expect(getProfileDisplayName({ name: null, username: 'ada', email: 'ada@example.com' })).toBe('ada')
    expect(getProfileDisplayName({ name: '', username: null, email: 'ada.l@example.com' })).toBe('ada.l')
  })
})
