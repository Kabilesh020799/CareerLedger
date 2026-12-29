import { describe, expect, it } from 'vitest'
import type { ScanJob } from '../services/job-scan.service'
import { defaultScanJobView, hasFitScores, localDay, scanFilterOptions, scanJobDay, scanJobsFoundOn, viewScanJobs } from './scanJobs'

const jobs: ScanJob[] = [
  { row: 2, role: 'Frontend Engineer', company: 'Shopify', location: 'Toronto, ON', dateFound: '2026-12-01', postedOn: null, postedOnApproximate: false, sourceUrl: null, fitScore: 3.5 },
  { row: 3, role: 'Backend Developer', company: 'airbnb', location: 'Remote', dateFound: null, postedOn: null, postedOnApproximate: false, sourceUrl: null, fitScore: null },
  { row: 4, role: 'Staff Engineer', company: 'Intuit', location: 'Toronto, ON', dateFound: '2026-12-05', postedOn: null, postedOnApproximate: false, sourceUrl: null, fitScore: 4.8 },
  { row: 5, role: 'Data Engineer', company: 'Shopify', location: null, dateFound: '2026-11-20', postedOn: null, postedOnApproximate: false, sourceUrl: null, fitScore: 2 },
]
const rows = (result: ScanJob[]) => result.map((job) => job.row)

describe('viewScanJobs', () => {
  it('keeps sheet order when nothing is selected', () => {
    expect(rows(viewScanJobs(jobs, defaultScanJobView))).toEqual([2, 3, 4, 5])
  })

  it('searches role, company and location with every word, ignoring case', () => {
    expect(rows(viewScanJobs(jobs, { ...defaultScanJobView, search: 'engineer toronto' }))).toEqual([2, 4])
    expect(rows(viewScanJobs(jobs, { ...defaultScanJobView, search: 'AIRBNB' }))).toEqual([3])
    expect(rows(viewScanJobs(jobs, { ...defaultScanJobView, search: '  remote  ' }))).toEqual([3])
  })

  it('combines exact company and location filters with search', () => {
    expect(rows(viewScanJobs(jobs, { ...defaultScanJobView, company: 'Shopify' }))).toEqual([2, 5])
    expect(rows(viewScanJobs(jobs, { ...defaultScanJobView, company: 'Shopify', location: 'Toronto, ON' }))).toEqual([2])
    expect(rows(viewScanJobs(jobs, { ...defaultScanJobView, location: 'Toronto, ON', search: 'staff' }))).toEqual([4])
  })

  it('sorts by date with undated jobs last, and alphabetically by company or role', () => {
    expect(rows(viewScanJobs(jobs, { ...defaultScanJobView, sort: 'newest' }))).toEqual([4, 2, 5, 3])
    expect(rows(viewScanJobs(jobs, { ...defaultScanJobView, sort: 'oldest' }))).toEqual([5, 2, 4, 3])
    expect(rows(viewScanJobs(jobs, { ...defaultScanJobView, sort: 'company' }))).toEqual([3, 4, 2, 5])
    expect(rows(viewScanJobs(jobs, { ...defaultScanJobView, sort: 'role' }))).toEqual([3, 5, 2, 4])
  })

  it('sorts by highest fit score with unscored jobs last', () => {
    expect(rows(viewScanJobs(jobs, { ...defaultScanJobView, sort: 'fit' }))).toEqual([4, 2, 5, 3])
    expect(hasFitScores(jobs)).toBe(true)
    expect(hasFitScores(jobs.map((job) => ({ ...job, fitScore: null })))).toBe(false)
  })
})

describe('viewScanJobs viewed filter', () => {
  const viewed = (job: ScanJob) => job.row === 2 || job.row === 4

  it('keeps every job by default and narrows to viewed or not viewed jobs', () => {
    expect(rows(viewScanJobs(jobs, defaultScanJobView, viewed))).toEqual([2, 3, 4, 5])
    expect(rows(viewScanJobs(jobs, { ...defaultScanJobView, viewed: 'viewed' }, viewed))).toEqual([2, 4])
    expect(rows(viewScanJobs(jobs, { ...defaultScanJobView, viewed: 'unviewed' }, viewed))).toEqual([3, 5])
  })

  it('combines with the other filters and sort order', () => {
    expect(rows(viewScanJobs(jobs, { ...defaultScanJobView, viewed: 'viewed', sort: 'fit', location: 'Toronto, ON' }, viewed))).toEqual([4, 2])
  })

  it('treats every job as not viewed without viewed data', () => {
    expect(rows(viewScanJobs(jobs, { ...defaultScanJobView, viewed: 'viewed' }))).toEqual([])
  })
})

