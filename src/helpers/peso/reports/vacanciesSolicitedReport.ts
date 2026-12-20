import { totalsRow } from '@/helpers/peso/reports/reportTotals'
import { pesoReportService } from '@/services/peso/pesoReportService'
import { buildComparisonAnalysis } from '@/helpers/peso/reportAnalysisHelper'
import type { ReportDefinition, ReportResult } from '@/types/peso/reports'

/**
 * Vacancies Solicited: job vacancies posted in the period, per employer's municipality (or barangay)
 * (esmdd.report_vacancies_solicited, migration 180).
 */
export const vacanciesSolicitedReport: ReportDefinition = {
  id: 'vacancies-solicited',
  title: 'Vacancies Solicited',
  group: 'employers',
  async generate(filters): Promise<ReportResult> {
    const rows = await pesoReportService.vacanciesSolicited(filters)
    const areaLabel = filters.municipality ? 'Barangay' : 'Municipality'

    return {
      columns: [
        { key: 'area', label: areaLabel, align: 'left' },
        { key: 'employers', label: 'Employers', format: 'number' },
        { key: 'postings', label: 'Postings', format: 'number' },
        { key: 'slots', label: 'Slots', format: 'number' },
        { key: 'open_slots', label: 'Still Open', format: 'number' },
        { key: 'pwd_slots', label: 'Open to PWD', format: 'number' },
      ],
      rows: rows.map((row) => ({ ...row })),
      totals: totalsRow(rows, 'area', ['employers', 'postings', 'slots', 'open_slots', 'pwd_slots']),
      analysis: buildComparisonAnalysis(
        rows.map((row) => ({ area: row.area ?? '', a: row.open_slots, b: row.slots - row.open_slots, total: row.slots })),
        {
          areaLabel,
          a: { label: 'Still open' },
          b: { label: 'Closed' },
          focus: 'a',
          focusNoun: 'open slots',
          highestRate: 'Highest share still open',
          lowestRate: 'Lowest share still open',
          countNoun: 'vacancy slots',
        }
      ),
      notes: [
        'Vacancies are counted on their posting date (the day they were entered when there is none), in the employer’s town.',
        'Slots and Still Open count positions: a posting for 5 workers is 5 slots. Still Open is as of today.',
      ],
    }
  },
}
