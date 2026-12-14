import type { ReportAudience, ReportDefinition } from '@/types/peso/reports'

/**
 * Every report the PESO Reports page can generate. Add one entry per report; the catalog page, the generate
 * page, and the Excel / PDF downloads all come from this list, so nothing else needs changing.
 *
 * Example:
 *   {
 *     id: 'jobseekers-by-municipality',
 *     title: 'Registered Jobseekers by Municipality',
 *     description: 'Jobseekers registered in the period, by sex, PWD and 4Ps.',
 *     category: 'Employment Facilitation',
 *     generate: (filters) => pesoReportService.jobseekersByMunicipality(filters),
 *   },
 */
export const REPORT_CATALOG: readonly ReportDefinition[] = []

/** The reports an office may generate */
export function reportsFor(role: ReportAudience): ReportDefinition[] {
  return REPORT_CATALOG.filter((report) => !report.audience || report.audience.includes(role))
}

/** One report by its URL id, or null when it doesn't exist or isn't for this office */
export function findReport(id: string, role: ReportAudience): ReportDefinition | null {
  return reportsFor(role).find((report) => report.id === id) ?? null
}
