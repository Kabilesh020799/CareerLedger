import { api } from './api'

/** Read-only posting from a row in one tab of the connected spreadsheet. */
export type ScanJob = {
  row: number
  company: string
  role: string
  dateFound: string | null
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
