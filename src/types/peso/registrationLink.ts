import type { Database } from '@/types/database.types'
import type { ApplicantInsert } from '@/types/peso/provincialPeso/applicantEntry'

/** A registration link an office shares so jobseekers can register without an account (migration 170) */
export type RegistrationLinkRow = Database['applicants']['Tables']['registration_links']['Row']

export type RegistrationSubmissionStatus = 'pending' | 'accepted' | 'rejected'

/** One form sent through a link, as the review list shows it (no payload) */
export interface RegistrationSubmissionListItem {
  id: string
  link_id: string
  first_name: string
  middle_name: string | null
  surname: string
  date_of_birth: string
  sex: string | null
  municipality: string | null
  barangay: string | null
  contact_number: string | null
  status: RegistrationSubmissionStatus
  applicant_id: string | null
  submitted_at: string
  registration_links: { label: string } | null
}

/** One form with everything the jobseeker filled in */
export interface RegistrationSubmissionDetail extends RegistrationSubmissionListItem {
  payload: RegistrationPayload
  reviewed_at: string | null
}

/** The jobseeker's own NSRP fields: an applicant insert without the staff-only ones */
export type RegistrationPayload = Omit<
  ApplicantInsert,
  'referred_programs' | 'documents_submitted' | 'assessed_by_name' | 'assessment_date' | 'profile_id'
>

/** What the public page knows about a link (Edge Function `registration-link`, action info) */
export interface PublicRegistrationLink {
  label: string
  officeName: string
  isProvincial: boolean
  isOpen: boolean
}

export interface RegistrationSubmissionPageQuery {
  page: number
  pageSize: number
  status: RegistrationSubmissionStatus | 'all'
  linkId: string | null
  search: string
}

/** What the office adds when it accepts a form (the fields the public form leaves out) */
export interface RegistrationAcceptFields {
  referredPrograms: string[]
  documentsSubmitted: string[]
  assessedByName: string
  assessmentDate: string
}
