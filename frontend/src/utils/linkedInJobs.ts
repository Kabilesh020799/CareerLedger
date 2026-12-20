import type { LinkedInJob } from '../services/linkedin-jobs.service'

export const jobSortOrders = ['relevance', 'newest', 'oldest'] as const
export type JobSortOrder = (typeof jobSortOrders)[number]

const unitMinutes: Record<string, number> = { minute: 1, hour: 60, day: 1_440, week: 10_080, month: 43_200 }

function ageInMinutes(postedAgo: string | null) {
  const match = /(\d+)\s+(minute|hour|day|week|month)s?\s+ago/i.exec(postedAgo ?? '')
  return match ? Number(match[1]) * unitMinutes[match[2].toLowerCase()] : 0
}

/** Orders loaded postings by date, using the relative age within a day and keeping undated postings last. */
export function sortLinkedInJobs(jobs: LinkedInJob[], order: JobSortOrder) {
  if (order === 'relevance') return jobs
  const direction = order === 'newest' ? 1 : -1
  return [...jobs].sort((left, right) => {
    if (!left.postedOn || !right.postedOn) return Number(!left.postedOn) - Number(!right.postedOn)
    return direction * (right.postedOn.localeCompare(left.postedOn) || ageInMinutes(left.postedAgo) - ageInMinutes(right.postedAgo))
  })
}
