import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError } from 'axios'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AppProvider } from '../components/ui/AppProvider'
import { searchLinkedInJobs, type LinkedInJob } from '../services/linkedin-jobs.service'
import { LinkedInJobsPage } from './LinkedInJobsPage'

vi.mock('../hooks/useSession', () => ({
  useSession: () => ({ data: { user: { id: 'owner' } } }),
}))
vi.mock('../services/linkedin-jobs.service', () => ({ searchLinkedInJobs: vi.fn() }))

const job: LinkedInJob = {
  id: '1', title: 'Platform Engineer', company: 'Example', location: 'Halifax',
  postedOn: '2026-12-01', postedAgo: '1 day ago', url: 'https://www.linkedin.com/jobs/view/1',
}

function renderPage(path = '/linkedin-jobs') {
  return render(
    <AppProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={[path]}><LinkedInJobsPage /></MemoryRouter>
      </QueryClientProvider>
    </AppProvider>,
  )
}

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})

describe('LinkedInJobsPage', () => {
  it('searches by keywords and location and lists the postings', async () => {
    const user = userEvent.setup()
    vi.mocked(searchLinkedInJobs).mockResolvedValue({ jobs: [job], page: 1, hasNextPage: false })
    renderPage()
    expect(searchLinkedInJobs).not.toHaveBeenCalled()

    await user.type(screen.getByLabelText(/Keywords/), ' platform engineer ')
    await user.type(screen.getByLabelText('Location'), 'Canada')
    await user.click(screen.getByRole('button', { name: 'Search jobs' }))

    expect(await screen.findByRole('heading', { name: 'Platform Engineer' })).toBeVisible()
    expect(screen.getByText('Example · Halifax · 1 day ago')).toBeVisible()
    expect(screen.getByRole('link', { name: 'Open Platform Engineer at Example on LinkedIn' })).toHaveAttribute('href', job.url)
    expect(searchLinkedInJobs).toHaveBeenCalledExactlyOnceWith({ keywords: 'platform engineer', location: 'Canada' }, 1, expect.any(AbortSignal))
  })

  it('asks for keywords instead of searching without them', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(screen.getByRole('button', { name: 'Search jobs' }))
    expect(await screen.findByText('Enter keywords to search')).toBeVisible()
    expect(searchLinkedInJobs).not.toHaveBeenCalled()
  })

  it('moves between pages and reuses pages already loaded', async () => {
    const user = userEvent.setup()
    vi.mocked(searchLinkedInJobs).mockImplementation(async (_search, page) => ({
      jobs: [{ ...job, id: String(page), title: `Role ${page}` }], page, hasNextPage: page === 1,
    }))
    renderPage('/linkedin-jobs?q=engineer')

    expect(await screen.findByRole('heading', { name: 'Role 1' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Next page' }))
    expect(await screen.findByRole('heading', { name: 'Role 2' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Previous page' }))
    expect(await screen.findByRole('heading', { name: 'Role 1' })).toBeVisible()
    expect(searchLinkedInJobs).toHaveBeenCalledTimes(2)
  })

  it('filters by date posted and sorts loaded postings without another search', async () => {
    const user = userEvent.setup()
    vi.mocked(searchLinkedInJobs).mockResolvedValue({
      jobs: [{ ...job, id: '1', title: 'Older role', postedOn: '2026-12-01' }, { ...job, id: '2', title: 'Newer role', postedOn: '2026-12-10' }],
      page: 1,
      hasNextPage: true,
    })
    renderPage('/linkedin-jobs?q=engineer&page=2')
    const titles = () => screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)
    await screen.findByRole('heading', { name: 'Older role' })
    expect(titles()).toEqual(['Older role', 'Newer role'])

    await user.click(screen.getByRole('combobox', { name: 'Sort by' }))
    await user.click(await screen.findByRole('option', { name: 'Newest first' }))
    await waitFor(() => expect(titles()).toEqual(['Newer role', 'Older role']))
    expect(screen.getByText('Page 2')).toBeVisible()
    expect(searchLinkedInJobs).toHaveBeenCalledTimes(1)

    await user.click(screen.getByRole('combobox', { name: 'Date posted' }))
    await user.click(await screen.findByRole('option', { name: 'Past week' }))
    expect(await screen.findByText('Page 1')).toBeVisible()
    expect(searchLinkedInJobs).toHaveBeenLastCalledWith({ keywords: 'engineer', location: '', postedWithin: 'week' }, 1, expect.any(AbortSignal))
    expect(titles()).toEqual(['Newer role', 'Older role'])
  })

  it('lets users retry a failed search and explains empty results', async () => {
    const user = userEvent.setup()
    vi.mocked(searchLinkedInJobs).mockRejectedValueOnce(new Error('upstream')).mockResolvedValueOnce({ jobs: [], page: 1, hasNextPage: false })
    renderPage('/linkedin-jobs?q=engineer')

    expect(screen.getByLabelText('Searching LinkedIn jobs')).toBeInTheDocument()
    expect(await screen.findByText('Unable to search LinkedIn jobs')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('No LinkedIn jobs were found for this search.')).toBeVisible()
  })

  it('explains when the account cannot search', async () => {
    const error = new AxiosError()
    error.response = { ...error.response!, status: 404 }
    vi.mocked(searchLinkedInJobs).mockRejectedValueOnce(error)
    renderPage('/linkedin-jobs?q=engineer')

    expect(await screen.findByText('LinkedIn job search is not available for this account')).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
  })
})
