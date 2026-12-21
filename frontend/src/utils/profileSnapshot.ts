import type { ApplicationStatus } from '../types/application'

/** Statuses that mean an application is still moving through a hiring process. */
const inProgressStatuses: ApplicationStatus[] = ['APPLIED', 'SCREENING', 'ASSESSMENT', 'INTERVIEW']

export type ProfileSnapshot = {
  tracked: number
  inProgress: number
  interviewing: number
  offers: number
}

/** Condenses dashboard status counts into the four figures shown on the profile page. */
export function summarizeProfileSnapshot(total: number, statusCounts: Partial<Record<ApplicationStatus, number>>): ProfileSnapshot {
  const count = (status: ApplicationStatus) => statusCounts[status] ?? 0
  return {
    tracked: total,
    inProgress: inProgressStatuses.reduce((sum, status) => sum + count(status), 0),
    interviewing: count('INTERVIEW'),
    offers: count('OFFER'),
  }
}

/** Returns the name to greet the user by, falling back to username and then the email's local part. */
export function getProfileDisplayName(profile: { name: string | null; username: string | null; email: string }) {
  return profile.name?.trim() || profile.username || profile.email.split('@')[0]
}
