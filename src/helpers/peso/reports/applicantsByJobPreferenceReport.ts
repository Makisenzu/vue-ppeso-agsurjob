import { otherTownNotes, townAreaLabel } from '@/helpers/peso/reports/otherTownRows'
import { totalsRow } from '@/helpers/peso/reports/reportTotals'
import { pesoReportService } from '@/services/peso/pesoReportService'
import { buildComparisonAnalysis } from '@/helpers/peso/reportAnalysisHelper'
import type { ReportDefinition, ReportResult } from '@/types/peso/reports'

/**
 * Applicants by Job Preference: applicants registered in the period, by the job type they want on the NSRP form
 * (applicants.report_applicants_by_job_preference, migration 193).
 */
export const applicantsByJobPreferenceReport: ReportDefinition = {
  id: 'applicants-by-job-preference',
  title: 'Applicants by Job Preference',
  group: 'applicants',
  async generate(filters): Promise<ReportResult> {
    const rows = await pesoReportService.applicantsByJobPreference(filters)
    const areas = rows.map((row) => ({ area: row.area ?? '' }))
    const areaLabel = townAreaLabel(filters.municipality, areas)

    return {
      columns: [
        { key: 'area', label: areaLabel, align: 'left' },
        { key: 'full_time', label: 'Full-Time', format: 'number' },
        { key: 'part_time', label: 'Part-Time', format: 'number' },
        { key: 'either', label: 'Either', format: 'number' },
        { key: 'unspecified', label: 'Not Stated', format: 'number' },
        { key: 'total', label: 'Total', format: 'number' },
      ],
      rows: rows.map((row) => ({ ...row })),
      totals: totalsRow(rows, 'area', ['full_time', 'part_time', 'either', 'unspecified', 'total']),
      analysis: buildComparisonAnalysis(
        rows.map((row) => ({ area: row.area ?? '', a: row.full_time, b: row.part_time, total: row.total })),
        {
          areaLabel,
          a: { label: 'Full-time only' },
          b: { label: 'Part-time only' },
          focus: 'b',
          focusNoun: 'applicants who want part-time only',
          highestRate: 'Highest share of part-time only',
          lowestRate: 'Lowest share of part-time only',
        }
      ),
      notes: ['Either means the applicant chose both full-time and part-time.', ...otherTownNotes(areas)],
    }
  },
}
