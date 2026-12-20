import { useQuery } from '@tanstack/react-query'
import type { LinkedInJobsQuery } from '../schemas/linkedin-jobs.schema'
import { searchLinkedInJobs } from '../services/linkedin-jobs.service'
import { useSession } from './useSession'

// Every request uses a paid search, so visited result pages are reused and failures are retried only on request.
const resultsFreshMs = 10 * 60_000

export function useLinkedInJobs(search: LinkedInJobsQuery, page: number) {
  const { data: session } = useSession()

  return useQuery({
    queryKey: ['linkedin-jobs', session?.user?.id, search.keywords, search.location, search.postedWithin, page],
    queryFn: ({ signal }) => searchLinkedInJobs(search, page, signal),
    enabled: Boolean(session?.user && search.keywords),
    retry: false,
    staleTime: resultsFreshMs,
    gcTime: resultsFreshMs,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
}
