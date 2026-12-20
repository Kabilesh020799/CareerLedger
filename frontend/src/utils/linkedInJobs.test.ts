import { describe, expect, it } from 'vitest'
import type { LinkedInJob } from '../services/linkedin-jobs.service'
import { sortLinkedInJobs } from './linkedInJobs'

const job = (id: string, postedOn: string | null, postedAgo: string | null): LinkedInJob =>
  ({ id, title: id, company: null, location: null, postedOn, postedAgo, url: null })

const jobs = [
  job('undated', null, null),
  job('five hours', '2026-12-15', '5 hours ago'),
  job('last week', '2026-12-08', '1 week ago'),
  job('minutes', '2026-12-15', '20 minutes ago'),
]

describe('sortLinkedInJobs', () => {
  it.each([
    ['relevance', ['undated', 'five hours', 'last week', 'minutes']],
    ['newest', ['minutes', 'five hours', 'last week', 'undated']],
    ['oldest', ['last week', 'five hours', 'minutes', 'undated']],
  ] as const)('orders postings by %s', (order, expected) => {
    expect(sortLinkedInJobs(jobs, order).map(({ id }) => id)).toEqual(expected)
  })
})
