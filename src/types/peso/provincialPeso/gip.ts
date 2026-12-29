import type { Database } from '@/types/database.types'

// ─── Database Derived Types ───
export type GipRow = Database['esmdd']['Tables']['gips']['Row']
export type GipInsert = Database['esmdd']['Tables']['gips']['Insert']
export type GipUpdate = Database['esmdd']['Tables']['gips']['Update']

export type GipApplicantRow = Database['esmdd']['Tables']['gip_applicants']['Row']
export type GipApplicantInsert = Database['esmdd']['Tables']['gip_applicants']['Insert']
export type GipApplicantUpdate = Database['esmdd']['Tables']['gip_applicants']['Update']

export type ApplicantRow = Database['applicants']['Tables']['applicants']['Row']
export type BarangayRow = Database['public']['Tables']['barangays']['Row']

// ─── Domain & Enum Types ───
export type GipProgram = 'ALL' | 'PGAS' | 'DOLE'

export type LpiiCategory = 'LOWLAND' | 'UPLAND' | 'WETLAND'

export type GipInternStatus = 'Active' | 'Hired' | 'Resigned' | 'Completed' | 'Pending' | string

export type ApplicantStatus = 'Hired' | 'Pending' | 'Approved' | 'Rejected'

export type EditableGipApplicantStatus = Exclude<ApplicantStatus, 'Hired'>

export interface GipApplicantReviewPayload {
  applicationId: string
  applicantId: string | null
  status: EditableGipApplicantStatus
  documentsSubmitted: string[]
  /** Saved to gip_applicants.status_remarks (migration 055); required when Rejected */
  remarks: string | null
  /** ISO date-time the applicant comes to the office for orientation (migration 066); required when Approved */
  orientationAt: string | null
  /** Saved to gip_applicants.orientation_note (migration 066) */
  orientationNote: string | null
}

export interface ApplicantStatusDataPoint {
  status: ApplicantStatus
  label: string
  count: number
  color: string
  description: string
}

export interface GenderDataPoint {
  year: number
  male: number
  female: number
}

export interface LpiiDataPoint {
  category: LpiiCategory
  label: string
  count: number
  color: string
  description: string
}

export interface LpiiCategoryConfig {
  label: string
  color: string
  dotClass: string
  bgClass: string
  textClass: string
  badgeClass: string
}

export interface GipTotals {
  male: number
  female: number
  total: number
}

export interface GipAppointmentRecord {
  id: string
  gipId: string
  termNumber: number
  appointmentCode: string
  program: 'PGAS' | 'DOLE'
  assignedOffice: string
  supervisor: string
  dailyStipend: string
  startDate: string // YYYY-MM-DD
  endDate: string   // YYYY-MM-DD
  status: GipAppointmentStatus
  daysRemaining?: number
  isExpired?: boolean
  isExpiringSoon?: boolean
  decisionNotes?: string | null
  decidedBy?: string | null
  decidedAt?: string | null
  createdAt?: string | null
}

export type GipAppointmentStatus =
  | 'Active'
  | 'Expiring Soon'
  | 'Expired'
  | 'Renewed'
  | 'Completed'
  | 'Terminated'
  | 'Hired'

export interface GipRenewAppointmentPayload {
  gipId: string
  currentAppointmentId?: string
  nextTermNumber: number
  program: 'PGAS' | 'DOLE'
  assignedOffice: string
  supervisor?: string
  stipend: string
  startDate: string
  endDate: string
  remarks?: string
}

export interface GipConcludeAppointmentPayload {
  gipId: string
  appointmentId?: string
  action: 'Completed' | 'Hired' | 'Terminated'
  remarks?: string
}

export interface GipInternRecord {
  id: string
  code: string
  fullName: string
  gender: 'Male' | 'Female' | string
  program: 'PGAS' | 'DOLE'
  municipality: string
  barangay: string
  lpiiTag: LpiiCategory
  assignedOffice: string
  supervisor: string
  course: string
  stipend: string
  batchYear: number
  period: string
  status: GipInternStatus
  contact: string
  documentsSubmitted?: string[]
  currentAppointment?: GipAppointmentRecord | null
  appointmentHistory?: GipAppointmentRecord[]
  appointmentStatus?: GipAppointmentStatus
  daysRemaining?: number
  rawGip?: Record<string, any> | null
  rawApplication?: Record<string, any> | null
  rawApplicant?: Record<string, any> | null
}

