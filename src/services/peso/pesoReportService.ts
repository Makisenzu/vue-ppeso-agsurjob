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

/** One row of applicants.report_applicants_by_employment (migration 168) */
export interface ApplicantsByEmploymentRow {
  area: string
  employed: number
  unemployed: number
  total: number
}

/** Calls a report RPC with the page's filters; every report takes the same three parameters */
async function callReport(fn: string, filters: ReportFilters, failure: string): Promise<Record<string, unknown>[]> {
  // Untyped until `npm run types:gen`
  const { data, error } = await (supabase as unknown as SupabaseClient).schema('applicants').rpc(fn, {
    p_from: filters.dateFrom,
    p_to: filters.dateTo,
    p_municipality: filters.municipality,
  })
  if (error) throw new Error(error.message || failure)
  return (data ?? []) as Record<string, unknown>[]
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
      unemployed: Number(row.unemployed ?? 0),
      total: Number(row.total ?? 0),
    }))
  },
}
