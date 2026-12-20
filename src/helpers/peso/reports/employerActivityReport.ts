import { totalsRow } from '@/helpers/peso/reports/reportTotals'
import { pesoReportService } from '@/services/peso/pesoReportService'
import { buildComparisonAnalysis } from '@/helpers/peso/reportAnalysisHelper'
import type { ReportDefinition, ReportResult } from '@/types/peso/reports'

/**
 * Employer Activity: today's employers, active when they posted a vacancy in the last 6 months
 * (employers.report_employer_activity, migration 180). A snapshot, so no date range.
 */
export const employerActivityReport: ReportDefinition = {
  id: 'employer-activity',
  title: 'Employer Activity',
  group: 'employers',
  usesDateRange: false,
  async generate(filters): Promise<ReportResult> {
    const rows = await pesoReportService.employerActivity(filters)
    const areaLabel = filters.municipality ? 'Barangay' : 'Municipality'

    return {
      columns: [
        { key: 'area', label: areaLabel, align: 'left' },
        { key: 'active', label: 'Active', format: 'number' },
        { key: 'inactive', label: 'Inactive', format: 'number' },
        { key: 'total', label: 'Total', format: 'number' },
      ],
      rows: rows.map((row) => ({ ...row })),
      totals: totalsRow(rows, 'area', ['active', 'inactive', 'total']),
      analysis: buildComparisonAnalysis(
        rows.map((row) => ({ area: row.area ?? '', a: row.active, b: row.inactive, total: row.total })),
        {
          areaLabel,
          a: { label: 'Active' },
          b: { label: 'Inactive' },
          focus: 'b',
          focusNoun: 'inactive employers',
          highestRate: 'Highest share inactive',
          lowestRate: 'Lowest share inactive',
          countNoun: 'employers',
        }
      ),
      notes: [
        'Active: posted at least one vacancy in the last 6 months. Rejected registrations are left out.',
      ],
    }
  },
}
