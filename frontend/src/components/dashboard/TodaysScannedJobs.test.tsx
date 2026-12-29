import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, AxiosHeaders } from 'axios'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getJobScanViews, getScanTabs, markJobScanUnviewed, markJobScanViewed, type ScanJob } from '../../services/job-scan.service'
import { localDay } from '../../utils/scanJobs'
import { AppProvider } from '../ui/AppProvider'
import { TodaysScannedJobs } from './TodaysScannedJobs'

vi.mock('../../hooks/useSession', () => ({
  useSession: () => ({ data: { user: { id: 'owner' } } }),
}))
vi.mock('../../services/job-scan.service', () => ({
  getScanTabs: vi.fn(),
  getJobScanViews: vi.fn(),
  markJobScanViewed: vi.fn(),
  markJobScanUnviewed: vi.fn(),
}))

const today = localDay(new Date())
const yesterday = localDay(new Date(Date.now() - 86_400_000))

function job(row: number, role: string, overrides: Partial<ScanJob> = {}): ScanJob {
  return { row, role, company: 'Example', location: 'Remote', dateFound: today, postedOn: null, postedOnApproximate: false, sourceUrl: null, fitScore: null, ...overrides }
}

function renderPanel() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <AppProvider>
      <MemoryRouter>
        <QueryClientProvider client={queryClient}><TodaysScannedJobs /></QueryClientProvider>
      </MemoryRouter>
    </AppProvider>,
  )
}

function httpError(status: number) {
  const headers = new AxiosHeaders()
  return new AxiosError('failed', String(status), { headers }, undefined, { status, statusText: '', data: {}, headers, config: { headers } })
}


/** In-memory stand-in for the viewed-jobs API, so refetches return saved changes. */
const savedViews = new Map<string, string>()
function resetViewStore() {
  savedViews.clear()
  vi.mocked(getJobScanViews).mockImplementation(async () => [...savedViews].map(([url, viewedAt]) => ({ url, viewedAt })))
  vi.mocked(markJobScanViewed).mockImplementation(async (url) => {
    const viewedAt = new Date().toISOString()
    savedViews.set(url, viewedAt)
    return { url, viewedAt }
  })
  vi.mocked(markJobScanUnviewed).mockImplementation(async (url) => { savedViews.delete(url) })
}

beforeEach(() => {
  vi.mocked(getScanTabs).mockReset()
  resetViewStore()
})
afterEach(cleanup)

