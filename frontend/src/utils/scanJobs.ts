import type { ScanJob, ScanTab } from '../services/job-scan.service'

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

export const scanViewedFilters = ['all', 'unviewed', 'viewed'] as const
export type ScanViewedFilter = (typeof scanViewedFilters)[number]

export const scanViewedFilterLabels: Record<ScanViewedFilter, string> = {
  all: 'All jobs',
  unviewed: 'Not viewed',
  viewed: 'Viewed',
}

/** How a tab's job list is narrowed and ordered. Empty filters match every job. */
export type ScanJobView = {
  search: string
  company: string
  location: string
  viewed: ScanViewedFilter
  sort: ScanSortOrder
}

export const defaultScanJobView: ScanJobView = { search: '', company: '', location: '', viewed: 'all', sort: 'sheet' }

/** Whether a job's posting has been opened; jobs without a link never have. */
export type IsScanJobViewed = (job: ScanJob) => boolean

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
 * exact company and location filters, the viewed filter, and the sort order.
 * Undated or unscored jobs sort last by date or fit, and ties keep sheet order.
 */
export function viewScanJobs(jobs: ScanJob[], view: ScanJobView, isViewed: IsScanJobViewed = () => false) {
  const terms = view.search.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const matches = jobs.filter((job) => {
    if (view.company && job.company !== view.company) return false
    if (view.location && job.location !== view.location) return false
    if (view.viewed !== 'all' && isViewed(job) !== (view.viewed === 'viewed')) return false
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

/** A scanned job together with the spreadsheet tab it came from. */
export type TabScanJob = ScanJob & { tabId: number; tabTitle: string }

const isoDatePrefix = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:$|[T\s])/

/**
 * Reads a spreadsheet date as a local calendar day (`YYYY-MM-DD`). ISO dates
 * such as `2026-12-20` are taken as that day in the viewer's time zone rather
 * than UTC midnight, so they never shift to the previous evening. Other
 * formats ("12/20/2026", "Dec 20, 2026") use the browser's date parser.
 */
export function scanJobDay(value: string | null) {
  if (!value) return null
  const iso = isoDatePrefix.exec(value.trim())
  const date = iso ? new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])) : new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return localDay(date)
}

/** The viewer's local calendar day for a moment, as `YYYY-MM-DD`. */
export function localDay(date: Date) {
  const pad = (part: number) => String(part).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/**
 * When a spreadsheet date was recorded, as epoch milliseconds in the viewer's
 * time zone. Date-only values count as local midnight, so a job with a time
 * of day sorts ahead of one from the same day without it.
 */
function scanJobFoundAt(value: string | null) {
  if (!value) return null
  const trimmed = value.trim()
  const iso = isoDatePrefix.exec(trimmed)
  const date = iso && iso[0].length === trimmed.length
    ? new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]))
    : new Date(trimmed)
  const time = date.getTime()
  return Number.isNaN(time) ? null : time
}

/**
 * Jobs from every tab whose date found falls on the same local day as `day`,
 * latest first: by the time of day when the sheet records one, then by the
 * most recently added row (lower in the sheet). Ties keep tab order.
 */
export function scanJobsFoundOn(tabs: ScanTab[], day: Date): TabScanJob[] {
  const target = localDay(day)
  const found = tabs.flatMap((tab) => tab.jobs
    .filter((job) => scanJobDay(job.dateFound) === target)
    .map((job) => ({ ...job, tabId: tab.id, tabTitle: tab.title })))
  return found
    .map((job, index) => ({ job, index, foundAt: scanJobFoundAt(job.dateFound) ?? 0 }))
    .sort((a, b) => b.foundAt - a.foundAt || b.job.row - a.job.row || a.index - b.index)
    .map(({ job }) => job)
}
