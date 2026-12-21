import { Alert, Badge, Box, Button, Flex, Heading, Progress, Skeleton, Stack, Switch, Tabs, Text } from '@chakra-ui/react'
import { Radar } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useScanJobViewState, type ScanJobViewState } from '../../hooks/useScanJobViews'
import { isScanDisconnected, useScanTabs } from '../../hooks/useScanTabs'
import { ScanJobRow } from '../job-scan/ScanJobRow'
import { scanJobsFoundOn, type TabScanJob } from '../../utils/scanJobs'

/** Jobs shown before "Show all" expands the list. */
const previewSize = 6
const allTabs = 'all'

/**
 * Dashboard panel listing the jobs that Job Scan found today across every
 * spreadsheet tab. It stays hidden for accounts without a Job Scan connection
 * and refreshes with the Job Scan feed about once a minute. Opened postings
 * are marked viewed; rows stay in place so the list does not jump, and
 * "Hide viewed" narrows it to what is left to review.
 */
export function TodaysScannedJobs() {
  const scan = useScanTabs()
  const views = useScanJobViewState()
  const [tabFilter, setTabFilter] = useState(allTabs)
  const [expanded, setExpanded] = useState(false)
  const [hideViewed, setHideViewed] = useState(false)
  const today = new Date()
  const dayKey = today.toDateString()
  // Recomputed when the feed refreshes or the day rolls over.
  const jobs = useMemo(() => scanJobsFoundOn(scan.data ?? [], new Date(dayKey)), [scan.data, dayKey])
  const tabCounts = useMemo(() => (scan.data ?? []).map((tab) => ({
    id: String(tab.id),
    title: tab.title,
    count: jobs.filter((job) => job.tabId === tab.id).length,
  })), [scan.data, jobs])

  if (isScanDisconnected(scan.error)) return null

  const activeFilter = tabCounts.some((tab) => tab.id === tabFilter) ? tabFilter : allTabs
  const inTab = activeFilter === allTabs ? jobs : jobs.filter((job) => String(job.tabId) === activeFilter)
  const visible = hideViewed ? inTab.filter((job) => views.viewedAt(job.sourceUrl) === null) : inTab
  // Jobs without a posting link cannot be opened, so they are left out of the progress.
  const openable = jobs.filter((job) => job.sourceUrl)
  const viewedCount = openable.filter((job) => views.viewedAt(job.sourceUrl) !== null).length
  const tabTitle = tabCounts.find((tab) => tab.id === activeFilter)?.title
  const selectTab = (value: string) => {
    setTabFilter(value)
    setExpanded(false)
  }
  const scanLink = activeFilter === allTabs ? '/job-scan' : `/job-scan?tab=${activeFilter}`
  const dateLabel = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(today)

  return (
    <Stack
      aria-labelledby="todays-scanned-jobs-heading"
      as="section"
      bg="bg.panel"
      borderColor="border"
      borderRadius="card"
      borderWidth="1px"
      gap="0"
      overflow="hidden"
      shadow="card"
    >
      <Flex
        align={{ base: 'start', sm: 'center' }}
        borderBottomWidth="1px"
        borderColor="border"
        direction={{ base: 'column', sm: 'row' }}
        gap="3"
        justify="space-between"
        px={{ base: '4', md: '5' }}
        py="4"
      >
        <Flex align="center" gap="3" minW="0">
          <Flex align="center" bg="brand.subtle" borderRadius="lg" color="brand.fg" flexShrink="0" h="10" justify="center" w="10" aria-hidden>
            <Radar size={20} />
          </Flex>
          <Stack gap="0.5" minW="0">
            <Flex align="center" gap="2" wrap="wrap">
              <Heading as="h2" id="todays-scanned-jobs-heading" size="lg">Jobs found today</Heading>
              {scan.isSuccess && (
                <Badge colorPalette={jobs.length ? 'brand' : 'gray'} variant="solid" borderRadius="full" aria-label={`${jobs.length} ${jobs.length === 1 ? 'job' : 'jobs'} found today`}>
                  {jobs.length}
                </Badge>
              )}
            </Flex>
            <Text color="fg.muted" fontSize="sm">{dateLabel} · New postings from your Job Scan spreadsheet</Text>
          </Stack>
        </Flex>
        <Flex align="center" flexShrink="0" gap="4" wrap="wrap">
          {scan.isSuccess && openable.length > 0 && (
            <Switch.Root checked={hideViewed} size="sm" colorPalette="brand" onCheckedChange={({ checked }) => {
              setHideViewed(checked)
              setExpanded(false)
            }}>
              <Switch.HiddenInput />
              <Switch.Control><Switch.Thumb /></Switch.Control>
              <Switch.Label fontWeight="normal">Hide viewed</Switch.Label>
            </Switch.Root>
          )}
          <Button asChild size="sm" variant="outline">
            <Link to={scanLink}>Open Job Scan</Link>
          </Button>
        </Flex>
      </Flex>

      {scan.isSuccess && openable.length > 0 && <ViewedProgress viewed={viewedCount} total={openable.length} />}

      {scan.isPending && (
        <Stack aria-label="Loading today's jobs" gap="0" px={{ base: '4', md: '5' }} py="2">
          {Array.from({ length: 3 }, (_, index) => <Skeleton key={index} h="12" my="2" borderRadius="md" />)}
        </Stack>
      )}

      {scan.isError && (
        <Box p={{ base: '4', md: '5' }}>
          <Alert.Root role="alert" status="error">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>Unable to load today's jobs</Alert.Title>
              <Alert.Description>Google Sheets did not respond. Try again in a moment.</Alert.Description>
            </Alert.Content>
            <Button alignSelf="center" ml="auto" size="sm" variant="outline" onClick={() => void scan.refetch()} loading={scan.isFetching}>
              Retry
            </Button>
          </Alert.Root>
        </Box>
      )}

      {scan.isSuccess && tabCounts.length === 0 && (
        <Text color="fg.muted" px="5" py="8" role="status" textAlign="center">No job tabs were found in the spreadsheet.</Text>
      )}

      {scan.isSuccess && tabCounts.length > 0 && (
        <Tabs.Root value={activeFilter} onValueChange={({ value }) => selectTab(value)} variant="line" size="sm">
          <Tabs.List aria-label="Jobs found today by spreadsheet tab" overflowX="auto" px={{ base: '2', md: '3' }}>
            <TodayTab value={allTabs} label="All" count={jobs.length} />
            {tabCounts.map((tab) => <TodayTab key={tab.id} value={tab.id} label={tab.title} count={tab.count} />)}
          </Tabs.List>
          <Tabs.Content value={activeFilter} p="0">
            {visible.length === 0 && inTab.length > 0 ? (
              <AllViewed onShowViewed={() => setHideViewed(false)} />
            ) : (
              <TodayJobList
                jobs={visible}
                views={views}
                expanded={expanded}
                onToggle={() => setExpanded((value) => !value)}
                showTab={activeFilter === allTabs && tabCounts.length > 1}
                emptyLabel={activeFilter === allTabs ? 'No new jobs found today yet' : `No new jobs in ${tabTitle} today`}
              />
            )}
          </Tabs.Content>
        </Tabs.Root>
      )}
    </Stack>
  )
}

