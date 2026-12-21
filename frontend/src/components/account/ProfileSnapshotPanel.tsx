import { Button, Heading, SimpleGrid, Skeleton, Stack, Text } from '@chakra-ui/react'
import { ArrowRight, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useDashboardSummary } from '../../hooks/useDashboardSummary'
import { summarizeProfileSnapshot } from '../../utils/profileSnapshot'

/** Compact, read-only view of the user's search activity with a route into the full dashboard. */
export function ProfileSnapshotPanel() {
  const summary = useDashboardSummary()

  return (
    <Stack as="section" aria-labelledby="profile-snapshot-heading" bg="bg.panel" borderColor="border" borderRadius="xl" borderWidth="1px" gap="5" p={{ base: '5', md: '7' }}>
      <Stack gap="1">
        <Heading as="h2" id="profile-snapshot-heading" size="lg">Your search at a glance</Heading>
        <Text color="fg.muted" fontSize="sm">A quick read of the applications in your ledger.</Text>
      </Stack>
      {summary.isPending && <Skeleton aria-label="Loading search summary" borderRadius="md" h="24" />}
      {summary.isError && <Text color="fg.muted" fontSize="sm" role="status">Your search summary is unavailable right now. Your profile settings still work.</Text>}
      {summary.data && summary.data.totalApplications === 0 && (
        <Stack align="start" gap="3">
          <Text color="fg.muted" fontSize="sm">No applications yet. Add your first one to start your ledger.</Text>
          <Button asChild colorPalette="brand" size="sm"><Link to="/applications/new"><Plus aria-hidden size={16} />Add application</Link></Button>
        </Stack>
      )}
      {summary.data && summary.data.totalApplications > 0 && <SnapshotFigures total={summary.data.totalApplications} statusCounts={summary.data.statusCounts} createdThisWeek={summary.data.createdThisWeek} />}
    </Stack>
  )
}

function SnapshotFigures({ total, statusCounts, createdThisWeek }: { total: number; statusCounts: Parameters<typeof summarizeProfileSnapshot>[1]; createdThisWeek: number }) {
  const snapshot = summarizeProfileSnapshot(total, statusCounts)
  const figures = [
    { label: 'Tracked', value: snapshot.tracked },
    { label: 'In progress', value: snapshot.inProgress },
    { label: 'Interviewing', value: snapshot.interviewing },
    { label: 'Offers', value: snapshot.offers },
  ]
  return (
    <Stack gap="4">
      <SimpleGrid as="dl" bg="border" borderColor="border" borderRadius="md" borderWidth="1px" columns={2} gap="1px" overflow="hidden">
        {figures.map((figure) => (
          <Stack key={figure.label} bg="bg.panel" gap="1" p="4">
            <Text as="dt" color="fg.subtle" fontSize="xs" fontWeight="semibold" letterSpacing="0.08em" textTransform="uppercase">{figure.label}</Text>
            <Text as="dd" fontFamily="mono" fontSize="2xl" fontVariantNumeric="tabular-nums">{figure.value}</Text>
          </Stack>
        ))}
      </SimpleGrid>
      <Stack align={{ base: 'start', sm: 'center' }} direction={{ base: 'column', sm: 'row' }} gap="3" justify="space-between">
        <Text color="fg.muted" fontSize="sm">{createdThisWeek === 1 ? '1 application added this week.' : `${createdThisWeek} applications added this week.`}</Text>
        <Button asChild size="sm" variant="ghost"><Link to="/dashboard">Open dashboard<ArrowRight aria-hidden size={16} /></Link></Button>
      </Stack>
    </Stack>
  )
}
