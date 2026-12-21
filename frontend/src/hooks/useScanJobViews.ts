import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useMemo } from 'react'
import { useFeedback } from '../components/ui/feedback-context'
import { getJobScanViews, markJobScanUnviewed, markJobScanViewed, type JobScanView } from '../services/job-scan.service'
import { useSession } from './useSession'

export const scanJobViewQueryKeys = {
  all: ['job-scan-views'] as const,
  user: (userId: string | undefined) => ['job-scan-views', userId] as const,
}
const setViewedMutationKey = ['job-scan-views', 'set'] as const

/** Viewed Job Scan postings for the signed-in user, stored in PostgreSQL. */
export function useScanJobViews() {
  const { data: session } = useSession()
  return useQuery({
    queryKey: scanJobViewQueryKeys.user(session?.user?.id),
    queryFn: ({ signal }) => getJobScanViews(signal),
    enabled: Boolean(session?.user),
    staleTime: 30_000,
  })
}

type SetViewedInput = { url: string; viewed: boolean }

/**
 * Marks a posting viewed or not viewed. The change shows immediately, rolls
 * back with an error message if it cannot be saved, and is re-read from the
 * server once no other viewed-state change is still in flight.
 */
export function useSetScanJobViewed() {
  const queryClient = useQueryClient()
  const { data: session } = useSession()
  const { show } = useFeedback()
  const queryKey = scanJobViewQueryKeys.user(session?.user?.id)

  return useMutation({
    mutationKey: setViewedMutationKey,
    mutationFn: async ({ url, viewed }: SetViewedInput): Promise<void> => {
      if (viewed) await markJobScanViewed(url)
      else await markJobScanUnviewed(url)
    },
    onMutate: async ({ url, viewed }): Promise<{ previous: JobScanView[] | undefined }> => {
      await queryClient.cancelQueries({ queryKey })
      const previous = queryClient.getQueryData<JobScanView[]>(queryKey)
      queryClient.setQueryData<JobScanView[]>(queryKey, (current = []) => {
        const others = current.filter((view) => view.url !== url)
        return viewed ? [{ url, viewedAt: new Date().toISOString() }, ...others] : others
      })
      return { previous }
    },
    onError: (_error, { viewed }, context) => {
      queryClient.setQueryData(queryKey, context?.previous)
      show(viewed ? 'Could not mark the job as viewed' : 'Could not mark the job as not viewed', {
        status: 'error',
        description: 'Your change was not saved. Try again in a moment.',
      })
    },
    onSettled: () => {
      // Avoid overwriting a newer optimistic change with an older server read.
      if (queryClient.isMutating({ mutationKey: setViewedMutationKey }) <= 1) {
        return queryClient.invalidateQueries({ queryKey })
      }
    },
  })
}

/** Viewed-state lookups and actions shared by the Job Scan page and the dashboard. */
export type ScanJobViewState = {
  /** When the posting was last opened, or null when it is not viewed or has no link. */
  viewedAt: (url: string | null) => string | null
  /** Records that the posting link was opened. */
  markOpened: (url: string) => void
  setViewed: (url: string, viewed: boolean) => void
}

export function useScanJobViewState(): ScanJobViewState {
  const views = useScanJobViews()
  const { mutate } = useSetScanJobViewed()
  const byUrl = useMemo(() => new Map((views.data ?? []).map((view) => [view.url, view.viewedAt])), [views.data])
  const viewedAt = useCallback((url: string | null) => (url ? byUrl.get(url) ?? null : null), [byUrl])
  const setViewed = useCallback((url: string, viewed: boolean) => mutate({ url, viewed }), [mutate])
  const markOpened = useCallback((url: string) => mutate({ url, viewed: true }), [mutate])
  return useMemo(() => ({ viewedAt, markOpened, setViewed }), [viewedAt, markOpened, setViewed])
}
