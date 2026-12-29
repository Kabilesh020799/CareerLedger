import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError } from 'axios'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AppProvider } from '../components/ui/AppProvider'
import { getJobScanViews, getScanTabs, markJobScanUnviewed, markJobScanViewed, type ScanJob } from '../services/job-scan.service'
import { JobScanPage } from './JobScanPage'

vi.mock('../hooks/useSession', () => ({
  useSession: () => ({ data: { user: { id: 'owner' } } }),
}))
vi.mock('../services/job-scan.service', () => ({
  getScanTabs: vi.fn(),
  getJobScanViews: vi.fn(async () => []),
  markJobScanViewed: vi.fn(),
  markJobScanUnviewed: vi.fn(),
}))

function job(row: number, role: string, overrides: Partial<ScanJob> = {}): ScanJob {
  return { row, role, company: 'Example', location: 'Remote', dateFound: '2026-12-01', postedOn: null, postedOnApproximate: false, sourceUrl: 'https://example.invalid/post', fitScore: null, ...overrides }
}

function renderPage(path = '/job-scan') {
  const queryClient = new QueryClient()
  return render(
    <AppProvider>
      <MemoryRouter initialEntries={[path]}>
        <QueryClientProvider client={queryClient}><JobScanPage /></QueryClientProvider>
      </MemoryRouter>
    </AppProvider>,
  )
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

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.resetAllMocks()
  vi.mocked(getJobScanViews).mockResolvedValue([])
})