export interface GipApplicantRecord {
  id: string
  code: string
  applicantId: string | null
  fullName: string
  gender: 'Male' | 'Female' | string
  municipality: string
  barangay: string
  lpiiTag: LpiiCategory
  course: string
  batchYear: number
  status: string
  contact: string
  documentsSubmitted: string[]
  remarks: string[]
  createdAt: string
  assessmentDate: string | null
  totalPriorityScore?: number | null
  priorityRank?: number | null
  statusScore?: number | null
  academicScore?: number | null
  eligibilityScore?: number | null
  certScore?: number | null
  povertyScore?: number | null
  unemploymentScore?: number | null
  rawApplication?: Record<string, any> | null
  rawApplicant?: Record<string, any> | null
}

export type GipPriorityScoreRow = Database['esmdd']['Views']['gip_applicant_priority_scores']['Row'] & {
  eligibility_score?: number | null
}

export interface GipPriorityApplicantRecord {
  applicantId: string
  gipApplicantId: string
  rank: number
  code: string
  fullName: string
  firstName: string
  surname: string
  middleName?: string | null
  suffix?: string | null
  gender: 'Male' | 'Female' | string
  age: number | null
  municipality: string
  barangay: string
  lpiiTag: LpiiCategory
  course: string
  status: string
  contact: string
  email: string | null
  dateOfBirth?: string | null
  civilStatus?: string | null
  currentlyInSchool?: boolean | null
  unemployedReason?: string | null
  // Sub-scores & Total
  statusScore: number
  academicScore: number
  eligibilityScore: number
  certScore: number
  povertyScore: number
  unemploymentScore: number
  totalPriorityScore: number
  rawScoreRow?: Record<string, any> | null
}

export interface GipJoinedRecord {
  gip: GipRow
  application: GipApplicantRow | null
  applicant: ApplicantRow | null
}

export interface GipFilterState {
  searchQuery: string
  selectedProgram: GipProgram
  selectedLpiiFilter: string
  selectedYearFilter: string
  selectedGenderFilter: string
  selectedStatusFilter: string
  selectedAppointmentFilter?: string
}


/** One page of GIP applicants, filtered and ordered in the database (esmdd.gip_applicants_page, migration 164) */
/** Filters of the intern registry (esmdd.gip_interns_page, migration 204); left empty = any */
export interface GipInternPageQuery {
  search?: string
  program?: string
  lpii?: string
  year?: number | null
  gender?: string
  status?: string
  /** 'EXPIRING', 'EXPIRED', 'ACTIVE' or 'COMPLETED' */
  appointment?: string
  pageIndex: number
  pageSize: number
}

/** Counts over every intern the office reads */
export interface GipInternSummary {
  total: number
  /** Active interns whose appointment ends within 30 days / has ended */
  expiring: number
  expired: number
  years: number[]
  lpii: { pgas: LpiiDataPoint[]; dole: LpiiDataPoint[] }
}

export interface GipApplicantPageQuery {
  search?: string
  /** Exact status (case-insensitive), e.g. the status tab or dropdown */
  status?: string
  lpii?: string
  month?: number | null
  year?: number | null
  gender?: string
  /** Leave out applicants already deployed as interns */
  availableOnly?: boolean
  /** Only applicants scoring at least this much */
  minScore?: number | null
  /** 'priority': highest score first; otherwise the newest application first */
  sort?: 'created_at' | 'priority'
  pageIndex: number
  pageSize: number
}

/** The GIP Applicants page's donuts and years, counted in the database */
export interface GipApplicantSummary {
  total: number
  statusData: ApplicantStatusDataPoint[]
  lpii: { overall: LpiiDataPoint[]; male: LpiiDataPoint[]; female: LpiiDataPoint[] }
  years: number[]
}

/** One page of the priority ranking (esmdd.gip_priority_page) */
export interface GipPriorityPageQuery {
  search?: string
  municipality?: string
  tier?: string
  pageIndex: number
  pageSize: number
}

export interface GipPrioritySummary {
  total: number
  maxScore: number
  avgScore: number
  highCount: number
  municipalities: string[]
}
