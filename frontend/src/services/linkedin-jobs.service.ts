import type { LinkedInJobsQuery } from '../schemas/linkedin-jobs.schema'
import { api } from './api'

/** Read-only LinkedIn posting returned by a job search. */
export type LinkedInJob = {
  id: string
  title: string
  company: string | null
  location: string | null
  postedOn: string | null
  postedAgo: string | null
  url: string | null
}

export type LinkedInJobsPage = { jobs: LinkedInJob[]; page: number; hasNextPage: boolean }

export async function searchLinkedInJobs({ keywords, location, postedWithin }: LinkedInJobsQuery, page: number, signal: AbortSignal) {
  const response = await api.get<LinkedInJobsPage>('/linkedin-jobs', {
    params: { q: keywords, location: location || undefined, postedWithin, page },
    signal,
  })
  return response.data
}
