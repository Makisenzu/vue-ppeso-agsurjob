import { pesoReportService } from '@/services/peso/pesoReportService'
import type { ReportDefinition, ReportResult } from '@/types/peso/reports'

/**
 * Applicants by Employment Status: applicants registered in the period, employed and unemployed. The whole
 * province is counted per municipality, one town per barangay (applicants.report_applicants_by_employment, 168).
 */
export const applicantsByEmploymentReport: ReportDefinition = {
  id: 'applicants-by-employment',
  title: 'Applicants by Employment Status',
  description: 'Employed and unemployed applicants registered in the period.',
  category: 'Applicants',
  async generate(filters): Promise<ReportResult> {
    const rows = await pesoReportService.applicantsByEmployment(filters)
    const sum = (key: 'employed' | 'unemployed' | 'total') => rows.reduce((total, row) => total + row[key], 0)

    return {
      columns: [
        { key: 'area', label: filters.municipality ? 'Barangay' : 'Municipality', align: 'left' },
        { key: 'employed', label: 'Employed', format: 'number' },
        { key: 'unemployed', label: 'Unemployed', format: 'number' },
        { key: 'total', label: 'Total', format: 'number' },
      ],
      rows: rows.map((row) => ({ ...row })),
      totals: rows.length ? { area: 'Total', employed: sum('employed'), unemployed: sum('unemployed'), total: sum('total') } : null,
      notes: [
        'Applicants are counted on the date they were registered in the system.',
        'Employed includes the self-employed. Applicants with no employment status are counted as unemployed.',
      ],
    }
  },
}
