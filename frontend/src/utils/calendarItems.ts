import type { CalendarEvent } from '../types/calendar'

export const calendarKindLabels: Record<CalendarEvent['kind'], string> = {
  DEADLINE: 'Deadline',
  INTERVIEW: 'Interview',
  TASK: 'Task',
  EVENT: 'Event',
  REMINDER: 'Reminder',
}

/** Returns the calendar entries linked to one application, soonest first. */
export function applicationScheduleEntries(events: CalendarEvent[], applicationId: string) {
  return events
    .filter((event) => event.applicationId === applicationId)
    .sort((left, right) => Date.parse(left.startsAt) - Date.parse(right.startsAt))
}
