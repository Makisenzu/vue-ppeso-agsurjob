import { pesoReportService } from '@/services/peso/pesoReportService'
import type { ReportDefinition, ReportResult } from '@/types/peso/reports'

/**
 * Jobseeker Supply vs Vacancy Demand: per occupation, applicants registered in the period who want it and
 * the vacancy slots posted for it in the period; the 30 largest (esmdd.report_supply_demand, migration 180).
 */
export const supplyDemandReport: ReportDefinition = {
  id: 'supply-demand',
  title: 'Jobseeker Supply vs Vacancy Demand',
  group: 'placement',
  async generate(filters): Promise<ReportResult> {
    const rows = await pesoReportService.supplyDemand(filters)

    return {
      columns: [
        { key: 'occupation', label: 'Occupation', align: 'left' },
        { key: 'jobseekers', label: 'Jobseekers', format: 'number' },
        { key: 'slots', label: 'Vacancy Slots', format: 'number' },
        { key: 'balance', label: 'Balance', format: 'number' },
      ],
      rows: rows.map((row) => ({ ...row, balance: row.slots - row.jobseekers })),
      notes: [
        'Balance: vacancy slots minus jobseekers. Below zero means more jobseekers than slots.',
        'Different titles, such as "Clerk" and "Office Clerk", are counted separately.',
      ],
    }
  },
}
