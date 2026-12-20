import { describe, expect, it } from 'vitest'
import type { ScanJob } from '../services/job-scan.service'
import { defaultScanJobView, hasFitScores, scanFilterOptions, viewScanJobs } from './scanJobs'

const jobs: ScanJob[] = [
  { row: 2, role: 'Frontend Engineer', company: 'Shopify', location: 'Toronto, ON', dateFound: '2026-12-01', sourceUrl: null, fitScore: 3.5 },
  { row: 3, role: 'Backend Developer', company: 'airbnb', location: 'Remote', dateFound: null, sourceUrl: null, fitScore: null },
  { row: 4, role: 'Staff Engineer', company: 'Intuit', location: 'Toronto, ON', dateFound: '2026-12-05', sourceUrl: null, fitScore: 4.8 },
  { row: 5, role: 'Data Engineer', company: 'Shopify', location: null, dateFound: '2026-11-20', sourceUrl: null, fitScore: 2 },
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

describe('scanFilterOptions', () => {
  it('lists distinct non-empty values alphabetically', () => {
    expect(scanFilterOptions(jobs, 'company')).toEqual(['airbnb', 'Intuit', 'Shopify'])
    expect(scanFilterOptions(jobs, 'location')).toEqual(['Remote', 'Toronto, ON'])
  })
})