function TodayTab({ value, label, count }: { value: string; label: string; count: number }) {
  return (
    <Tabs.Trigger value={value} flexShrink="0" aria-label={`${label}, ${count} ${count === 1 ? 'job' : 'jobs'} today`}>
      {label}
      <Badge colorPalette={count ? 'brand' : 'gray'} variant={count ? 'subtle' : 'outline'} borderRadius="full" fontVariantNumeric="tabular-nums">{count}</Badge>
    </Tabs.Trigger>
  )
}

/** How many of today's jobs have been opened, as text and a slim bar. */
function ViewedProgress({ viewed, total }: { viewed: number; total: number }) {
  const label = viewed === total ? `All ${total} viewed` : `${viewed} of ${total} viewed`
  return (
    <Flex align="center" borderBottomWidth="1px" borderColor="border" gap="3" px={{ base: '4', md: '5' }} py="2">
      <Progress.Root aria-label="Jobs found today that you have viewed" colorPalette="brand" flex="1" max={total} size="xs" value={viewed}>
        <Progress.Track borderRadius="full"><Progress.Range /></Progress.Track>
      </Progress.Root>
      <Text color="fg.muted" flexShrink="0" fontSize="xs" fontVariantNumeric="tabular-nums">{label}</Text>
    </Flex>
  )
}

function AllViewed({ onShowViewed }: { onShowViewed: () => void }) {
  return (
    <Stack align="center" gap="1" px="5" py="8" textAlign="center" role="status">
      <Text fontWeight="semibold">You've viewed every job here</Text>
      <Text color="fg.muted" fontSize="sm">New jobs added to your spreadsheet today will still appear.</Text>
      <Button mt="2" size="sm" variant="outline" onClick={onShowViewed}>Show viewed jobs</Button>
    </Stack>
  )
}

function TodayJobList({ jobs, views, expanded, onToggle, showTab, emptyLabel }: {
  jobs: TabScanJob[]
  views: ScanJobViewState
  expanded: boolean
  onToggle: () => void
  showTab: boolean
  emptyLabel: string
}) {
  if (jobs.length === 0) {
    return (
      <Stack align="center" gap="1" px="5" py="8" textAlign="center" role="status">
        <Text fontWeight="semibold">{emptyLabel}</Text>
        <Text color="fg.muted" fontSize="sm">Jobs added to your spreadsheet with today's date will appear here automatically.</Text>
      </Stack>
    )
  }
  const shown = expanded ? jobs : jobs.slice(0, previewSize)
  return (
    <>
      <Stack as="ul" aria-label="Jobs found today" gap="0" listStyleType="none" m="0" p="0">
        {shown.map((job) => (
          <ScanJobRow
            key={`${job.tabId}-${job.row}`}
            job={job}
            views={views}
            headingAs="h3"
            headingSize="sm"
            meta={<>
              <Text as="span" fontWeight="medium" color="fg">{job.company}</Text>
              {job.location && <Text as="span">· {job.location}</Text>}
              {showTab && <Badge variant="outline" size="sm" colorPalette="gray">{job.tabTitle}</Badge>}
            </>}
          />
        ))}
      </Stack>
      {jobs.length > previewSize && (
        <Flex borderColor="border" borderTopWidth="1px" justify="center" px="4" py="2">
          <Button size="sm" variant="ghost" colorPalette="brand" onClick={onToggle} aria-expanded={expanded}>
            {expanded ? 'Show fewer' : `Show all ${jobs.length} jobs`}
          </Button>
        </Flex>
      )}
    </>
  )
}
