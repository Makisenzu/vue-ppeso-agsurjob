import { totalsRow } from '@/helpers/peso/reports/reportTotals'
import { pesoReportService } from '@/services/peso/pesoReportService'
import { buildComparisonAnalysis } from '@/helpers/peso/reportAnalysisHelper'
import type { ReportDefinition, ReportResult } from '@/types/peso/reports'

/**
 * Hard-to-Fill Vacancies: today's open vacancies by how long they have been open, and those no one has
 * applied to (esmdd.report_hard_to_fill_vacancies, migration 180). A snapshot, so no date range.
 */
export const hardToFillVacanciesReport: ReportDefinition = {
  id: 'hard-to-fill-vacancies',
  title: 'Hard-to-Fill Vacancies',
  group: 'employers',
  usesDateRange: false,
  orientation: 'landscape',
  async generate(filters): Promise<ReportResult> {
    const rows = await pesoReportService.hardToFillVacancies(filters)
    const areaLabel = filters.municipality ? 'Barangay' : 'Municipality'

    return {
      columns: [
        { key: 'area', label: areaLabel, align: 'left' },
        { key: 'postings', label: 'Open Postings', format: 'number' },
        { key: 'slots', label: 'Open Slots', format: 'number' },
        { key: 'under_30', label: 'Under 30 Days', format: 'number' },
        { key: 'days_30_59', label: '30–59 Days', format: 'number' },
        { key: 'days_60_89', label: '60–89 Days', format: 'number' },
        { key: 'days_90_up', label: '90+ Days', format: 'number' },
        { key: 'no_applicants', label: 'No Applicants', format: 'number' },
      ],
      rows: rows.map((row) => ({ ...row })),
      totals: totalsRow(rows, 'area', ['postings', 'slots', 'under_30', 'days_30_59', 'days_60_89', 'days_90_up', 'no_applicants']),
      analysis: buildComparisonAnalysis(
        rows.map((row) => ({ area: row.area ?? '', a: row.under_30, b: row.postings - row.under_30, total: row.postings })),
        {
          areaLabel,
          a: { label: 'Open under 30 days' },
          b: { label: 'Open 30 days or more' },
          focus: 'b',
          focusNoun: 'long-open postings',
          highestRate: 'Highest share open 30 days or more',
          lowestRate: 'Lowest share open 30 days or more',
          countNoun: 'open postings',
        }
      ),
      notes: [
        'Open vacancies as of today, past their validity date left out. Days open count from the posting date.',
        'The day columns count postings; No Applicants counts postings no jobseeker has applied to through the system.',
      ],
    }
  },
}
