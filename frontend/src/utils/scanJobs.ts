import type { ScanJob } from '../services/job-scan.service'

export const scanSortOrders = ['sheet', 'newest', 'oldest', 'fit', 'company', 'role'] as const
export type ScanSortOrder = (typeof scanSortOrders)[number]

export const scanSortLabels: Record<ScanSortOrder, string> = {
  sheet: 'Sheet order',
  newest: 'Newest first',
  oldest: 'Oldest first',
  fit: 'Highest fit first',
  company: 'Company A–Z',
  role: 'Role A–Z',
}

/** How a tab's job list is narrowed and ordered. Empty filters match every job. */
export type ScanJobView = {
  search: string
  company: string
  location: string
  sort: ScanSortOrder
}

export const defaultScanJobView: ScanJobView = { search: '', company: '', location: '', sort: 'sheet' }

const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true })

function dateValue(value: string | null) {
  if (!value) return null
  const time = Date.parse(value)
  return Number.isNaN(time) ? null : time
}

/** Whether any job in the list has a fit score, so the fit sort and badges are worth offering. */
export function hasFitScores(jobs: ScanJob[]) {
  return jobs.some((job) => job.fitScore !== null)
}

/** Distinct non-empty values for a filter menu, alphabetized. */
export function scanFilterOptions(jobs: ScanJob[], field: 'company' | 'location') {
  return [...new Set(jobs.flatMap((job) => job[field] ? [job[field]] : []))].sort(collator.compare)
}

/**
 * Applies the search text (role, company or location, case-insensitive), the
 * exact company and location filters, and the sort order. Undated or unscored
 * jobs sort last by date or fit, and ties keep sheet order.
 */
export function viewScanJobs(jobs: ScanJob[], view: ScanJobView) {
  const terms = view.search.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const matches = jobs.filter((job) => {
    if (view.company && job.company !== view.company) return false
    if (view.location && job.location !== view.location) return false
    const haystack = [job.role, job.company, job.location ?? ''].join(' ').toLowerCase()
    return terms.every((term) => haystack.includes(term))
  })

  if (view.sort === 'sheet') return matches
  if (view.sort === 'company') return [...matches].sort((a, b) => collator.compare(a.company, b.company))
  if (view.sort === 'role') return [...matches].sort((a, b) => collator.compare(a.role, b.role))
  if (view.sort === 'fit') {
    return [...matches].sort((a, b) => {
      if (a.fitScore === null || b.fitScore === null) return Number(a.fitScore === null) - Number(b.fitScore === null)
      return b.fitScore - a.fitScore
    })
  }

  const direction = view.sort === 'newest' ? -1 : 1
  return [...matches].sort((a, b) => {
    const left = dateValue(a.dateFound)
    const right = dateValue(b.dateFound)
    if (left === null || right === null) return Number(left === null) - Number(right === null)
    return direction * (left - right)
  })
}
