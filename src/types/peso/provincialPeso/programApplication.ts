import type { ListedProgram } from '@/helpers/peso/pesoReferralHelper'

/** One row of esmdd.program_applications_page (migration 200) */
export interface ProgramApplicationRow {
  id: string
  program: ListedProgram
  /** Null for a walk-in SPES form that isn't in the registry */
  applicant_id: string | null
  subject_name: string
  home_town: string | null
  /** "San Francisco PESO" or "Provincial PESO" */
  office: string
  status: string
  applied_at: string | null
}

export interface ProgramApplicationFilters {
  program: ListedProgram | 'ALL'
  /** 'ALL', 'PROVINCIAL', or a town */
  office: string
  search: string
}