describe('scanFilterOptions', () => {
  it('lists distinct non-empty values alphabetically', () => {
    expect(scanFilterOptions(jobs, 'company')).toEqual(['airbnb', 'Intuit', 'Shopify'])
    expect(scanFilterOptions(jobs, 'location')).toEqual(['Remote', 'Toronto, ON'])
  })
})

describe('scanJobDay', () => {
  it('reads ISO dates as the local calendar day, not UTC midnight', () => {
    expect(scanJobDay('2026-12-20')).toBe('2026-12-20')
    expect(scanJobDay('2026-12-20 09:15')).toBe('2026-12-20')
    expect(scanJobDay(' 2026-1-5 ')).toBe('2026-01-05')
  })

  it('reads other common spreadsheet formats and rejects blanks or text', () => {
    expect(scanJobDay('12/20/2026')).toBe('2026-12-20')
    expect(scanJobDay('Dec 20, 2026')).toBe('2026-12-20')
    expect(scanJobDay(null)).toBeNull()
    expect(scanJobDay('')).toBeNull()
    expect(scanJobDay('soon')).toBeNull()
  })

  it('formats a moment as its local day', () => {
    expect(localDay(new Date(2026, 0, 9, 23, 59))).toBe('2026-01-09')
  })
})

describe('scanJobsFoundOn', () => {
  const today = new Date(2026, 11, 20, 8, 30)
  const tabs = [
    { id: 1, title: 'Ontario', jobs: [
      { row: 2, role: 'Old Role', company: 'A', location: null, dateFound: '2026-12-19', postedOn: null, postedOnApproximate: false, sourceUrl: null, fitScore: 5 },
      { row: 3, role: 'Unscored Today', company: 'B', location: null, dateFound: '2026-12-20', postedOn: null, postedOnApproximate: false, sourceUrl: null, fitScore: null },
      { row: 4, role: 'Good Fit Today', company: 'C', location: null, dateFound: '12/20/2026', postedOn: null, postedOnApproximate: false, sourceUrl: null, fitScore: 3 },
    ] },
    { id: 2, title: 'India', jobs: [
      { row: 2, role: 'Best Fit Today', company: 'D', location: null, dateFound: '2026-12-20', postedOn: null, postedOnApproximate: false, sourceUrl: null, fitScore: 4.5 },
      { row: 3, role: 'Undated', company: 'E', location: null, dateFound: null, postedOn: null, postedOnApproximate: false, sourceUrl: null, fitScore: 4.9 },
      { row: 4, role: 'Second Unscored', company: 'F', location: null, dateFound: 'Dec 20, 2026', postedOn: null, postedOnApproximate: false, sourceUrl: null, fitScore: null },
    ] },
  ]

  it('keeps only jobs found on that day across every tab, most recently added first', () => {
    const found = scanJobsFoundOn(tabs, today)
    expect(found.map((job) => job.role)).toEqual(['Good Fit Today', 'Second Unscored', 'Unscored Today', 'Best Fit Today'])
    expect(found[0]).toMatchObject({ tabId: 1, tabTitle: 'Ontario' })
  })

  it('puts later times of day first when the sheet records them', () => {
    const timed = [{ id: 1, title: 'Ontario', jobs: [
      { row: 2, role: 'Afternoon', company: 'A', location: null, dateFound: '2026-12-20 15:45', postedOn: null, postedOnApproximate: false, sourceUrl: null, fitScore: null },
      { row: 3, role: 'Morning', company: 'B', location: null, dateFound: '2026-12-20T09:10', postedOn: null, postedOnApproximate: false, sourceUrl: null, fitScore: null },
      { row: 4, role: 'No Time', company: 'C', location: null, dateFound: '2026-12-20', postedOn: null, postedOnApproximate: false, sourceUrl: null, fitScore: null },
    ] }]
    expect(scanJobsFoundOn(timed, today).map((job) => job.role)).toEqual(['Afternoon', 'Morning', 'No Time'])
  })

  it('returns nothing when no job was found that day', () => {
    expect(scanJobsFoundOn(tabs, new Date(2026, 11, 21))).toEqual([])
    expect(scanJobsFoundOn([], today)).toEqual([])
  })
})
