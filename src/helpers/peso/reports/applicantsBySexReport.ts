import { pesoReportService } from '@/services/peso/pesoReportService'
import type { ReportDefinition, ReportResult } from '@/types/peso/reports'

/**
 * Applicants by Sex: applicants registered in the period, male and female. The whole province is counted per
 * municipality, one town per barangay (applicants.report_applicants_by_sex, migration 167).
 */
export const applicantsBySexReport: ReportDefinition = {
  id: 'applicants-by-sex',
  title: 'Applicants by Sex',
  description: 'Male and female applicants registered in the period.',
  category: 'Applicants',
  async generate(filters): Promise<ReportResult> {
    const rows = await pesoReportService.applicantsBySex(filters)
    const sum = (key: 'male' | 'female' | 'unspecified' | 'total') => rows.reduce((total, row) => total + row[key], 0)
    const unspecified = sum('unspecified')

    return {
      columns: [
        { key: 'area', label: filters.municipality ? 'Barangay' : 'Municipality', align: 'left' },
        { key: 'male', label: 'Male', format: 'number' },
        { key: 'female', label: 'Female', format: 'number' },
        { key: 'total', label: 'Total', format: 'number' },
      ],
      rows: rows.map((row) => ({ area: row.area, male: row.male, female: row.female, total: row.total })),
      totals: rows.length ? { area: 'Total', male: sum('male'), female: sum('female'), total: sum('total') } : null,
      notes: [
        'Applicants are counted on the date they were registered in the system.',
        ...(unspecified
          ? [`${unspecified.toLocaleString('en-PH')} applicant${unspecified === 1 ? ' has' : 's have'} no sex recorded and ${unspecified === 1 ? 'is' : 'are'} counted in Total only.`]
          : []),
      ],
    }
  },
}
