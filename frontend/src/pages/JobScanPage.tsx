import { Alert, Badge, Button, Flex, Input, NativeSelect, Stack, Tabs, Text } from '@chakra-ui/react'
import { useCallback, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ScanJobRow } from '../components/job-scan/ScanJobRow'
import { PageHeader } from '../components/ui/PageHeader'
import { LoadingSkeleton, Surface } from '../components/ui/LoadingSkeleton'
import { useScanJobViewState, type ScanJobViewState } from '../hooks/useScanJobViews'
import { isScanDisconnected, useScanTabs } from '../hooks/useScanTabs'
import type { ScanJob, ScanTab } from '../services/job-scan.service'
import { defaultScanJobView, hasFitScores, scanFilterOptions, scanSortLabels, scanSortOrders, scanViewedFilterLabels, scanViewedFilters, viewScanJobs, type ScanJobView, type ScanSortOrder, type ScanViewedFilter } from '../utils/scanJobs'

const jobsPerPage = 25

export function JobScanPage() {
  const scan = useScanTabs()
  const views = useScanJobViewState()
  const [searchParams] = useSearchParams()
  const [selectedTab, setSelectedTab] = useState(() => searchParams.get('tab') ?? undefined)
  const tabs = scan.data ?? []
  const activeTab = tabs.find((tab) => String(tab.id) === selectedTab) ?? tabs[0]
  const disconnected = isScanDisconnected(scan.error)

  return (
    <Stack gap="5">
      <PageHeader title="Job Scan" description="Browse postings from the connected Google Sheets tabs.">
        <Button variant="outline" onClick={() => void scan.refetch()} loading={scan.isFetching}>Refresh jobs</Button>
      </PageHeader>
      {scan.isPending && <LoadingSkeleton label="Loading scanned jobs" variant="table" />}
      {scan.isError && (
        <Alert.Root status={disconnected ? 'info' : 'error'}>
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>{disconnected ? 'Job Scan is not connected for this account' : 'Unable to load jobs from Google Sheets'}</Alert.Title>
            {!disconnected && <Alert.Description>Use Refresh jobs to try again.</Alert.Description>}
          </Alert.Content>
        </Alert.Root>
      )}
      {!scan.isPending && !scan.isError && tabs.length === 0 && <Text role="status">No job tabs were found in the spreadsheet.</Text>}
      {!scan.isError && activeTab && (
        <Tabs.Root value={String(activeTab.id)} onValueChange={({ value }) => setSelectedTab(value)} variant="line" lazyMount unmountOnExit>
          <Tabs.List overflowX="auto" aria-label="Spreadsheet tabs">
            {tabs.map((tab) => (
              <Tabs.Trigger key={tab.id} value={String(tab.id)} flexShrink="0" aria-label={`${tab.title}, ${tab.jobs.length} ${tab.jobs.length === 1 ? 'job' : 'jobs'}`}>
                {tab.title}
                <Badge variant="subtle">{tab.jobs.length}</Badge>
              </Tabs.Trigger>
            ))}
          </Tabs.List>
          {tabs.map((tab) => (
            <Tabs.Content key={tab.id} value={String(tab.id)} pt="4">
              <TabJobs tab={tab} views={views} />
            </Tabs.Content>
          ))}
        </Tabs.Root>
      )}
    </Stack>
  )
}

