import { totalsRow } from '@/helpers/peso/reports/reportTotals'
import { pesoReportService } from '@/services/peso/pesoReportService'
import { buildComparisonAnalysis } from '@/helpers/peso/reportAnalysisHelper'
import type { ReportDefinition, ReportResult } from '@/types/peso/reports'

/**
 * Employers by Industry: establishments registered in the period, private and public, per industry line
 * (employers.report_employers_by_industry, migration 180).
 */
export const employersByIndustryReport: ReportDefinition = {
  id: 'employers-by-industry',
  title: 'Employers by Industry',
  group: 'employers',
  async generate(filters): Promise<ReportResult> {
    const rows = await pesoReportService.employersByIndustry(filters)

    return {
      columns: [
        { key: 'industry', label: 'Industry', align: 'left' },
        { key: 'private', label: 'Private', format: 'number' },
        { key: 'public', label: 'Public', format: 'number' },
        { key: 'total', label: 'Total', format: 'number' },
      ],
      rows: rows.map((row) => ({ ...row })),
      totals: totalsRow(rows, 'industry', ['private', 'public', 'total']),
      analysis: buildComparisonAnalysis(
        rows.map((row) => ({ area: row.industry ?? '', a: row.private, b: row.public, total: row.total })),
        {
          areaLabel: 'Industry',
          a: { label: 'Private' },
          b: { label: 'Public' },
          focus: 'a',
          focusNoun: 'private employers',
          highestRate: 'Highest share of private employers',
          lowestRate: 'Lowest share of private employers',
          countNoun: 'employers',
        }
      ),
      notes: ['Employers are counted on the date they were registered; rejected registrations are left out.'],
    }
  },
}