describe('TodaysScannedJobs', () => {
  it('shows when a job was posted only where the spreadsheet states it', async () => {
    vi.mocked(getScanTabs).mockResolvedValue([{ id: 1, title: 'Ontario', jobs: [
      job(2, 'Dated Role', { postedOn: '2026-12-21' }),
      job(3, 'Undated Role'),
      job(4, 'Estimated Role', { postedOn: '2026-12-19', postedOnApproximate: true }),
    ] }])

    renderPanel()
    const dated = (await screen.findByRole('heading', { name: 'Dated Role' })).closest('li')!
    expect(within(dated).getByText(/Posted 2026-12-21/)).toBeInTheDocument()
    const estimated = screen.getByRole('heading', { name: 'Estimated Role' }).closest('li')!
    expect(within(estimated).getByText('Posted about 2026-12-19')).toBeVisible()
    const undated = screen.getByRole('heading', { name: 'Undated Role' }).closest('li')!
    expect(within(undated).queryByText(/Posted/)).not.toBeInTheDocument()
  })

  it("lists only today's jobs from every tab, latest first, with posting links", async () => {
    vi.mocked(getScanTabs).mockResolvedValue([
      { id: 1, title: 'Ontario', jobs: [
        job(2, 'Platform Engineer', { company: 'Acme', location: 'Toronto, ON', fitScore: 3.5, sourceUrl: 'https://example.invalid/a' }),
        job(3, 'Yesterday Role', { dateFound: yesterday }),
        job(4, 'Newest Engineer'),
      ] },
      { id: 2, title: 'India', jobs: [job(2, 'Founding Engineer', { fitScore: 4.8 })] },
    ])
    renderPanel()

    const list = await screen.findByRole('list', { name: 'Jobs found today' })
    expect(within(list).getAllByRole('heading').map((heading) => heading.textContent)).toEqual(['Newest Engineer', 'Platform Engineer', 'Founding Engineer'])
    expect(screen.queryByText('Yesterday Role')).not.toBeInTheDocument()
    expect(screen.getByLabelText('3 jobs found today')).toHaveTextContent('3')
    expect(screen.getByLabelText('Fit score 4.8 out of 5')).toBeVisible()
    expect(screen.getByRole('link', { name: 'Open posting for Platform Engineer at Acme' })).toHaveAttribute('href', 'https://example.invalid/a')
    expect(screen.getByRole('link', { name: 'Open Job Scan' })).toHaveAttribute('href', '/job-scan')
  })

  it('shows a tab for each spreadsheet tab with only its jobs found today', async () => {
    const user = userEvent.setup()
    vi.mocked(getScanTabs).mockResolvedValue([
      { id: 1, title: 'Ontario', jobs: [job(2, 'Platform Engineer')] },
      { id: 2, title: 'India', jobs: [job(2, 'Founding Engineer'), job(3, 'Backend Engineer')] },
      { id: 3, title: 'Remote', jobs: [job(2, 'Old Remote Role', { dateFound: yesterday })] },
    ])
    renderPanel()

    const tabs = await screen.findByRole('tablist', { name: 'Jobs found today by spreadsheet tab' })
    expect(within(tabs).getAllByRole('tab').map((tab) => tab.getAttribute('aria-label'))).toEqual([
      'All, 3 jobs today', 'Ontario, 1 job today', 'India, 2 jobs today', 'Remote, 0 jobs today',
    ])
    expect(within(tabs).getByRole('tab', { name: 'All, 3 jobs today' })).toHaveAttribute('aria-selected', 'true')

    await user.click(within(tabs).getByRole('tab', { name: 'India, 2 jobs today' }))
    const list = screen.getByRole('list', { name: 'Jobs found today' })
    expect(within(list).getAllByRole('heading').map((heading) => heading.textContent)).toEqual(['Backend Engineer', 'Founding Engineer'])
    expect(screen.getByRole('link', { name: 'Open Job Scan' })).toHaveAttribute('href', '/job-scan?tab=2')

    await user.click(within(tabs).getByRole('tab', { name: 'Remote, 0 jobs today' }))
    expect(screen.getByText('No new jobs in Remote today')).toBeVisible()
    expect(screen.queryByText('Old Remote Role')).not.toBeInTheDocument()
  })

  it('shows a preview of long lists and expands to every job', async () => {
    const user = userEvent.setup()
    vi.mocked(getScanTabs).mockResolvedValue([
      { id: 1, title: 'Ontario', jobs: Array.from({ length: 8 }, (_, index) => job(index + 2, `Engineer ${index + 1}`)) },
    ])
    renderPanel()

    const list = await screen.findByRole('list', { name: 'Jobs found today' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(6)
    await user.click(screen.getByRole('button', { name: 'Show all 8 jobs' }))
    expect(within(list).getAllByRole('listitem')).toHaveLength(8)
    expect(screen.getByRole('button', { name: 'Show fewer' })).toHaveAttribute('aria-expanded', 'true')
  })

  it('explains when nothing has been found today', async () => {
    vi.mocked(getScanTabs).mockResolvedValue([{ id: 1, title: 'Ontario', jobs: [job(2, 'Old Role', { dateFound: yesterday })] }])
    renderPanel()

    expect(await screen.findByText('No new jobs found today yet')).toBeVisible()
    expect(screen.getByLabelText('0 jobs found today')).toBeVisible()
  })

  it('shows a load error with retry', async () => {
    const user = userEvent.setup()
    vi.mocked(getScanTabs).mockRejectedValueOnce(httpError(502)).mockResolvedValue([{ id: 1, title: 'Ontario', jobs: [job(2, 'Platform Engineer')] }])
    renderPanel()

    expect(await screen.findByText("Unable to load today's jobs")).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('heading', { name: 'Platform Engineer' })).toBeVisible()
  })

  it('stays hidden for accounts without Job Scan', async () => {
    vi.mocked(getScanTabs).mockRejectedValueOnce(httpError(404))
    renderPanel()

    expect(screen.getByRole('heading', { name: 'Jobs found today' })).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Jobs found today' })).not.toBeInTheDocument())
  })

  it('marks a job viewed when its posting is opened and lets users undo it', async () => {
    const user = userEvent.setup()
    vi.mocked(getScanTabs).mockResolvedValue([{ id: 1, title: 'Ontario', jobs: [
      job(2, 'Platform Engineer', { company: 'Acme', sourceUrl: 'https://example.invalid/a' }),
      job(3, 'Data Analyst', { company: 'Beta', sourceUrl: 'https://example.invalid/b' }),
      job(4, 'No Link Role', { company: 'Gamma' }),
    ] }])
    renderPanel()

    const list = await screen.findByRole('list', { name: 'Jobs found today' })
    const platform = within(list).getAllByRole('listitem').find((item) => item.textContent?.includes('Platform Engineer'))!
    expect(within(platform).getByText('Not viewed yet')).toBeInTheDocument()
    expect(screen.getByText('0 of 2 viewed')).toBeVisible()
    expect(screen.queryByRole('button', { name: /No Link Role/ })).not.toBeInTheDocument()

    const posting = screen.getByRole('link', { name: 'Open posting for Platform Engineer at Acme' })
    posting.addEventListener('click', (event) => event.preventDefault())
    await user.click(posting)
    expect(markJobScanViewed).toHaveBeenCalledWith('https://example.invalid/a')
    expect(await within(platform).findByText('Viewed just now')).toBeVisible()
    expect(within(platform).queryByText('Not viewed yet')).not.toBeInTheDocument()
    expect(within(platform).getByRole('link', { name: 'Open posting for Platform Engineer at Acme' })).toHaveTextContent('Open again')
    expect(screen.getByText('1 of 2 viewed')).toBeVisible()

    await user.click(within(platform).getByRole('button', { name: 'Mark Platform Engineer at Acme as not viewed' }))
    expect(markJobScanUnviewed).toHaveBeenCalledWith('https://example.invalid/a')
    expect(await within(platform).findByText('Not viewed yet')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Mark Data Analyst at Beta as viewed' }))
    expect(markJobScanViewed).toHaveBeenCalledWith('https://example.invalid/b')
    expect(await screen.findByText('1 of 2 viewed')).toBeVisible()
  })

  it('shows saved viewed jobs and can hide them until everything is viewed', async () => {
    const user = userEvent.setup()
    savedViews.set('https://example.invalid/a', new Date(Date.now() - 2 * 3_600_000).toISOString())
    vi.mocked(getScanTabs).mockResolvedValue([{ id: 1, title: 'Ontario', jobs: [
      job(2, 'Platform Engineer', { sourceUrl: 'https://example.invalid/a' }),
      job(3, 'Data Analyst', { sourceUrl: 'https://example.invalid/b' }),
    ] }])
    renderPanel()

    expect(await screen.findByText(/^Viewed 2 hr/)).toBeVisible()
    expect(screen.getByText('1 of 2 viewed')).toBeVisible()
    await user.click(screen.getByRole('checkbox', { name: 'Hide viewed' }))
    const list = screen.getByRole('list', { name: 'Jobs found today' })
    expect(within(list).getAllByRole('heading').map((heading) => heading.textContent)).toEqual(['Data Analyst'])

    const posting = screen.getByRole('link', { name: 'Open posting for Data Analyst at Example' })
    posting.addEventListener('click', (event) => event.preventDefault())
    await user.click(posting)
    expect(await screen.findByText("You've viewed every job here")).toBeVisible()
    expect(screen.getByText('All 2 viewed')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Show viewed jobs' }))
    expect(within(screen.getByRole('list', { name: 'Jobs found today' })).getAllByRole('heading')).toHaveLength(2)
    expect(screen.getByRole('checkbox', { name: 'Hide viewed' })).not.toBeChecked()
  })

  it('restores the previous state and explains when a viewed change cannot be saved', async () => {
    const user = userEvent.setup()
    vi.mocked(markJobScanViewed).mockRejectedValue(httpError(500))
    vi.mocked(getScanTabs).mockResolvedValue([{ id: 1, title: 'Ontario', jobs: [job(2, 'Platform Engineer', { sourceUrl: 'https://example.invalid/a' })] }])
    renderPanel()

    await user.click(await screen.findByRole('button', { name: 'Mark Platform Engineer at Example as viewed' }))
    expect(await screen.findByText('Could not mark the job as viewed')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Mark Platform Engineer at Example as viewed' })).toBeVisible()
    expect(screen.getByText('0 of 1 viewed')).toBeVisible()
  })
})
