import { otherTownNotes, townAreaLabel } from '@/helpers/peso/reports/otherTownRows'
import { percentOf, sumOf } from '@/helpers/peso/reports/reportTotals'
import { pesoReportService } from '@/services/peso/pesoReportService'
import type { ReportDefinition, ReportResult } from '@/types/peso/reports'

/**
 * PESO Performance: per area, applicants registered, vacancy slots solicited, applications and placements
 * in the period (esmdd.report_peso_performance, migration 180).
 */
export const pesoPerformanceReport: ReportDefinition = {
  id: 'peso-performance',
  title: 'PESO Performance',
  group: 'placement',
  orientation: 'landscape',
  async generate(filters): Promise<ReportResult> {
    const rows = await pesoReportService.pesoPerformance(filters)
    const areas = rows.map((row) => ({ area: row.area ?? '' }))
    const applied = sumOf(rows, 'applied')
    const placed = sumOf(rows, 'placed')

    return {
      columns: [
        { key: 'area', label: townAreaLabel(filters.municipality, areas), align: 'left' },
        { key: 'registered', label: 'Registered', format: 'number' },
        { key: 'slots', label: 'Slots Solicited', format: 'number' },
        { key: 'applied', label: 'Applied / Referred', format: 'number' },
        { key: 'placed', label: 'Placed', format: 'number' },
        { key: 'rate', label: 'Placement Rate', format: 'percent' },
      ],
      rows: rows.map((row) => ({ ...row, rate: percentOf(row.placed, row.applied) })),
      totals: rows.length
        ? {
            area: 'Total',
            registered: sumOf(rows, 'registered'),
            slots: sumOf(rows, 'slots'),
            applied,
            placed,
            rate: percentOf(placed, applied),
          }
        : null,
      notes: [
        'Registered: applicants registered in the period. Slots Solicited: vacancy slots posted in the period, in the employer’s area.',
        'Applied / Referred: applications to vacancies made in the period, plus hires on the spot at job fairs.',
        'Placed: applications moved to Hired in the period, plus hires on the spot. Placement Rate = Placed ÷ Applied / Referred; it can pass 100% when people hired in the period applied earlier.',
        ...otherTownNotes(areas),
      ],
    }
  },
}
