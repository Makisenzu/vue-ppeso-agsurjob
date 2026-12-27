import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabaseClient'
import type { ReportFilters } from '@/types/peso/reports'

/** One row of applicants.report_applicants_by_sex (migration 167): a municipality, or a barangay of one town */
export interface ApplicantsBySexRow {
  area: string
  male: number
  female: number
  unspecified: number
  total: number
}

/** One row of applicants.report_applicants_by_employment (migration 193) */
export interface ApplicantsByEmploymentRow {
  area: string
  employed: number
  /** Also counted in employed */
  underemployed: number
  unemployed: number
  total: number
}

type ReportSchema = 'applicants' | 'employers' | 'esmdd'

/**
 * Calls a report RPC with the page's filters; every report takes the same three parameters. A snapshot
 * report (no date range) sends no dates.
 */
async function callReport(
  fn: string,
  filters: ReportFilters,
  failure: string,
  schema: ReportSchema = 'applicants'
): Promise<Record<string, unknown>[]> {
  // Untyped until `npm run types:gen`
  const { data, error } = await (supabase as unknown as SupabaseClient).schema(schema).rpc(fn, {
    p_from: filters.dateFrom || null,
    p_to: filters.dateTo || null,
    p_municipality: filters.municipality,
  })
  if (error) throw new Error(error.message || failure)
  return (data ?? []) as Record<string, unknown>[]
}

/** One row of a report RPC: its text columns (null when empty) and its counts, always numbers */
export type ReportRow<T extends string, N extends string> = Record<T, string | null> & Record<N, number>

/**
 * Calls a report RPC and types its rows. count() comes back as a number, or a string for very large
 * values: always a number here.
 */
async function fetchRows<T extends string, N extends string>(
  schema: ReportSchema,
  fn: string,
  filters: ReportFilters,
  text: readonly T[],
  numbers: readonly N[],
  failure = 'The report could not be generated.'
): Promise<ReportRow<T, N>[]> {
  const data = await callReport(fn, filters, failure, schema)
  return data.map((row) => {
    const out: Record<string, string | number | null> = {}
    for (const key of text) out[key] = row[key] === null || row[key] === undefined ? null : String(row[key])
    for (const key of numbers) out[key] = Number(row[key] ?? 0)
    return out as ReportRow<T, N>
  })
}

