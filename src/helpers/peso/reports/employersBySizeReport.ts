import { countPhrase, totalsRow } from '@/helpers/peso/reports/reportTotals'
import { pesoReportService } from '@/services/peso/pesoReportService'
import { buildComparisonAnalysis } from '@/helpers/peso/reportAnalysisHelper'
import type { ReportDefinition, ReportResult } from '@/types/peso/reports'

/**
 * Employers by Size: establishments registered in the period, by total workforce
 * (employers.report_employers_by_size, migration 180).
 */
export const employersBySizeReport: ReportDefinition = {
  id: 'employers-by-size',
  title: 'Employers by Size',
  group: 'employers',
  async generate(filters): Promise<ReportResult> {
    const rows = await pesoReportService.employersBySize(filters)
    const areaLabel = filters.municipality ? 'Barangay' : 'Municipality'
    const totals = totalsRow(rows, 'area', ['micro', 'small', 'medium', 'large', 'unspecified', 'total'])
    const unspecified = Number(totals?.unspecified ?? 0)

    return {
      columns: [
        { key: 'area', label: areaLabel, align: 'left' },
        { key: 'micro', label: 'Micro (1–9)', format: 'number' },
        { key: 'small', label: 'Small (10–99)', format: 'number' },
        { key: 'medium', label: 'Medium (100–199)', format: 'number' },
        { key: 'large', label: 'Large (200+)', format: 'number' },
        { key: 'total', label: 'Total', format: 'number' },
      ],
      rows: rows.map((row) => ({ ...row })),
      totals,
      analysis: buildComparisonAnalysis(
        rows.map((row) => ({ area: row.area ?? '', a: row.micro + row.small + row.medium, b: row.large, total: row.total })),
        {
          areaLabel,
          a: { label: 'MSMEs (under 200)' },
          b: { label: 'Large (200+)' },
          focus: 'a',
          focusNoun: 'MSMEs',
          highestRate: 'Highest share of MSMEs',
          lowestRate: 'Lowest share of MSMEs',
          countNoun: 'employers',
        }
      ),
      notes: [
        'Employers are counted on the date they were registered; rejected registrations are left out.',
        ...(unspecified
          ? [`${countPhrase(unspecified, 'employer has', 'employers have')} no workforce size recorded and are counted in Total only.`]
          : []),
      ],
    }
  },
}
