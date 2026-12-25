/** The most entries NSRP Form 1 has room for. Every NSRP form (applicant, PESO, registration link) stops here, so nothing is left off the printed form. */
export const NSRP_LIMITS = {
  workExperiences: 3,
  trainings: 3,
  eligibilities: 2,
  occupations: 3,
  localLocations: 3,
  overseasLocations: 3,
} as const

export type NsrpLimitKey = keyof typeof NSRP_LIMITS

const LIMIT_LABELS: Record<NsrpLimitKey, string> = {
  workExperiences: 'work experiences',
  trainings: 'trainings',
  eligibilities: 'eligibilities',
  occupations: 'preferred occupations',
  localLocations: 'local locations',
  overseasLocations: 'overseas locations',
}

/** True when the list has no room for another entry */
export function isNsrpListFull(key: NsrpLimitKey, count: number): boolean {
  return count >= NSRP_LIMITS[key]
}

export function nsrpLimitMessage(key: NsrpLimitKey): string {
  return `Up to ${NSRP_LIMITS[key]} ${LIMIT_LABELS[key]} only. Remove the extra ones.`
}

/** What to fix when a list (saved before the limits) is too long; null when it fits */
export function nsrpLimitIssue(key: NsrpLimitKey, count: number): string | null {
  return count > NSRP_LIMITS[key] ? nsrpLimitMessage(key) : null
}
