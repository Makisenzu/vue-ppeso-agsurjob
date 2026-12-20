import { otherTownNotes, townAreaLabel } from '@/helpers/peso/reports/otherTownRows'
import { totalsRow } from '@/helpers/peso/reports/reportTotals'
import { pesoReportService } from '@/services/peso/pesoReportService'
import { buildComparisonAnalysis } from '@/helpers/peso/reportAnalysisHelper'
import type { ReportDefinition, ReportResult } from '@/types/peso/reports'

const REASONS = [
  { key: 'fresh_graduate', label: 'Fresh Graduate' },
  { key: 'finished_contract', label: 'Finished Contract' },
  { key: 'resigned', label: 'Resigned' },
  { key: 'laid_off', label: 'Laid Off' },
  { key: 'retired', label: 'Retired' },
  { key: 'family', label: 'Family' },
  { key: 'other', label: 'Other' },
  { key: 'unspecified', label: 'Not Stated' },
] as const

/**
 * Unemployed Applicants by Reason: unemployed applicants registered in the period, by the reason on their
 * NSRP form (applicants.report_unemployed_by_reason, migration 180).
 */
export const unemployedByReasonReport: ReportDefinition = {
  id: 'unemployed-by-reason',
  title: 'Unemployed Applicants by Reason',
  group: 'applicants',
  orientation: 'landscape',
  async generate(filters): Promise<ReportResult> {
    const rows = await pesoReportService.unemployedByReason(filters)
    const areas = rows.map((row) => ({ area: row.area ?? '' }))
    const areaLabel = townAreaLabel(filters.municipality, areas)

    return {
      columns: [
        { key: 'area', label: areaLabel, align: 'left' },
        ...REASONS.map((reason) => ({ key: reason.key, label: reason.label, format: 'number' as const })),
        { key: 'total', label: 'Total', format: 'number' },
      ],
      rows: rows.map((row) => ({ ...row })),
      totals: totalsRow(rows, 'area', [...REASONS.map((reason) => reason.key), 'total']),
      analysis: buildComparisonAnalysis(
        rows.map((row) => ({ area: row.area ?? '', a: row.fresh_graduate, b: row.total - row.fresh_graduate, total: row.total })),
        {
          areaLabel,
          a: { label: 'Fresh graduates' },
          b: { label: 'Other reasons' },
          focus: 'a',
          focusNoun: 'unemployed fresh graduates',
          highestRate: 'Highest share of fresh graduates',
          lowestRate: 'Lowest share of fresh graduates',
          countNoun: 'unemployed applicants',
        }
      ),
      notes: [
        'Counts applicants registered in the period as unemployed, or with no employment status.',
        ...otherTownNotes(areas),
      ],
    }
  },
}
