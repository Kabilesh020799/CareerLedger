import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, AxiosHeaders } from 'axios'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getScanTabs, type ScanJob } from '../../services/job-scan.service'
import { localDay } from '../../utils/scanJobs'
import { AppProvider } from '../ui/AppProvider'
import { TodaysScannedJobs } from './TodaysScannedJobs'

vi.mock('../../hooks/useSession', () => ({
  useSession: () => ({ data: { user: { id: 'owner' } } }),
}))
vi.mock('../../services/job-scan.service', () => ({ getScanTabs: vi.fn() }))

const today = localDay(new Date())
const yesterday = localDay(new Date(Date.now() - 86_400_000))

function job(row: number, role: string, overrides: Partial<ScanJob> = {}): ScanJob {
  return { row, role, company: 'Example', location: 'Remote', dateFound: today, sourceUrl: null, fitScore: null, ...overrides }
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

beforeEach(() => vi.mocked(getScanTabs).mockReset())
afterEach(cleanup)

describe('TodaysScannedJobs', () => {
  it("lists only today's jobs from every tab, best fit first, with posting links", async () => {
    vi.mocked(getScanTabs).mockResolvedValue([
      { id: 1, title: 'Ontario', jobs: [
        job(2, 'Platform Engineer', { company: 'Acme', location: 'Toronto, ON', fitScore: 3.5, sourceUrl: 'https://example.invalid/a' }),
        job(3, 'Yesterday Role', { dateFound: yesterday }),
      ] },
      { id: 2, title: 'India', jobs: [job(2, 'Founding Engineer', { fitScore: 4.8 })] },
    ])
    renderPanel()

    const list = await screen.findByRole('list', { name: 'Jobs found today' })
    expect(within(list).getAllByRole('heading').map((heading) => heading.textContent)).toEqual(['Founding Engineer', 'Platform Engineer'])
    expect(screen.queryByText('Yesterday Role')).not.toBeInTheDocument()
    expect(screen.getByLabelText('2 jobs found today')).toHaveTextContent('2')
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
    expect(within(list).getAllByRole('heading').map((heading) => heading.textContent)).toEqual(['Founding Engineer', 'Backend Engineer'])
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
})
