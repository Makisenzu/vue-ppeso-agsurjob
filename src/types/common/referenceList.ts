import type { Database } from '@/types/database.types'

type CoreTables = Database['core']['Tables']

/** Dropdown lists from migration 044 (seeded by supabase/seeds/001_core_religions_courses.sql). */
export type ReligionRow = CoreTables['religions']['Row']
export type CourseRow = CoreTables['courses']['Row']

/** One Salary Grade / step of the schedule in effect today (view from migration 132, seeded by 005). */
export type SalaryGradeStepRow = {
  [K in keyof Database['core']['Views']['current_salary_grade_steps']['Row']]: NonNullable<
    Database['core']['Views']['current_salary_grade_steps']['Row'][K]
  >
}

export type CourseLevel = 'tertiary' | 'graduate' | 'shs_strand' | 'techvoc'

export type EligibilityKind = 'eligibility' | 'license'

/**
 * core.eligibilities (migration 094, seeded by supabase/seeds/003_core_eligibilities.sql). Typed by hand
 * until `npm run types:gen` is re-run.
 */
export interface EligibilityRow {
  id: number
  kind: EligibilityKind
  name: string
  abbreviation: string | null
  issuer: string | null
  requires_specify: boolean
  sort_order: number
  is_active: boolean
}

/** A row of core.occupations, core.languages or core.countries (migration 191, seeds 006 to 008) */
export interface NamedListRow {
  id: number
  name: string
  /** Other names people search by, separated with ; */
  aliases: string | null
  /** Occupations: line of work */
  field?: string | null
  /** Languages: Philippine, foreign or sign language */
  kind?: string | null
  requires_specify: boolean
}

/** A city or municipality of the PSGC list */
export interface PlaceRow {
  name: string
  province: string
}

/** One choice in a ReferencePicker; `requiresSpecify` options ("Others") let the user type the value. */
export type ReferenceOption = {
  name: string
  abbreviation: string | null
  group: string | null
  requiresSpecify: boolean
  /** Other wordings that find it, not shown */
  aliases?: string[]
}

/** Which course list an NSRP education level picks from; levels without courses are left out. */
export const COURSE_LEVEL_BY_EDUCATION_LEVEL: Record<string, CourseLevel> = {
  'Senior High School': 'shs_strand',
  'Technical-Vocational': 'techvoc',
  'College / Tertiary': 'tertiary',
  'Post-Graduate / Masteral': 'graduate',
}