/** The PESO Reports' database calls: each report is counted in SQL and returns its finished rows */
export const pesoReportService = {
  /** Applicants registered in the period, male and female */
  async applicantsBySex(filters: ReportFilters): Promise<ApplicantsBySexRow[]> {
    const data = await callReport('report_applicants_by_sex', filters, 'Failed to count the applicants.')
    // count() comes back as a number, or a string for very large values: always a number here
    return data.map((row) => ({
      area: String(row.area ?? ''),
      male: Number(row.male ?? 0),
      female: Number(row.female ?? 0),
      unspecified: Number(row.unspecified ?? 0),
      total: Number(row.total ?? 0),
    }))
  },

  /** Applicants registered in the period, employed (self-employed included) and unemployed */
  async applicantsByEmployment(filters: ReportFilters): Promise<ApplicantsByEmploymentRow[]> {
    const data = await callReport('report_applicants_by_employment', filters, 'Failed to count the applicants.')
    return data.map((row) => ({
      area: String(row.area ?? ''),
      employed: Number(row.employed ?? 0),
      underemployed: Number(row.underemployed ?? 0),
      unemployed: Number(row.unemployed ?? 0),
      total: Number(row.total ?? 0),
    }))
  },

  // ─── Applicants (migration 193) ───────────────────────────────────────────
  /** What underemployed applicants want ('want') and why ('reason'): applicants per answer */
  underemploymentAnswers: (filters: ReportFilters) =>
    fetchRows('applicants', 'report_underemployment_answers', filters, ['question', 'answer'], ['applicants']),
  applicantsByJobPreference: (filters: ReportFilters) =>
    fetchRows('applicants', 'report_applicants_by_job_preference', filters, ['area'], [
      'full_time', 'part_time', 'either', 'unspecified', 'total',
    ]),
  /** Most chosen first, 500 at most */
  preferredWorkLocations: (filters: ReportFilters) =>
    fetchRows('applicants', 'report_preferred_work_locations', filters, ['location', 'scope'], ['jobseekers', 'unemployed']),

  // ─── Applicants (migration 180) ───────────────────────────────────────────
  applicantsByAge: (filters: ReportFilters) =>
    fetchRows('applicants', 'report_applicants_by_age', filters, ['area'], [
      'age_15_24', 'age_25_34', 'age_35_44', 'age_45_54', 'age_55_64', 'age_65_up', 'unspecified', 'total',
    ]),
  applicantsByEducation: (filters: ReportFilters) =>
    fetchRows('applicants', 'report_applicants_by_education', filters, ['area'], [
      'elementary', 'secondary', 'senior_high', 'tech_voc', 'college', 'post_graduate', 'unspecified', 'total',
    ]),
  /** Largest first; the row with no course is the applicants without one (migration 189) */
  applicantsByCourse: (filters: ReportFilters) =>
    fetchRows('applicants', 'report_applicants_by_course', filters, ['course'], ['employed', 'unemployed', 'total']),
  applicantsBySector: (filters: ReportFilters) =>
    fetchRows('applicants', 'report_applicants_by_sector', filters, ['area'], ['pwd', 'four_ps', 'ofw', 'former_ofw', 'total']),
  unemployedByReason: (filters: ReportFilters) =>
    fetchRows('applicants', 'report_unemployed_by_reason', filters, ['area'], [
      'fresh_graduate', 'finished_contract', 'resigned', 'laid_off', 'retired', 'family', 'other', 'unspecified', 'total',
    ]),
  unemployedByDuration: (filters: ReportFilters) =>
    fetchRows('applicants', 'report_unemployed_by_duration', filters, ['area'], [
      'under_1', 'months_1_3', 'months_4_6', 'months_7_11', 'year_up', 'unspecified', 'total',
    ]),
  registrationTrend: (filters: ReportFilters) =>
    fetchRows('applicants', 'report_registration_trend', filters, ['month'], ['employed', 'unemployed', 'total']),
  preferredOccupations: (filters: ReportFilters) =>
    fetchRows('applicants', 'report_preferred_occupations', filters, ['occupation'], ['jobseekers', 'unemployed']),

  // ─── Employers (migration 180) ────────────────────────────────────────────
  employersByIndustry: (filters: ReportFilters) =>
    fetchRows('employers', 'report_employers_by_industry', filters, ['industry'], ['private', 'public', 'total']),
  employersBySize: (filters: ReportFilters) =>
    fetchRows('employers', 'report_employers_by_size', filters, ['area'], [
      'micro', 'small', 'medium', 'large', 'unspecified', 'total',
    ]),
  vacanciesSolicited: (filters: ReportFilters) =>
    fetchRows('esmdd', 'report_vacancies_solicited', filters, ['area'], [
      'employers', 'postings', 'slots', 'open_slots', 'pwd_slots',
    ]),
  inDemandPositions: (filters: ReportFilters) =>
    fetchRows('esmdd', 'report_in_demand_positions', filters, ['position_title', 'pay'], ['employers', 'postings', 'slots']),
  hardToFillVacancies: (filters: ReportFilters) =>
    fetchRows('esmdd', 'report_hard_to_fill_vacancies', filters, ['area'], [
      'postings', 'slots', 'under_30', 'days_30_59', 'days_60_89', 'days_90_up', 'no_applicants',
    ]),
  employerActivity: (filters: ReportFilters) =>
    fetchRows('employers', 'report_employer_activity', filters, ['area'], ['active', 'inactive', 'total']),

  // ─── Placement (migration 180) ────────────────────────────────────────────
  pesoPerformance: (filters: ReportFilters) =>
    fetchRows('esmdd', 'report_peso_performance', filters, ['area'], ['registered', 'slots', 'applied', 'placed']),
  supplyDemand: (filters: ReportFilters) =>
    fetchRows('esmdd', 'report_supply_demand', filters, ['occupation'], ['jobseekers', 'slots']),
  jobFairResults: (filters: ReportFilters) =>
    fetchRows('esmdd', 'report_job_fair_results', filters, ['job_fair', 'town', 'held_on'], [
      'employers', 'slots', 'registered', 'attended', 'hired_on_the_spot',
    ]),
}
