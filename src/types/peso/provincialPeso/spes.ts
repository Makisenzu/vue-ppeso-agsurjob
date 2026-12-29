import type { Database } from '@/types/database.types'

export type SpesRow = Database['esmdd']['Tables']['spes']['Row']
export type SpesInsert = Database['esmdd']['Tables']['spes']['Insert']
export type SpesUpdate = Database['esmdd']['Tables']['spes']['Update']

export type { SpesFormRow, SpesFormInsert, SpesFormUpdate } from '@/types/common/spesForm'
import type { SpesFormRow } from '@/types/common/spesForm'

/** Registered jobseeker (Entry of Applicants) that a staff-encoded SPES form is linked to. */
export type SpesLinkableJobseeker = Pick<
  Database['applicants']['Tables']['applicants']['Row'],
  'id' | 'profile_id' | 'first_name' | 'middle_name' | 'surname' | 'date_of_birth' | 'sex' | 'civil_status' | 'contact_numbers' | 'email'
> & { profile_id: string }

/** PESO review of a submitted SPES form (`applicants.spes_form.status` / `remarks`). */
/** PESO's decision; orientation_* (migration 067) are required when Approved, cleared otherwise */
export type SpesFormReview = Pick<SpesFormRow, 'status' | 'remarks'> & {
  orientation_at: string | null
  orientation_note: string | null
}

/** SPES beneficiary row joined with the SPES form it was enrolled from (`application_id`). */
export type SpesWithApplicant = SpesRow & {
  spes_form: SpesFormRow | null
}

/**
 * `esmdd.spes_appointments` (migration 015) — one row per beneficiary per SPES year.
 * Declared here until `npm run types:gen` is re-run against the migrated database;
 * then derive it from `Database['esmdd']['Tables']['spes_appointments']` instead.
 */
export interface SpesAppointmentRow {
  id: string
  spes_id: string
  spes_year: number
  appointment_code: string
  /** Assignment location (PSGC names, migration 018); province / barangay are null on older rows. */
  assigned_province: string | null
  assigned_municipality: string
  assigned_barangay: string | null
  days_duration: number
  start_date: string // YYYY-MM-DD
  end_date: string // YYYY-MM-DD
  status: SpesStatus
  decision_notes: string | null
  decided_by: string | null
  decided_at: string | null
  created_at: string
  updated_at: string
}

export type SpesAppointmentInsert = Pick<
  SpesAppointmentRow,
  'spes_id' | 'spes_year' | 'appointment_code' | 'assigned_municipality' | 'days_duration' | 'start_date' | 'end_date'
> &
  Partial<
    Pick<
      SpesAppointmentRow,
      'assigned_province' | 'assigned_barangay' | 'status' | 'decision_notes' | 'decided_by' | 'decided_at'
    >
  >

export type SpesAppointmentUpdate = Partial<Omit<SpesAppointmentRow, 'id' | 'spes_id' | 'created_at' | 'updated_at'>>

/** Appointment details PESO encodes when appointing (or re-appointing) a beneficiary for a SPES year. */
export type SpesAppointmentDetails = Pick<
  SpesAppointmentRow,
  | 'spes_year'
  | 'assigned_province'
  | 'assigned_municipality'
  | 'assigned_barangay'
  | 'days_duration'
  | 'start_date'
  | 'end_date'
  | 'decision_notes'
>

/** Home address of an appointee (PSGC names), used to prefill where they are assigned. */
export interface SpesHomeLocation {
  province: string
  municipality: string
  barangay: string
}

/** SPES beneficiary with every yearly appointment, newest SPES year first. */
export type SpesBeneficiary = SpesWithApplicant & {
  appointments: SpesAppointmentRow[]
}

/** Status shown in the UI: the stored status, or the date-derived state of an Active appointment. */
export type SpesAppointmentDisplayStatus = SpesStatus | 'Expiring Soon' | 'Expired'

export interface SpesAppointmentTiming {
  displayStatus: SpesAppointmentDisplayStatus
  daysRemaining: number | null
  isExpiringSoon: boolean
  isExpired: boolean
}

/** One appointment in the yearly SPES list, with its beneficiary and how many times they have availed SPES. */
export type SpesAppointmentEntry = SpesAppointmentRow &
  SpesAppointmentTiming & {
    beneficiary: SpesBeneficiary
    /** 1 for a first-time beneficiary, 2+ for each earlier SPES year they were appointed. */
    availmentNumber: number
  }

/** Who an appointment is for: a newly approved applicant (enrolled on save) or an existing beneficiary. */
export type SpesAppointee = { kind: 'applicant'; formId: string } | { kind: 'beneficiary'; spesId: string }

export const SPES_CONCLUDE_STATUSES = ['Completed', 'Terminated'] as const
export type SpesConcludeStatus = (typeof SPES_CONCLUDE_STATUSES)[number]

export const SPES_APPLICANT_STATUSES = ['Pending', 'Approved', 'Rejected'] as const
export type SpesApplicantStatus = (typeof SPES_APPLICANT_STATUSES)[number]

export const SPES_STATUSES = ['Active', 'Completed', 'Terminated'] as const
export type SpesStatus = (typeof SPES_STATUSES)[number]

export const SPES_BENEFICIARY_TYPES = ['New', 'Returning'] as const
export type SpesBeneficiaryType = (typeof SPES_BENEFICIARY_TYPES)[number]

/** A SPES appointment lasts 10 or 20 working days (`spes_appointments_days_duration_options`, migration 016). */
export const SPES_DURATION_OPTIONS = [10, 20] as const
export type SpesDurationOption = (typeof SPES_DURATION_OPTIONS)[number]

/** Pending applicant who submitted every required document and can be drawn by the randomizer. */
export type SpesDrawCandidate = {
  form: SpesFormRow
  name: string
}

/** Draw pool of one municipality. */
export interface SpesDrawMunicipality {
  municipality: string
  candidates: SpesDrawCandidate[]
}

/** One town's SPES slots for a year and how many are used (esmdd.spes_town_slot_usage, migration 156) */
export interface SpesTownSlotUsage {
  /** null until the town or Provincial PESO saves a number for that year */
  slot_id: string | null
  municipality: string
  spes_year: number
  /** Set by the town's Municipal PESO */
  own_slots: number
  /** Given by Provincial PESO */
  granted_slots: number
  total_slots: number
  /** Active and Completed appointments of the town that year */
  used_slots: number
  grant_remarks: string | null
  granted_at: string | null
}

/** One page of the SPES Applicants table, filtered and sorted in the database (migration 165) */
/** One page of a SPES year's appointments (esmdd.spes_appointments_page, migration 204) */
export interface SpesAppointmentPageQuery {
  year: number
  /** Part of "Surname, First Middle" */
  search: string
  /** The status shown, "Expiring Soon" and "Expired" included */
  status: string
  sort: 'name' | 'availment' | 'assignment' | 'period'
  desc: boolean
  pageIndex: number
  pageSize: number
}

/** Counts of a SPES year's appointments, and the years that have any */
export interface SpesAppointmentSummary {
  appointed: number
  active: number
  completed: number
  returning: number
  expired: number
  expiringSoon: number
  years: number[]
}

export interface SpesFormPageQuery {
  /** Part of "Surname, First Middle" */
  search: string
  status: string
  municipality: string
  sort: 'name' | 'municipality' | 'documents' | 'created_at'
  desc: boolean
  pageIndex: number
  pageSize: number
}
