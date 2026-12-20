import { totalsRow } from '@/helpers/peso/reports/reportTotals'
import { pesoReportService } from '@/services/peso/pesoReportService'
import type { ReportDefinition, ReportResult } from '@/types/peso/reports'

/**
 * Job Fair Results: one row per job fair that started in the period, with its employers, slots,
 * jobseekers and hires on the spot (esmdd.report_job_fair_results, migration 180).
 */
export const jobFairResultsReport: ReportDefinition = {
  id: 'job-fair-results',
  title: 'Job Fair Results',
  group: 'placement',
  orientation: 'landscape',
  async generate(filters): Promise<ReportResult> {
    const rows = await pesoReportService.jobFairResults(filters)

    return {
      columns: [
        { key: 'job_fair', label: 'Job Fair', align: 'left' },
        { key: 'town', label: 'Town' },
        { key: 'held_on', label: 'Date', format: 'date' },
        { key: 'employers', label: 'Employers', format: 'number' },
        { key: 'slots', label: 'Slots', format: 'number' },
        { key: 'registered', label: 'Registered', format: 'number' },
        { key: 'attended', label: 'Attended', format: 'number' },
        { key: 'hired_on_the_spot', label: 'Hired on the Spot', format: 'number' },
      ],
      rows: rows.map((row) => ({ ...row })),
      totals: totalsRow(rows, 'job_fair', ['employers', 'slots', 'registered', 'attended', 'hired_on_the_spot']),
      notes: ['Registered and Attended count jobseekers recorded for the fair in the system.'],
    }
  },
}
