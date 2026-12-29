import { api } from './api'

/** Read-only posting from a row in one tab of the connected spreadsheet. */
export type ScanJob = {
  row: number
  company: string
  role: string
  dateFound: string | null
  /** Day the posting went live (`YYYY-MM-DD`), when the spreadsheet states one. */
  postedOn: string | null
  /** Whether `postedOn` was worked out from wording such as "2 days ago". */
  postedOnApproximate: boolean
  location: string | null
  sourceUrl: string | null
  /** Fit score from 0 to 5 when the tab has a Fit Score column and the row has a number. */
  fitScore: number | null
}

/** A spreadsheet tab that lists jobs, in sheet order. */
export type ScanTab = {
  id: number
  title: string
  jobs: ScanJob[]
}

export async function getScanTabs(signal: AbortSignal) {
  const response = await api.get<{ tabs: ScanTab[] }>('/job-scan', { signal })
  return response.data.tabs
}

/** When the signed-in user last opened a Job Scan posting, keyed by its link. */
export type JobScanView = {
  url: string
  viewedAt: string
}

export async function getJobScanViews(signal: AbortSignal) {
  const response = await api.get<{ views: JobScanView[] }>('/job-scan/views', { signal })
  return response.data.views
}

/** Marks a posting as viewed now. Opening it again refreshes the time. */
export async function markJobScanViewed(url: string) {
  const response = await api.put<JobScanView>('/job-scan/views', { url })
  return response.data
}

export async function markJobScanUnviewed(url: string) {
  await api.delete('/job-scan/views', { data: { url } })
}
