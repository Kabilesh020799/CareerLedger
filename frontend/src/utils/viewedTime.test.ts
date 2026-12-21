import { describe, expect, it } from 'vitest'
import { formatViewedAgo } from './viewedTime'

const now = new Date('2026-12-21T15:00:00')
const ago = (ms: number) => new Date(now.getTime() - ms).toISOString()

describe('formatViewedAgo', () => {
  it('describes recent opens relative to now', () => {
    expect(formatViewedAgo(ago(20_000), now)).toBe('just now')
    expect(formatViewedAgo(ago(-60_000), now)).toBe('just now')
    expect(formatViewedAgo(ago(5 * 60_000), now)).toMatch(/^5 min/)
    expect(formatViewedAgo(ago(3 * 3_600_000), now)).toMatch(/^3 hr/)
    expect(formatViewedAgo(ago(30 * 3_600_000), now)).toBe('yesterday')
  })

  it('shows a date for older opens, with the year only when it differs', () => {
    expect(formatViewedAgo(new Date('2026-12-15T09:00:00').toISOString(), now)).toBe('Dec 15')
    expect(formatViewedAgo(new Date('2025-12-15T09:00:00').toISOString(), now)).toBe('Dec 15, 2025')
  })

  it('ignores unreadable times', () => {
    expect(formatViewedAgo('not a date', now)).toBeNull()
  })
})
