import type { ReferralStatus } from '@/types/peso/pesoReferral'

export type ListedProgram = 'GIP' | 'SPES' | 'TUPAD'

/** The programs with an applicant list of their own, however written ("GIP - DOLE"); null for the others. Same as esmdd.listed_program */
export function listedProgram(program: string): ListedProgram | null {
  const name = program.toUpperCase()
  return (['TUPAD', 'SPES', 'GIP'] as const).find((listed) => name.includes(listed)) ?? null
}

export const REFERRAL_PROGRAMS = ['GIP', 'SPES', 'TUPAD', 'JobStart', 'DILEEP', 'TESDA Training', 'Skills Training', 'Job Fair'] as const

export const REFERRAL_NOTES_MAX = 1000

export const PROVINCIAL_OFFICE = 'Provincial PESO'

/** Who handles a jobseeker's program: this office, the PESO of the town they live in, or Provincial PESO */
export type ReferralTarget = 'own' | 'home' | 'provincial'

export const referralStatusLabel = (status: ReferralStatus): string =>
  ({ pending: 'Pending', accepted: 'Accepted', returned: 'Returned' })[status]

export const referralStatusBadgeClass = (status: ReferralStatus): string =>
  ({
    pending: 'border-warning/30 bg-warning/10 text-warning',
    accepted: 'border-success/30 bg-success/10 text-success',
    returned: 'border-destructive/30 bg-destructive/10 text-destructive',
  })[status]

export const REFERRAL_STATUS_OPTIONS = [
  { value: 'ALL', label: 'All Statuses' },
  { value: 'pending', label: 'Pending' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'returned', label: 'Returned' },
]
