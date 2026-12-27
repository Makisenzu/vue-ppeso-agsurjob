import type { ReportAudience, ReportDefinition, ReportGroup } from '@/types/peso/reports'
import { applicantsBySexReport } from '@/helpers/peso/reports/applicantsBySexReport'
import { applicantsByEmploymentReport } from '@/helpers/peso/reports/applicantsByEmploymentReport'
import { applicantsByAgeReport } from '@/helpers/peso/reports/applicantsByAgeReport'
import { applicantsByEducationReport } from '@/helpers/peso/reports/applicantsByEducationReport'
import { applicantsByCourseReport } from '@/helpers/peso/reports/applicantsByCourseReport'
import { applicantsBySectorReport } from '@/helpers/peso/reports/applicantsBySectorReport'
import { unemployedByReasonReport } from '@/helpers/peso/reports/unemployedByReasonReport'
import { unemployedByDurationReport } from '@/helpers/peso/reports/unemployedByDurationReport'
import { registrationTrendReport } from '@/helpers/peso/reports/registrationTrendReport'
import { preferredOccupationsReport } from '@/helpers/peso/reports/preferredOccupationsReport'
import { preferredWorkLocationsReport } from '@/helpers/peso/reports/preferredWorkLocationsReport'
import { applicantsByJobPreferenceReport } from '@/helpers/peso/reports/applicantsByJobPreferenceReport'
import { employersByIndustryReport } from '@/helpers/peso/reports/employersByIndustryReport'
import { employersBySizeReport } from '@/helpers/peso/reports/employersBySizeReport'
import { vacanciesSolicitedReport } from '@/helpers/peso/reports/vacanciesSolicitedReport'
import { inDemandPositionsReport } from '@/helpers/peso/reports/inDemandPositionsReport'
import { hardToFillVacanciesReport } from '@/helpers/peso/reports/hardToFillVacanciesReport'
import { employerActivityReport } from '@/helpers/peso/reports/employerActivityReport'
import { pesoPerformanceReport } from '@/helpers/peso/reports/pesoPerformanceReport'
import { supplyDemandReport } from '@/helpers/peso/reports/supplyDemandReport'
import { jobFairResultsReport } from '@/helpers/peso/reports/jobFairResultsReport'

/**
 * Every report the PESO Reports page can generate, in the order listed. Add one entry per report (one file in
 * helpers/peso/reports/, its SQL in pesoReportService); the catalog page, the generate page, and the Excel /
 * PDF downloads all come from this list, so nothing else needs changing.
 *
 * Every report runs in the database and must stay fast at province scale (follow migration 167):
 *   · one RPC call that returns the finished rows (counts per town / barangay), never applicant records
 *   · SECURITY INVOKER, so RLS keeps a Municipal PESO to its own town
 *   · parameters worked out once in DECLARE; a separate branch per scope with plain predicates
 *   · an index for each branch's filter (date range, town + date range), covering the counted columns
 */
/** The catalog page's tables, in this order; each lists the reports whose `group` matches */
export const REPORT_GROUPS: readonly ReportGroup[] = [
  { id: 'applicants', title: 'Applicant Reports', emptyText: 'No applicant reports yet.' },
  { id: 'employers', title: 'Employer Reports', emptyText: 'No employer reports yet.' },
  { id: 'placement', title: 'Placement Reports', emptyText: 'No placement reports yet.' },
]

export const REPORT_CATALOG: readonly ReportDefinition[] = [
  applicantsBySexReport,
  applicantsByEmploymentReport,
  applicantsByAgeReport,
  applicantsByEducationReport,
  applicantsByCourseReport,
  applicantsBySectorReport,
  unemployedByReasonReport,
  unemployedByDurationReport,
  registrationTrendReport,
  applicantsByJobPreferenceReport,
  preferredOccupationsReport,
  preferredWorkLocationsReport,
  employersByIndustryReport,
  employersBySizeReport,
  vacanciesSolicitedReport,
  inDemandPositionsReport,
  hardToFillVacanciesReport,
  employerActivityReport,
  pesoPerformanceReport,
  supplyDemandReport,
  jobFairResultsReport,
]

/** The reports an office may generate */
export function reportsFor(role: ReportAudience): ReportDefinition[] {
  return REPORT_CATALOG.filter((report) => !report.audience || report.audience.includes(role))
}

/** One report by its URL id, or null when it doesn't exist or isn't for this office */
export function findReport(id: string, role: ReportAudience): ReportDefinition | null {
  return reportsFor(role).find((report) => report.id === id) ?? null
}
