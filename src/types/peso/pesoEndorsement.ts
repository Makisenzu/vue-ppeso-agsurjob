/** Municipal PESO → Provincial PESO endorsements (esmdd.peso_endorsements, migration 125) */

export type EndorsementKind = 'applicant' | 'establishment'
export type EndorsementStatus = 'pending' | 'accepted' | 'returned'

/** One row of esmdd.peso_endorsements_list: the endorsement with the jobseeker / company name attached */
export interface PesoEndorsementRow {
  id: string
  kind: EndorsementKind
  /** "GIP", "SPES", "TUPAD", ... for a jobseeker; "Verification" for a company */
  program: string
  applicant_id: string | null
  establishment_id: string | null
  subject_name: string
  /** Barangay · employment status (jobseeker) or industry · TIN (company) */
  subject_detail: string | null
  municipality: string
  notes: string | null
  status: EndorsementStatus
  remarks: string | null
  endorsed_by_name: string | null
  reviewed_by_name: string | null
  reviewed_at: string | null
  created_at: string
}

export interface PesoEndorsementFilters {
  status: EndorsementStatus | 'ALL'
  kind: EndorsementKind | 'ALL'
  municipality: string
  search: string
}

export interface NewApplicantEndorsement {
  applicantId: string
  program: string
  notes: string
}

export interface EndorsementReview {
  status: Exclude<EndorsementStatus, 'pending'>
  remarks: string
}
