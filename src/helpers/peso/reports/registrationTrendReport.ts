import { format, parseISO } from 'date-fns'
import { totalsRow } from '@/helpers/peso/reports/reportTotals'
import { pesoReportService } from '@/services/peso/pesoReportService'
import { buildComparisonAnalysis } from '@/helpers/peso/reportAnalysisHelper'
import type { ReportDefinition, ReportResult } from '@/types/peso/reports'

/**
 * Registration Trend: applicants registered each month of the period, employed and unemployed
 * (applicants.report_registration_trend, migration 180). Months with none are listed with zero.
 */
export const registrationTrendReport: ReportDefinition = {
  id: 'registration-trend',
  title: 'Registration Trend',
  group: 'applicants',
  async generate(filters): Promise<ReportResult> {
    const rows = (await pesoReportService.registrationTrend(filters)).map((row) => ({
      ...row,
      month: row.month ? format(parseISO(row.month), 'MMM yyyy') : '',
    }))

    return {
      columns: [
        { key: 'month', label: 'Month', align: 'left' },
        { key: 'employed', label: 'Employed', format: 'number' },
        { key: 'unemployed', label: 'Unemployed', format: 'number' },
        { key: 'total', label: 'Registered', format: 'number' },
      ],
      rows,
      totals: totalsRow(rows, 'month', ['employed', 'unemployed', 'total']),
      analysis: buildComparisonAnalysis(
        rows.map((row) => ({ area: row.month, a: row.employed, b: row.unemployed, total: row.total })),
        {
          areaLabel: 'Month',
          a: { label: 'Employed' },
          b: { label: 'Unemployed' },
          focus: 'b',
          focusNoun: 'unemployed applicants',
          highestRate: 'Highest unemployment rate',
          lowestRate: 'Lowest unemployment rate',
        }
      ),
      notes: ['Applicants are counted in the month they were registered in the system.'],
    }
  },
}