/** Searchable, filterable, paged job list for one spreadsheet tab; its settings restart when the tab is reopened. */
function TabJobs({ tab, views }: { tab: ScanTab; views: ScanJobViewState }) {
  const [page, setPage] = useState(1)
  const [view, setView] = useState<ScanJobView>(defaultScanJobView)
  const companies = useMemo(() => scanFilterOptions(tab.jobs, 'company'), [tab.jobs])
  const locations = useMemo(() => scanFilterOptions(tab.jobs, 'location'), [tab.jobs])
  const scored = useMemo(() => hasFitScores(tab.jobs), [tab.jobs])
  const sortOrders = scored ? scanSortOrders : scanSortOrders.filter((order) => order !== 'fit')
  const isViewed = useCallback((job: ScanJob) => views.viewedAt(job.sourceUrl) !== null, [views])
  const jobs = useMemo(() => viewScanJobs(tab.jobs, view, isViewed), [tab.jobs, view, isViewed])
  const viewedCount = useMemo(() => tab.jobs.filter(isViewed).length, [tab.jobs, isViewed])
  const narrowed = Boolean(view.search.trim() || view.company || view.location || view.viewed !== 'all')
  const pages = Math.max(1, Math.ceil(jobs.length / jobsPerPage))
  const currentPage = Math.min(page, pages)
  const start = (currentPage - 1) * jobsPerPage
  const update = (change: Partial<ScanJobView>) => {
    setView((current) => ({ ...current, ...change }))
    setPage(1)
  }

  if (tab.jobs.length === 0) return <Text role="status">No jobs were found in {tab.title}.</Text>

  return (
    <Stack gap="5">
      <Flex as="search" gap="3" wrap="wrap" align="center">
        <Input aria-label="Search jobs" placeholder="Search role, company, or location" value={view.search}
          onChange={(event) => update({ search: event.target.value })} flex="2 1 16rem" />
        <NativeSelect.Root flex="1 1 11rem">
          <NativeSelect.Field aria-label="Filter by company" value={view.company} onChange={(event) => update({ company: event.target.value })}>
            <option value="">All companies</option>
            {companies.map((company) => <option key={company} value={company}>{company}</option>)}
          </NativeSelect.Field>
          <NativeSelect.Indicator />
        </NativeSelect.Root>
        <NativeSelect.Root flex="1 1 11rem">
          <NativeSelect.Field aria-label="Filter by location" value={view.location} onChange={(event) => update({ location: event.target.value })}>
            <option value="">All locations</option>
            {locations.map((location) => <option key={location} value={location}>{location}</option>)}
          </NativeSelect.Field>
          <NativeSelect.Indicator />
        </NativeSelect.Root>
        <NativeSelect.Root flex="1 1 11rem">
          <NativeSelect.Field aria-label="Filter by viewed status" value={view.viewed} onChange={(event) => update({ viewed: event.target.value as ScanViewedFilter })}>
            {scanViewedFilters.map((filter) => <option key={filter} value={filter}>{scanViewedFilterLabels[filter]}</option>)}
          </NativeSelect.Field>
          <NativeSelect.Indicator />
        </NativeSelect.Root>
        <NativeSelect.Root flex="1 1 11rem">
          <NativeSelect.Field aria-label="Sort jobs" value={view.sort} onChange={(event) => update({ sort: event.target.value as ScanSortOrder })}>
            {sortOrders.map((order) => <option key={order} value={order}>{scanSortLabels[order]}</option>)}
          </NativeSelect.Field>
          <NativeSelect.Indicator />
        </NativeSelect.Root>
      </Flex>
      {jobs.length === 0 ? (
        <Flex align="center" justify="space-between" gap="3" wrap="wrap">
          <Text role="status">No jobs in {tab.title} match your search and filters.</Text>
          <Button variant="outline" size="sm" onClick={() => update({ search: '', company: '', location: '', viewed: 'all' })}>Clear filters</Button>
        </Flex>
      ) : (
        <>
          <Surface>
            <Stack as="ul" gap="0" listStyleType="none" m="0" p="0" aria-label={`${tab.title} jobs`}>
              {jobs.slice(start, start + jobsPerPage).map((job) => (
                <ScanJobRow
                  key={job.row}
                  job={job}
                  views={views}
                  headingAs="h2"
                  headingSize="md"
                  meta={<Text as="span">{[job.company, job.location, job.dateFound && `Found ${job.dateFound}`].filter(Boolean).join(' · ')}</Text>}
                />
              ))}
            </Stack>
          </Surface>
          <Flex align="center" justify="space-between" gap="3" wrap="wrap">
            <Text role="status" color="fg.muted" fontSize="sm">
              {start + 1}–{Math.min(start + jobsPerPage, jobs.length)} of {jobs.length} {narrowed ? `matching jobs (${tab.jobs.length} in tab)` : 'jobs'}
              <Text as="span">{` · ${viewedCount} viewed`}</Text>
            </Text>
            {pages > 1 && <Flex gap="2">
              <Button variant="outline" size="sm" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Previous page</Button>
              <Button variant="outline" size="sm" disabled={currentPage === pages} onClick={() => setPage(currentPage + 1)}>Next page</Button>
            </Flex>}
          </Flex>
        </>
      )}
    </Stack>
  )
}
