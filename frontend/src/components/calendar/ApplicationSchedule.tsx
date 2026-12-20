import { zodResolver } from '@hookform/resolvers/zod'
import { Alert, Badge, Box, Button, Field, Flex, Heading, Input, NativeSelect, SimpleGrid, Spinner, Stack, Text, Textarea } from '@chakra-ui/react'
import { useForm } from 'react-hook-form'
import { useCalendarEvents, useCreateCalendarItem } from '../../hooks/useCalendar'
import { calendarItemFormSchema, calendarItemFormToInput, emptyCalendarItemForm, type CalendarItemFormValues } from '../../schemas/calendar-item.schema'
import { useFeedback } from '../ui/feedback-context'
import { getApiErrorMessage } from '../../utils/apiError'
import { applicationScheduleEntries, calendarKindLabels } from '../../utils/calendarItems'
import { formatReminderDate } from '../../utils/reminder'
import type { CalendarEvent } from '../../types/calendar'

/** Schedules events, tasks, and reminders under one application and lists its calendar entries. */
export function ApplicationSchedule({ applicationId }: { applicationId: string }) {
  const eventsQuery = useCalendarEvents()
  const createItem = useCreateCalendarItem()
  const feedback = useFeedback()
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<CalendarItemFormValues>({
    resolver: zodResolver(calendarItemFormSchema),
    defaultValues: emptyCalendarItemForm(),
  })
  const type = watch('type')

  async function submit(values: CalendarItemFormValues) {
    await createItem.mutateAsync(calendarItemFormToInput(values, applicationId))
    reset(emptyCalendarItemForm())
    feedback.show('Added to your calendar', { status: 'success' })
  }

  return (
    <Box bg="bg.panel" borderColor="border" borderRadius="xl" borderWidth="1px" p={{ base: '5', md: '8' }}>
      <Stack gap="7">
        <Box>
          <Heading as="h3" size="lg">Schedule</Heading>
          <Text color="fg.muted" mt="1">Add interview times, follow-up calls, and tasks. They appear on your Calendar page and in calendar exports.</Text>
        </Box>

        {createItem.isError && (
          <Alert.Root status="error" borderRadius="md">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>Unable to add to calendar</Alert.Title>
              <Alert.Description>{getApiErrorMessage(createItem.error, 'Please check the details and try again.')}</Alert.Description>
            </Alert.Content>
          </Alert.Root>
        )}

        <form onSubmit={handleSubmit(submit)} noValidate>
          <Stack gap="4">
            <SimpleGrid columns={{ base: 1, md: 2 }} gap="4">
              <Field.Root invalid={Boolean(errors.type)} required>
                <Field.Label>Item type<Field.RequiredIndicator /></Field.Label>
                <NativeSelect.Root>
                  <NativeSelect.Field {...register('type')}>
                    <option value="EVENT">Event (for example, an interview)</option>
                    <option value="TASK">Task</option>
                    <option value="REMINDER">Reminder</option>
                  </NativeSelect.Field>
                  <NativeSelect.Indicator />
                </NativeSelect.Root>
                <Field.ErrorText>{errors.type?.message}</Field.ErrorText>
              </Field.Root>

              <Field.Root invalid={Boolean(errors.title)} required>
                <Field.Label>Title<Field.RequiredIndicator /></Field.Label>
                <Input {...register('title')} maxLength={120} placeholder="Interview with hiring manager" />
                <Field.ErrorText>{errors.title?.message}</Field.ErrorText>
              </Field.Root>

              <Field.Root invalid={Boolean(errors.startsAt)} required>
                <Field.Label>Starts<Field.RequiredIndicator /></Field.Label>
                <Input {...register('startsAt')} type="datetime-local" />
                <Field.ErrorText>{errors.startsAt?.message}</Field.ErrorText>
              </Field.Root>

              {type === 'EVENT' && (
                <Field.Root invalid={Boolean(errors.endsAt)}>
                  <Field.Label>Ends</Field.Label>
                  <Input {...register('endsAt')} type="datetime-local" />
                  <Field.ErrorText>{errors.endsAt?.message}</Field.ErrorText>
                </Field.Root>
              )}
            </SimpleGrid>

            <Field.Root invalid={Boolean(errors.description)}>
              <Field.Label>Notes</Field.Label>
              <Textarea {...register('description')} maxLength={1000} placeholder="Panel format, interviewer names, or what to prepare" rows={3} />
              <Field.ErrorText>{errors.description?.message}</Field.ErrorText>
            </Field.Root>

            <Button alignSelf={{ base: 'stretch', sm: 'start' }} colorPalette="brand" loading={createItem.isPending} type="submit">
              Add to calendar
            </Button>
          </Stack>
        </form>

        <ScheduleEntries
          entries={eventsQuery.data ? applicationScheduleEntries(eventsQuery.data, applicationId) : undefined}
          error={eventsQuery.isError ? eventsQuery.error : undefined}
          isPending={eventsQuery.isPending}
          onRetry={() => eventsQuery.refetch()}
        />
      </Stack>
    </Box>
  )
}

type ScheduleEntriesProps = {
  entries?: CalendarEvent[]
  error?: unknown
  isPending: boolean
  onRetry: () => void
}

function ScheduleEntries({ entries, error, isPending, onRetry }: ScheduleEntriesProps) {
  if (isPending) {
    return (
      <Flex align="center" aria-label="Loading application schedule" gap="3">
        <Spinner color="brand.fg" size="sm" />
        <Text color="fg.muted">Loading schedule…</Text>
      </Flex>
    )
  }

  if (error) {
    return (
      <Alert.Root status="error" borderRadius="md">
        <Alert.Indicator />
        <Alert.Content>
          <Alert.Title>Unable to load schedule</Alert.Title>
          <Alert.Description>{getApiErrorMessage(error, 'Please try again.')}</Alert.Description>
        </Alert.Content>
        <Button ml="auto" size="sm" variant="outline" onClick={onRetry}>Retry</Button>
      </Alert.Root>
    )
  }

  if (!entries?.length) {
    return (
      <Box bg="bg.subtle" borderRadius="lg" p="5">
        <Text fontWeight="medium">Nothing scheduled</Text>
        <Text color="fg.muted" fontSize="sm" mt="1">Add an interview or follow-up to see it here and on your calendar.</Text>
      </Box>
    )
  }

  return (
    <Stack gap="3">
      {entries.map((entry) => (
        <Stack as="article" aria-label={entry.summary} bg="bg.subtle" borderRadius="lg" gap="2" key={entry.uid} p="4">
          <Flex gap="2" wrap="wrap">
            <Badge colorPalette={entry.kind === 'DEADLINE' ? 'brand' : 'blue'}>{calendarKindLabels[entry.kind]}</Badge>
          </Flex>
          <Text fontWeight="medium">{entry.summary}</Text>
          <Text color="fg.subtle" fontSize="sm">{formatReminderDate(entry.startsAt)}</Text>
          {entry.description && <Text color="fg.muted" fontSize="sm" whiteSpace="pre-wrap">{entry.description}</Text>}
        </Stack>
      ))}
    </Stack>
  )
}
