const relative = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto', style: 'short' })
const minute = 60_000
const hour = 60 * minute
const day = 24 * hour

/**
 * Short, human description of when a posting was last opened: "just now",
 * "5 min. ago", "3 hr. ago", "yesterday", then "Dec 18" (with the year when it
 * differs from now). Future times from clock skew read as "just now".
 */
export function formatViewedAgo(viewedAt: string, now = new Date()) {
  const time = new Date(viewedAt)
  if (Number.isNaN(time.getTime())) return null
  const elapsed = now.getTime() - time.getTime()
  if (elapsed < minute) return 'just now'
  if (elapsed < hour) return relative.format(-Math.floor(elapsed / minute), 'minute')
  if (elapsed < day) return relative.format(-Math.floor(elapsed / hour), 'hour')
  if (elapsed < 2 * day) return relative.format(-1, 'day')
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    ...(time.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  }).format(time)
}

/** Full local date and time, for tooltips and screen readers. */
export function formatViewedAt(viewedAt: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(viewedAt))
}
