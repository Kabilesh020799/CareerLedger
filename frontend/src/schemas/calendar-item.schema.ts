import { z } from 'zod'
import type { CreateCalendarItemInput } from '../types/calendar'

export const applicationScheduleTypes = ['EVENT', 'TASK', 'REMINDER'] as const

const localDateTime = (requiredMessage: string, invalidMessage: string) =>
  z.string().superRefine((value, context) => {
    if (!value) context.addIssue({ code: 'custom', message: requiredMessage })
    else if (Number.isNaN(Date.parse(value))) context.addIssue({ code: 'custom', message: invalidMessage })
  })

/** Form rules for a calendar item created from an application. */
export const calendarItemFormSchema = z
  .object({
    type: z.enum(applicationScheduleTypes),
    title: z
      .string()
      .trim()
      .min(1, 'Title is required')
      .max(120, 'Title must contain at most 120 characters'),
    startsAt: localDateTime('Start date and time is required', 'Enter a valid start date and time'),
    endsAt: z
      .string()
      .refine((value) => value === '' || !Number.isNaN(Date.parse(value)), 'Enter a valid end date and time'),
    description: z.string().trim().max(1000, 'Description must contain at most 1000 characters'),
  })
  .superRefine((values, context) => {
    if (values.type === 'EVENT' && values.endsAt && Date.parse(values.endsAt) <= Date.parse(values.startsAt)) {
      context.addIssue({ code: 'custom', path: ['endsAt'], message: 'End must be after the start' })
    }
  })

export type CalendarItemFormValues = z.infer<typeof calendarItemFormSchema>

export function emptyCalendarItemForm(): CalendarItemFormValues {
  return { type: 'EVENT', title: '', startsAt: '', endsAt: '', description: '' }
}

/** Converts local form values into the API payload; only events keep an end time. */
export function calendarItemFormToInput(values: CalendarItemFormValues, applicationId: string): CreateCalendarItemInput {
  const hasEnd = values.type === 'EVENT' && values.endsAt !== ''
  return {
    type: values.type,
    title: values.title,
    description: values.description.trim() || null,
    startsAt: new Date(values.startsAt).toISOString(),
    endsAt: hasEnd ? new Date(values.endsAt).toISOString() : null,
    applicationId,
  }
}
