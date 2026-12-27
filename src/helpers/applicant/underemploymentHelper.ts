/**
 * Underemployment questions for employed applicants (migration 190; not on NSRP Form 1). They follow the PSA's
 * Labor Force Survey: underemployed = employed and wanting more hours, an additional job or a new job with longer
 * hours. The database works out Visible / Invisible from the answers and checks these exact values.
 */
export const YES_NO_OPTIONS = ['Yes', 'No'] as const

/** In all jobs. 40 hours is the PSA's line between visible and invisible underemployment */
export const WEEKLY_HOURS_OPTIONS = ['Less than 40 hours', '40 hours or more'] as const

export const UNDEREMPLOYMENT_WANT_OPTIONS = [
  'More hours in my present job',
  'An additional job',
  'A new job with longer hours',
  // Not counted by the PSA on its own
  'A better-paying job',
] as const

export const UNDEREMPLOYMENT_REASON_OPTIONS = [
  'My salary is not enough',
  'My job does not match my education or skills',
  'My job is temporary or seasonal',
  'I cannot find full-time work',
] as const

/** "Yes, visibly underemployed" for PESO staff; '' when the applicant wasn't asked. */
export function describeUnderemployment(isUnderemployed: boolean | null, underemployment: string | null): string {
  if (isUnderemployed === null) return ''
  if (!isUnderemployed) return 'No'
  if (underemployment === 'Visible') return 'Yes, visibly underemployed (PSA)'
  if (underemployment === 'Invisible') return 'Yes, invisibly underemployed (PSA)'
  return 'Yes, wants better pay only (not counted by PSA)'
}
