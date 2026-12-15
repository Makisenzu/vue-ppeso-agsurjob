import { otherTownNotes, townAreaLabel } from '@/helpers/peso/reports/otherTownRows'
import { pesoReportService } from '@/services/peso/pesoReportService'
import { buildComparisonAnalysis } from '@/helpers/peso/reportAnalysisHelper'
import type { ReportDefinition, ReportResult } from '@/types/peso/reports'

/**
 * Applicants by Employment Status: applicants registered in the period, employed and unemployed. The whole
 * province is counted per municipality, one town per barangay (applicants.report_applicants_by_employment, 168).
 */
export const applicantsByEmploymentReport: ReportDefinition = {
  id: 'applicants-by-employment',
  title: 'Applicants by Employment Status',
  group: 'applicants',
  async generate(filters): Promise<ReportResult> {
    const rows = await pesoReportService.applicantsByEmployment(filters)
    const sum = (key: 'employed' | 'unemployed' | 'total') => rows.reduce((total, row) => total + row[key], 0)
    const areaLabel = townAreaLabel(filters.municipality, rows)

    return {
      columns: [
        { key: 'area', label: areaLabel, align: 'left' },
        { key: 'employed', label: 'Employed', format: 'number' },
        { key: 'unemployed', label: 'Unemployed', format: 'number' },
        { key: 'total', label: 'Total', format: 'number' },
      ],
      rows: rows.map((row) => ({ ...row })),
      totals: rows.length ? { area: 'Total', employed: sum('employed'), unemployed: sum('unemployed'), total: sum('total') } : null,
      analysis: buildComparisonAnalysis(
        rows.map((row) => ({ area: row.area, a: row.employed, b: row.unemployed, total: row.total })),
        {
          areaLabel,
          a: { label: 'Employed' },
          b: { label: 'Unemployed' },
          focus: 'b',
          focusNoun: 'unemployed applicants',
          highestRate: 'Highest unemployment rate',
          lowestRate: 'Lowest unemployment rate',
        }
      ),
      notes: [
        'Applicants are counted on the date they were registered in the system.',
        ...otherTownNotes(rows),
        'Employed includes the self-employed. Applicants with no employment status are counted as unemployed.',
      ],
    }
  },
}
