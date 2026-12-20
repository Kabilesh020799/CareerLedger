import { describe, expect, it } from 'vitest'
import { calendarItemFormSchema, calendarItemFormToInput, emptyCalendarItemForm } from './calendar-item.schema'

const base = { ...emptyCalendarItemForm(), title: 'Interview with hiring manager', startsAt: '2099-08-15T09:30' }

describe('calendarItemFormSchema', () => {
  it('accepts an interview event with a later end time', () => {
    expect(calendarItemFormSchema.safeParse({ ...base, endsAt: '2099-08-15T10:30' }).success).toBe(true)
  })

  it('requires a title and a start time', () => {
    const result = calendarItemFormSchema.safeParse({ ...base, title: '   ', startsAt: '' })
    expect(result.success).toBe(false)
    expect(result.error?.issues.map((issue) => issue.path[0])).toEqual(['title', 'startsAt'])
  })

  it('rejects an event that ends before or when it starts', () => {
    const result = calendarItemFormSchema.safeParse({ ...base, endsAt: '2099-08-15T09:00' })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.message).toBe('End must be after the start')
  })

  it('ignores an end time for tasks and reminders', () => {
    expect(calendarItemFormSchema.safeParse({ ...base, type: 'TASK', endsAt: '2000-01-01T00:00' }).success).toBe(true)
  })
})

describe('calendarItemFormToInput', () => {
  it('sends ISO timestamps and links the application', () => {
    const input = calendarItemFormToInput({ ...base, type: 'EVENT', endsAt: '2099-08-15T10:30', description: '  Panel  ' }, 'application-1')
    expect(input).toEqual({
      type: 'EVENT',
      title: 'Interview with hiring manager',
      description: 'Panel',
      startsAt: new Date('2099-08-15T09:30').toISOString(),
      endsAt: new Date('2099-08-15T10:30').toISOString(),
      applicationId: 'application-1',
    })
  })

  it('drops the end time and blank description for non-event items', () => {
    const input = calendarItemFormToInput({ ...base, type: 'REMINDER', endsAt: '2099-08-15T10:30', description: '' }, 'application-1')
    expect(input.endsAt).toBeNull()
    expect(input.description).toBeNull()
  })
})
