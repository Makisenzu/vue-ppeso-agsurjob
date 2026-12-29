/** Jobseekers a Municipal PESO refers to the town they live in or to Provincial PESO (esmdd.peso_endorsements, migration 198) */

export type ReferralStatus = 'pending' | 'accepted' | 'returned'

/** One row of esmdd.peso_referrals_page */
export interface PesoReferralRow {
  id: string
  /** "GIP", "SPES", "TUPAD", "JobStart", ... */
  program: string
  applicant_id: string
  subject_name: string
  home_town: string | null
  /** "San Francisco PESO" */
  from_office: string
  /** "Prosperidad PESO" or "Provincial PESO" */
  to_office: string
  notes: string | null
  status: ReferralStatus
  remarks: string | null
  endorsed_by_name: string | null
  reviewed_by_name: string | null
  reviewed_at: string | null
  created_at: string
}

/** towns: between two towns, for Provincial PESO to read */
export type ReferralView = 'received' | 'sent' | 'towns'

export interface PesoReferralFilters {
  view: ReferralView
  status: ReferralStatus | 'ALL'
  search: string
}

/** A jobseeker's referral on their NSRP page */
export interface ApplicantReferral {
  id: string
  program: string
  fromOffice: string
  toOffice: string
  status: ReferralStatus
  remarks: string | null
  createdAt: string
}

/** GIP, SPES or TUPAD, and the office that handles the jobseeker's application */
export interface ApplicantProgramOffice {
  program: string
  office: string
}

export interface NewReferral {
  applicantId: string
  program: string
  /** Municipal PESO only. False: the town the jobseeker lives in when it has an account, else Provincial PESO */
  toProvincial?: boolean
  notes?: string
}

export interface ReferralReview {
  status: Exclude<ReferralStatus, 'pending'>
  remarks: string
}
