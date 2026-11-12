import type { EndorsementKind, EndorsementStatus } from '@/types/peso/pesoEndorsement'

/** Programs a Municipal PESO can endorse a jobseeker to (free text in the table, these are the usual ones) */
export const ENDORSEMENT_PROGRAMS = ['GIP', 'SPES', 'TUPAD', 'Skills Training', 'Job Fair', 'JobStart', 'DILEEP', 'TESDA'] as const

export const ENDORSEMENT_NOTES_MAX = 1000

export const endorsementStatusLabel = (status: EndorsementStatus): string =>
  ({ pending: 'Pending', accepted: 'Accepted', returned: 'Returned' })[status]

export const endorsementStatusBadgeClass = (status: EndorsementStatus): string =>
  ({
    pending: 'border-warning/30 bg-warning/10 text-warning',
    accepted: 'border-success/30 bg-success/10 text-success',
    returned: 'border-destructive/30 bg-destructive/10 text-destructive',
  })[status]

export const endorsementKindLabel = (kind: EndorsementKind): string => (kind === 'applicant' ? 'Jobseeker' : 'Company')

/** "GIP" for a jobseeker, "Company verification" for a company */
export const endorsementPurpose = (kind: EndorsementKind, program: string): string =>
  kind === 'establishment' ? 'Company verification' : program

export const ENDORSEMENT_STATUS_OPTIONS = [
  { value: 'ALL', label: 'All Statuses' },
  { value: 'pending', label: 'Pending' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'returned', label: 'Returned' },
]

export const ENDORSEMENT_KIND_OPTIONS = [
  { value: 'ALL', label: 'Jobseekers and Companies' },
  { value: 'applicant', label: 'Jobseekers' },
  { value: 'establishment', label: 'Companies' },
]
