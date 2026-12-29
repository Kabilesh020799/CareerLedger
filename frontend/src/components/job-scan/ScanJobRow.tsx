import { Badge, Box, Flex, Heading, IconButton, Link, Stack, Text, VisuallyHidden, type HeadingProps } from '@chakra-ui/react'
import { CalendarDays, CircleCheck, ExternalLink, Eye, EyeOff } from 'lucide-react'
import type { MouseEvent, ReactNode } from 'react'
import type { ScanJobViewState } from '../../hooks/useScanJobViews'
import type { ScanJob } from '../../services/job-scan.service'
import { formatViewedAgo, formatViewedAt } from '../../utils/viewedTime'

type ScanJobRowProps = {
  job: ScanJob
  /** Details under the role, such as company and location. */
  meta: ReactNode
  views: ScanJobViewState
  headingAs: 'h2' | 'h3'
  headingSize: HeadingProps['size']
}

/**
 * One scanned job in a list, with read/unread styling like an inbox: unopened
 * postings carry a dot and a bold title; opened ones are muted and say when
 * they were last opened. Opening the posting link marks it viewed, and the eye
 * button marks it viewed or not viewed by hand. Jobs without a posting link
 * cannot be opened, so they have no viewed state. The posting date follows the
 * details when the spreadsheet states one.
 */
export function ScanJobRow({ job, meta, views, headingAs, headingSize }: ScanJobRowProps) {
  const url = job.sourceUrl
  const viewedAt = views.viewedAt(url)
  const viewed = viewedAt !== null
  const jobLabel = `${job.role} at ${job.company}`

  return (
    <Flex
      as="li"
      align={{ base: 'start', sm: 'center' }}
      borderBottomWidth="1px"
      borderColor="border"
      data-viewed={url ? viewed : undefined}
      direction={{ base: 'column', sm: 'row' }}
      gap={{ base: '2', sm: '4' }}
      justify="space-between"
      px={{ base: '4', md: '5' }}
      py="3"
      _last={{ borderBottomWidth: '0' }}
      _hover={{ bg: 'bg.muted' }}
      transition="background 120ms"
    >
      <Flex align="start" gap="3" minW="0">
        <Box
          aria-hidden
          bg={url && !viewed ? 'brand.solid' : 'transparent'}
          borderRadius="full"
          flexShrink="0"
          h="2"
          mt="2"
          w="2"
        />
        <Stack gap="1" minW="0">
          <Flex align="center" gap="2" wrap="wrap">
            <Heading
              as={headingAs}
              size={headingSize}
              color={viewed ? 'fg.muted' : 'fg'}
              fontWeight={viewed ? 'medium' : 'semibold'}
              lineClamp={2}
            >
              {job.role}
            </Heading>
            {job.fitScore !== null && <FitScore score={job.fitScore} />}
          </Flex>
          <Flex align="center" color="fg.muted" fontSize="sm" gap="2" wrap="wrap">
            {meta}
            {job.postedOn && <PostedOn day={job.postedOn} approximate={job.postedOnApproximate} />}
            {viewed && <ViewedStatus viewedAt={viewedAt} />}
            {url && !viewed && <VisuallyHidden>Not viewed yet</VisuallyHidden>}
          </Flex>
        </Stack>
      </Flex>
      {url && (
        <Flex align="center" flexShrink="0" gap="1" ps={{ base: '5', sm: '0' }}>
          <PostingLink url={url} label={jobLabel} viewed={viewed} onOpen={() => views.markOpened(url)} />
          <IconButton
            aria-label={viewed ? `Mark ${jobLabel} as not viewed` : `Mark ${jobLabel} as viewed`}
            color="fg.muted"
            size="xs"
            title={viewed ? 'Mark as not viewed' : 'Mark as viewed'}
            variant="ghost"
            onClick={() => views.setViewed(url, !viewed)}
          >
            {viewed ? <EyeOff /> : <Eye />}
          </IconButton>
        </Flex>
      )}
    </Flex>
  )
}

function PostedOn({ day, approximate }: { day: string; approximate: boolean }) {
  return (
    <Flex as="span" align="center" gap="1">
      <CalendarDays size={14} aria-hidden />
      <Text as="span">Posted {approximate ? 'about ' : ''}{day}</Text>
    </Flex>
  )
}

function ViewedStatus({ viewedAt }: { viewedAt: string }) {
  const ago = formatViewedAgo(viewedAt)
  return (
    <Flex as="span" align="center" color="fg.muted" gap="1" title={`Last opened ${formatViewedAt(viewedAt)}`}>
      <CircleCheck size={14} aria-hidden />
      <Text as="span">Viewed{ago ? ` ${ago}` : ''}</Text>
    </Flex>
  )
}

/**
 * External posting link that records the open. Left, modified, and middle
 * clicks all count; the browser still handles the navigation itself.
 */
function PostingLink({ url, label, viewed, onOpen }: { url: string; label: string; viewed: boolean; onOpen: () => void }) {
  const onAuxClick = (event: MouseEvent) => {
    if (event.button === 1) onOpen()
  }
  return (
    <Link
      aria-label={`Open posting for ${label}`}
      color={viewed ? 'fg.muted' : 'brand.fg'}
      fontSize="sm"
      fontWeight="medium"
      href={url}
      rel="noopener noreferrer"
      target="_blank"
      onAuxClick={onAuxClick}
      onClick={onOpen}
    >
      {viewed ? 'Open again' : 'Open posting'} <ExternalLink size={14} aria-hidden />
    </Link>
  )
}

/** Fit score badge, colored by how strong the match is. */
export function FitScore({ score }: { score: number }) {
  const palette = score >= 4 ? 'green' : score >= 3 ? 'yellow' : 'gray'
  return <Badge colorPalette={palette} variant="subtle" aria-label={`Fit score ${score} out of 5`}>Fit {score}/5</Badge>
}
