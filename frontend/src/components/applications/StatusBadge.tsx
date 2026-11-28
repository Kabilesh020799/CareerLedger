import { Badge } from '@chakra-ui/react'
import type { ApplicationStatus } from '../../types/application'
import { applicationStatusTokens } from '../ui/palette'

const labels: Record<ApplicationStatus, string> = {
  SAVED: 'Saved',
  APPLIED: 'Applied',
  SCREENING: 'Screening',
  ASSESSMENT: 'Assessment',
  INTERVIEW: 'Interview',
  OFFER: 'Offer',
  REJECTED: 'Rejected',
  WITHDRAWN: 'Withdrawn',
}

/** Status chip: the word and a dot carry the meaning; the ledger tint reinforces it. */
export function StatusBadge({ status }: { status: ApplicationStatus }) {
  const token = applicationStatusTokens[status]
  const withdrawn = status === 'WITHDRAWN'
  return (
    <Badge
      alignSelf="flex-start"
      bg={`status.${token}.bg`}
      borderRadius="xs"
      boxShadow={withdrawn ? 'inset 0 0 0 1px var(--chakra-colors-border-emphasized)' : undefined}
      color={`status.${token}.fg`}
      flexShrink="0"
      fontFamily="body"
      fontSize="xs"
      fontWeight="medium"
      gap="1.5"
      h="6"
      lineHeight="1"
      px="2"
      textTransform="none"
      whiteSpace="nowrap"
      w="fit-content"
      _before={{ content: '""', w: '1.5', h: '1.5', borderRadius: 'full', bg: 'currentColor' }}
    >
      {labels[status]}
    </Badge>
  )
}
