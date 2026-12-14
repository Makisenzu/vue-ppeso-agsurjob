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

/** The PESO Reports' database calls: each report is counted in SQL and returns its finished rows */
export const pesoReportService = {
  /** Applicants registered in the period, male and female (untyped until `npm run types:gen`) */
  async applicantsBySex(filters: ReportFilters): Promise<ApplicantsBySexRow[]> {
    const { data, error } = await (supabase as unknown as SupabaseClient)
      .schema('applicants')
      .rpc('report_applicants_by_sex', {
        p_from: filters.dateFrom,
        p_to: filters.dateTo,
        p_municipality: filters.municipality,
      })
    if (error) throw new Error(error.message || 'Failed to count the applicants.')
    // count() comes back as a number, or a string for very large values: always a number here
    return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
      area: String(row.area ?? ''),
      male: Number(row.male ?? 0),
      female: Number(row.female ?? 0),
      unspecified: Number(row.unspecified ?? 0),
      total: Number(row.total ?? 0),
    }))
  },
}
