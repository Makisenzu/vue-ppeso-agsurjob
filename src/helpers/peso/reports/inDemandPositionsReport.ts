import { pesoReportService } from '@/services/peso/pesoReportService'
import type { ReportDefinition, ReportResult } from '@/types/peso/reports'

/**
 * Top In-Demand Positions: the 30 positions with the most slots posted in the period, with their pay
 * (esmdd.report_in_demand_positions, migration 180).
 */
export const inDemandPositionsReport: ReportDefinition = {
  id: 'in-demand-positions',
  title: 'Top In-Demand Positions',
  group: 'employers',
  orientation: 'landscape',
  async generate(filters): Promise<ReportResult> {
    const rows = await pesoReportService.inDemandPositions(filters)

    return {
      columns: [
        { key: 'position_title', label: 'Position', align: 'left' },
        { key: 'employers', label: 'Employers', format: 'number' },
        { key: 'postings', label: 'Postings', format: 'number' },
        { key: 'slots', label: 'Slots', format: 'number' },
        { key: 'pay', label: 'Pay', align: 'left' },
      ],
      rows: rows.map((row) => ({ ...row })),
      notes: [
        'Positions are matched by title, ignoring case and spacing. Pay is the lowest to highest offered, per rate.',
      ],
    }
  },
}
