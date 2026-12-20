import { useQuery } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import { getScanTabs } from '../services/job-scan.service'
import { useSession } from './useSession'

const scanRefreshIntervalMs = 60_000

export function useScanTabs() {
  const { data: session } = useSession()

  return useQuery({
    queryKey: ['job-scan', session?.user?.id],
    queryFn: ({ signal }) => getScanTabs(signal),
    enabled: Boolean(session?.user),
    retry: false,
    refetchInterval: (query) => isScanDisconnected(query.state.error) ? false : scanRefreshIntervalMs,
    gcTime: 0,
  })
}

export function isScanDisconnected(error: unknown) {
  return isAxiosError(error) && error.response?.status === 404
}
