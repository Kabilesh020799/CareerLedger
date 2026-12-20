import { z } from 'zod'

export const linkedInJobsSearchSchema = z.object({
  keywords: z.string().trim().min(1, 'Enter keywords to search').max(500, 'Keywords must be 500 characters or fewer'),
  location: z.string().trim().max(200, 'Location must be 200 characters or fewer'),
})

export const postedWithinPeriods = ['hour', 'day', 'week', 'month'] as const
export type PostedWithin = (typeof postedWithinPeriods)[number]

export type LinkedInJobsSearch = z.infer<typeof linkedInJobsSearchSchema>

/** A submitted search together with its optional posting-date filter. */
export type LinkedInJobsQuery = LinkedInJobsSearch & { postedWithin?: PostedWithin }
