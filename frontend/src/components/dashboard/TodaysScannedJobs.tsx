import { Alert, Badge, Box, Button, Flex, Heading, Link as ChakraLink, Skeleton, Stack, Tabs, Text } from '@chakra-ui/react'
import { ExternalLink, Radar } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { isScanDisconnected, useScanTabs } from '../../hooks/useScanTabs'
import { scanJobsFoundOn, type TabScanJob } from '../../utils/scanJobs'

/** Jobs shown before "Show all" expands the list. */
const previewSize = 6
const allTabs = 'all'

/**
 * Dashboard panel listing the jobs that Job Scan found today across every
 * spreadsheet tab. It stays hidden for accounts without a Job Scan connection
 * and refreshes with the Job Scan feed about once a minute.
 */
export function TodaysScannedJobs() {
  const scan = useScanTabs()
  const [tabFilter, setTabFilter] = useState(allTabs)
  const [expanded, setExpanded] = useState(false)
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
  const visible = activeFilter === allTabs ? jobs : jobs.filter((job) => String(job.tabId) === activeFilter)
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
        <Button asChild size="sm" variant="outline" flexShrink="0">
          <Link to={scanLink}>Open Job Scan</Link>
        </Button>
      </Flex>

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
            <TodayJobList
              jobs={visible}
              expanded={expanded}
              onToggle={() => setExpanded((value) => !value)}
              showTab={activeFilter === allTabs && tabCounts.length > 1}
              emptyLabel={activeFilter === allTabs ? 'No new jobs found today yet' : `No new jobs in ${tabCounts.find((tab) => tab.id === activeFilter)?.title} today`}
            />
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

function TodayJobList({ jobs, expanded, onToggle, showTab, emptyLabel }: {
  jobs: TabScanJob[]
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
        {shown.map((job) => <TodayJobRow key={`${job.tabId}-${job.row}`} job={job} showTab={showTab} />)}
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

function TodayJobRow({ job, showTab }: { job: TabScanJob; showTab: boolean }) {
  return (
    <Flex
      as="li"
      align={{ base: 'start', sm: 'center' }}
      borderBottomWidth="1px"
      borderColor="border"
      direction={{ base: 'column', sm: 'row' }}
      gap={{ base: '2', sm: '4' }}
      justify="space-between"
      px={{ base: '4', md: '5' }}
      py="3"
      _last={{ borderBottomWidth: '0' }}
      _hover={{ bg: 'bg.muted' }}
      transition="background 120ms"
    >
      <Stack gap="1" minW="0">
        <Flex align="center" gap="2" wrap="wrap">
          <Heading as="h3" size="sm" lineClamp={1}>{job.role}</Heading>
          {job.fitScore !== null && <FitScore score={job.fitScore} />}
        </Flex>
        <Flex align="center" color="fg.muted" fontSize="sm" gap="2" wrap="wrap">
          <Text as="span" fontWeight="medium" color="fg">{job.company}</Text>
          {job.location && <Text as="span">· {job.location}</Text>}
          {showTab && <Badge variant="outline" size="sm" colorPalette="gray">{job.tabTitle}</Badge>}
        </Flex>
      </Stack>
      {job.sourceUrl && (
        <ChakraLink
          aria-label={`Open posting for ${job.role} at ${job.company}`}
          color="brand.fg"
          flexShrink="0"
          fontSize="sm"
          fontWeight="medium"
          href={job.sourceUrl}
          rel="noopener noreferrer"
          target="_blank"
        >
          Open posting <ExternalLink size={14} aria-hidden />
        </ChakraLink>
      )}
    </Flex>
  )
}

function FitScore({ score }: { score: number }) {
  const palette = score >= 4 ? 'green' : score >= 3 ? 'yellow' : 'gray'
  return <Badge colorPalette={palette} variant="subtle" aria-label={`Fit score ${score} out of 5`}>Fit {score}/5</Badge>
}
