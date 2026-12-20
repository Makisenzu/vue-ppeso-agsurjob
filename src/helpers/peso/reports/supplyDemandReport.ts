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
        { key: 'balance', label: 'Slots − Jobseekers', format: 'number' },
      ],
      rows: rows.map((row) => ({ ...row, balance: row.slots - row.jobseekers })),
      notes: [
        'Jobseekers: how many applicants want this job (from the preferred occupations on their NSRP form).',
        'Vacancy Slots: how many workers employers are looking for under the same job title.',
        'Slots − Jobseekers: above zero means there aren’t enough jobseekers for the openings; below zero means there are more jobseekers than openings.',
        'Titles are counted together only when they match (capital letters and extra spaces don’t matter), so "Clerk" and "Office Clerk" are counted separately.',
      ],
    }
  },
}
