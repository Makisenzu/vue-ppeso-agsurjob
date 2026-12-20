import { pesoReportService } from '@/services/peso/pesoReportService'
import type { ReportDefinition, ReportResult } from '@/types/peso/reports'

/**
 * Top Preferred Occupations: the 30 jobs most wanted by applicants registered in the period
 * (applicants.report_preferred_occupations, migration 180).
 */
export const preferredOccupationsReport: ReportDefinition = {
  id: 'preferred-occupations',
  title: 'Top Preferred Occupations',
  group: 'applicants',
  async generate(filters): Promise<ReportResult> {
    const rows = await pesoReportService.preferredOccupations(filters)

    return {
      columns: [
        { key: 'occupation', label: 'Occupation', align: 'left' },
        { key: 'jobseekers', label: 'Applicants', format: 'number' },
        { key: 'unemployed', label: 'Unemployed', format: 'number' },
      ],
      rows: rows.map((row) => ({ ...row })),
      notes: [
        'The 30 occupations listed most often on the NSRP form; spellings that differ only in case or spacing are counted together.',
        'An applicant can list more than one occupation, so the counts overlap.',
      ],
    }
  },
}
