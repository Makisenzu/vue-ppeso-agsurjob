import { otherTownNotes, townAreaLabel } from '@/helpers/peso/reports/otherTownRows'
import { countPhrase, totalsRow } from '@/helpers/peso/reports/reportTotals'
import { pesoReportService } from '@/services/peso/pesoReportService'
import { buildComparisonAnalysis } from '@/helpers/peso/reportAnalysisHelper'
import type { ReportDefinition, ReportResult } from '@/types/peso/reports'

const DURATIONS = [
  { key: 'under_1', label: 'Under 1 Month' },
  { key: 'months_1_3', label: '1–3 Months' },
  { key: 'months_4_6', label: '4–6 Months' },
  { key: 'months_7_11', label: '7–11 Months' },
  { key: 'year_up', label: '1 Year or More' },
] as const

/**
 * Unemployed Applicants by Job Search Duration: unemployed applicants registered in the period, by how many
 * months they had been looking for work (applicants.report_unemployed_by_duration, migration 180).
 */
export const unemployedByDurationReport: ReportDefinition = {
  id: 'unemployed-by-duration',
  title: 'Unemployed Applicants by Job Search Duration',
  group: 'applicants',
  orientation: 'landscape',
  async generate(filters): Promise<ReportResult> {
    const rows = await pesoReportService.unemployedByDuration(filters)
    const areas = rows.map((row) => ({ area: row.area ?? '' }))
    const areaLabel = townAreaLabel(filters.municipality, areas)
    const totals = totalsRow(rows, 'area', [...DURATIONS.map((duration) => duration.key), 'unspecified', 'total'])
    const unspecified = Number(totals?.unspecified ?? 0)

    return {
      columns: [
        { key: 'area', label: areaLabel, align: 'left' },
        ...DURATIONS.map((duration) => ({ key: duration.key, label: duration.label, format: 'number' as const })),
        { key: 'total', label: 'Total', format: 'number' },
      ],
      rows: rows.map((row) => ({ ...row })),
      totals,
      analysis: buildComparisonAnalysis(
        rows.map((row) => ({
          area: row.area ?? '',
          a: row.under_1 + row.months_1_3 + row.months_4_6 + row.months_7_11,
          b: row.year_up,
          total: row.total,
        })),
        {
          areaLabel,
          a: { label: 'Under a year' },
          b: { label: 'A year or more' },
          focus: 'b',
          focusNoun: 'long-term jobseekers',
          highestRate: 'Highest share looking a year or more',
          lowestRate: 'Lowest share looking a year or more',
          countNoun: 'unemployed applicants',
        }
      ),
      notes: [
        'Duration is the months looking for work stated on the NSRP form when the applicant registered.',
        ...otherTownNotes(areas),
        ...(unspecified
          ? [`${countPhrase(unspecified, 'applicant did', 'applicants did')} not state how long they had been looking and are counted in Total only.`]
          : []),
      ],
    }
  },
}