describe('JobScanPage', () => {
  it('opens the tab named in the link, such as one chosen on the dashboard', async () => {
    vi.mocked(getScanTabs).mockResolvedValue([
      { id: 1, title: 'Ontario', jobs: [job(2, 'Platform Engineer')] },
      { id: 7, title: 'India', jobs: [job(2, 'Founding Engineer')] },
    ])
    renderPage('/job-scan?tab=7')

    expect(await screen.findByRole('heading', { name: 'Founding Engineer' })).toBeVisible()
    expect(screen.getByRole('tab', { name: 'India, 1 job' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.queryByRole('heading', { name: 'Platform Engineer' })).not.toBeInTheDocument()
  })

  it('lists posting details and lets users reach later rows', async () => {
    const user = userEvent.setup()
    vi.mocked(getScanTabs).mockResolvedValue([
      { id: 1, title: 'Scan Feed', jobs: Array.from({ length: 26 }, (_, index) => job(index + 2, `Engineer ${index + 1}`)) },
    ])
    renderPage()

    expect(await screen.findByRole('heading', { name: 'Engineer 1' })).toBeVisible()
    expect(screen.getAllByText('Example · Remote · Found 2026-12-01')).toHaveLength(25)
    expect(screen.getByRole('link', { name: 'Open posting for Engineer 1 at Example' })).toHaveAttribute('href', 'https://example.invalid/post')
    expect(screen.queryByRole('heading', { name: 'Engineer 26' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Next page' }))
    expect(screen.getByRole('heading', { name: 'Engineer 26' })).toBeVisible()
    expect(screen.getByRole('status')).toHaveTextContent('26–26 of 26 jobs')
  })

  it('shows each spreadsheet tab separately with its job count', async () => {
    const user = userEvent.setup()
    vi.mocked(getScanTabs).mockResolvedValue([
      { id: 10, title: 'Ontario Software Engineer', jobs: [job(2, 'Software Developer 1', { company: 'Intuit', location: 'Toronto, ON' })] },
      { id: 20, title: 'India Founding Engineer', jobs: [job(2, 'Founding Engineer', { company: 'Acme' }), job(3, 'Founding Backend Engineer', { company: 'Acme' })] },
      { id: 30, title: 'Job Alerts', jobs: [] },
    ])
    renderPage()

    const ontario = await screen.findByRole('tab', { name: 'Ontario Software Engineer, 1 job' })
    expect(ontario).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('list', { name: 'Ontario Software Engineer jobs' })).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Software Developer 1' })).toBeVisible()
    expect(screen.queryByRole('heading', { name: 'Founding Engineer' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'India Founding Engineer, 2 jobs' }))
    expect(screen.getByRole('heading', { name: 'Founding Engineer' })).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Founding Backend Engineer' })).toBeVisible()
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Software Developer 1' })).not.toBeInTheDocument())
    expect(await screen.findByText('1–2 of 2 jobs')).toBeVisible()

    await user.click(screen.getByRole('tab', { name: 'Job Alerts, 0 jobs' }))
    expect(await screen.findByText('No jobs were found in Job Alerts.')).toBeVisible()
  })

  it('keeps the chosen tab when the sheet refreshes and falls back when it disappears', async () => {
    const user = userEvent.setup()
    vi.mocked(getScanTabs)
      .mockResolvedValueOnce([
        { id: 1, title: 'First', jobs: [job(2, 'First role')] },
        { id: 2, title: 'Second', jobs: [job(2, 'Second role')] },
      ])
      .mockResolvedValueOnce([
        { id: 1, title: 'First', jobs: [job(2, 'First role')] },
        { id: 2, title: 'Second', jobs: [job(2, 'Updated second role')] },
      ])
      .mockResolvedValueOnce([{ id: 1, title: 'First', jobs: [job(2, 'First role')] }])
    renderPage()

    await user.click(await screen.findByRole('tab', { name: 'Second, 1 job' }))
    await user.click(screen.getByRole('button', { name: 'Refresh jobs' }))
    expect(await screen.findByRole('heading', { name: 'Updated second role' })).toBeVisible()

    await user.click(screen.getByRole('button', { name: 'Refresh jobs' }))
    expect(await screen.findByRole('heading', { name: 'First role' })).toBeVisible()
    expect(screen.getByRole('tab', { name: 'First, 1 job' })).toHaveAttribute('aria-selected', 'true')
  })

  it('searches, filters and sorts jobs within the open tab', async () => {
    const user = userEvent.setup()
    vi.mocked(getScanTabs).mockResolvedValue([
      { id: 1, title: 'Scan Feed', jobs: [
        job(2, 'Frontend Engineer', { company: 'Shopify', location: 'Toronto, ON', dateFound: '2026-12-01' }),
        job(3, 'Backend Developer', { company: 'Airbnb', location: 'Remote', dateFound: '2026-12-03' }),
        job(4, 'Staff Engineer', { company: 'Intuit', location: 'Toronto, ON', dateFound: '2026-11-28' }),
      ] },
    ])
    renderPage()

    await user.type(await screen.findByRole('textbox', { name: 'Search jobs' }), 'engineer')
    expect(screen.getByRole('heading', { name: 'Frontend Engineer' })).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Staff Engineer' })).toBeVisible()
    expect(screen.queryByRole('heading', { name: 'Backend Developer' })).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('1–2 of 2 matching jobs (3 in tab)')

    await user.selectOptions(screen.getByRole('combobox', { name: 'Filter by company' }), 'Intuit')
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual(['Staff Engineer'])

    await user.selectOptions(screen.getByRole('combobox', { name: 'Filter by location' }), 'Remote')
    expect(screen.getByRole('status')).toHaveTextContent('No jobs in Scan Feed match your search and filters.')
    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(screen.getByRole('textbox', { name: 'Search jobs' })).toHaveValue('')
    expect(screen.getByRole('status')).toHaveTextContent('1–3 of 3 jobs')

    await user.selectOptions(screen.getByRole('combobox', { name: 'Sort jobs' }), 'Newest first')
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent))
      .toEqual(['Backend Developer', 'Frontend Engineer', 'Staff Engineer'])
    await user.selectOptions(screen.getByRole('combobox', { name: 'Sort jobs' }), 'Company A–Z')
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent))
      .toEqual(['Backend Developer', 'Staff Engineer', 'Frontend Engineer'])
  })

  it('shows fit scores where the sheet has them and can sort by best fit', async () => {
    const user = userEvent.setup()
    vi.mocked(getScanTabs).mockResolvedValue([
      { id: 1, title: 'Ontario', jobs: [
        job(2, 'Unscored role'),
        job(3, 'Good fit', { fitScore: 3.4 }),
        job(4, 'Great fit', { fitScore: 4.8 }),
      ] },
      { id: 2, title: 'Scan Feed', jobs: [job(2, 'Feed role')] },
    ])
    renderPage()

    expect(await screen.findByLabelText('Fit score 4.8 out of 5')).toHaveTextContent('Fit 4.8/5')
    expect(screen.getByLabelText('Fit score 3.4 out of 5')).toBeVisible()
    expect(screen.getAllByText(/^Fit \d/)).toHaveLength(2)

    await user.selectOptions(screen.getByRole('combobox', { name: 'Sort jobs' }), 'Highest fit first')
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent))
      .toEqual(['Great fit', 'Good fit', 'Unscored role'])

    await user.click(screen.getByRole('tab', { name: 'Scan Feed, 1 job' }))
    expect(await screen.findByRole('heading', { name: 'Feed role' })).toBeVisible()
    await waitFor(() => expect(screen.queryByText(/^Fit \d/)).not.toBeInTheDocument())
    expect(screen.queryByRole('option', { name: 'Highest fit first' })).not.toBeInTheDocument()
  })

  it('lets users retry a failed read and explains an empty feed', async () => {
    const user = userEvent.setup()
    vi.mocked(getScanTabs).mockRejectedValueOnce(new Error('upstream')).mockResolvedValueOnce([])
    renderPage()

    expect(screen.getByLabelText('Loading scanned jobs')).toBeInTheDocument()
    expect(await screen.findByText('Unable to load jobs from Google Sheets')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Refresh jobs' }))
    expect(await screen.findByRole('status')).toHaveTextContent('No job tabs were found in the spreadsheet.')
  })

  it('explains when the account has no connected feed', async () => {
    const error = new AxiosError()
    error.response = { ...error.response!, status: 404 }
    vi.mocked(getScanTabs).mockRejectedValueOnce(error)
    renderPage()

    expect(await screen.findByText('Job Scan is not connected for this account')).toBeVisible()
  })

  it('shows new sheet rows automatically while the page is open', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    vi.mocked(getScanTabs).mockResolvedValueOnce([{ id: 1, title: 'Scan Feed', jobs: [] }]).mockResolvedValueOnce([
      { id: 1, title: 'Scan Feed', jobs: [job(2, 'Newly scanned role', { location: null, dateFound: null, sourceUrl: null })] },
    ])
    renderPage()

    expect(await screen.findByRole('status')).toHaveTextContent('No jobs were found in Scan Feed.')
    await act(async () => { await vi.advanceTimersByTimeAsync(60_000) })
    expect(await screen.findByRole('heading', { name: 'Newly scanned role' })).toBeVisible()
  })

  it('marks opened postings as viewed and filters by viewed status', async () => {
    const user = userEvent.setup()
    resetViewStore()
    savedViews.set('https://example.invalid/b', new Date().toISOString())
    vi.mocked(getScanTabs).mockResolvedValue([{ id: 1, title: 'Scan Feed', jobs: [
      job(2, 'Frontend Engineer', { sourceUrl: 'https://example.invalid/a' }),
      job(3, 'Backend Developer', { sourceUrl: 'https://example.invalid/b' }),
      job(4, 'Staff Engineer', { sourceUrl: 'https://example.invalid/c' }),
    ] }])
    renderPage()

    expect(await screen.findByText('Viewed just now')).toBeVisible()
    expect(screen.getByRole('status')).toHaveTextContent('1–3 of 3 jobs · 1 viewed')
    const headings = () => screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)

    await user.selectOptions(screen.getByRole('combobox', { name: 'Filter by viewed status' }), 'Not viewed')
    expect(headings()).toEqual(['Frontend Engineer', 'Staff Engineer'])
    const posting = screen.getByRole('link', { name: 'Open posting for Frontend Engineer at Example' })
    posting.addEventListener('click', (event) => event.preventDefault())
    await user.click(posting)
    expect(markJobScanViewed).toHaveBeenCalledWith('https://example.invalid/a')
    await waitFor(() => expect(headings()).toEqual(['Staff Engineer']))

    await user.selectOptions(screen.getByRole('combobox', { name: 'Filter by viewed status' }), 'Viewed')
    expect(headings()).toEqual(['Frontend Engineer', 'Backend Developer'])
    expect(screen.getByRole('status')).toHaveTextContent('1–2 of 2 matching jobs (3 in tab) · 2 viewed')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Filter by company' }), 'Example')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Filter by location' }), 'Remote')
    await user.type(screen.getByRole('textbox', { name: 'Search jobs' }), 'staff')
    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(screen.getByRole('combobox', { name: 'Filter by viewed status' })).toHaveValue('all')
    expect(headings()).toHaveLength(3)
  })
})
