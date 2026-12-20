import { otherTownNotes, townAreaLabel } from '@/helpers/peso/reports/otherTownRows'
import { countPhrase, totalsRow } from '@/helpers/peso/reports/reportTotals'
import { pesoReportService } from '@/services/peso/pesoReportService'
import { buildComparisonAnalysis } from '@/helpers/peso/reportAnalysisHelper'
import type { ReportDefinition, ReportResult } from '@/types/peso/reports'

const BANDS = [
  { key: 'age_15_24', label: '15–24' },
  { key: 'age_25_34', label: '25–34' },
  { key: 'age_35_44', label: '35–44' },
  { key: 'age_45_54', label: '45–54' },
  { key: 'age_55_64', label: '55–64' },
  { key: 'age_65_up', label: '65+' },
] as const

/**
 * Applicants by Age Group: applicants registered in the period, by their age on the day they registered
 * (applicants.report_applicants_by_age, migration 180).
 */
export const applicantsByAgeReport: ReportDefinition = {
  id: 'applicants-by-age',
  title: 'Applicants by Age Group',
  group: 'applicants',
  orientation: 'landscape',
  async generate(filters): Promise<ReportResult> {
    const rows = await pesoReportService.applicantsByAge(filters)
    const areaLabel = townAreaLabel(filters.municipality, rows.map((row) => ({ area: row.area ?? '' })))
    const totals = totalsRow(rows, 'area', [...BANDS.map((band) => band.key), 'unspecified', 'total'])
    const unspecified = Number(totals?.unspecified ?? 0)

    return {
      columns: [
        { key: 'area', label: areaLabel, align: 'left' },
        ...BANDS.map((band) => ({ key: band.key, label: band.label, format: 'number' as const })),
        { key: 'total', label: 'Total', format: 'number' },
      ],
      rows: rows.map((row) => ({ ...row })),
      totals,
      analysis: buildComparisonAnalysis(
        rows.map((row) => ({
          area: row.area ?? '',
          a: row.age_15_24,
          b: row.age_25_34 + row.age_35_44 + row.age_45_54 + row.age_55_64 + row.age_65_up,
          total: row.total,
        })),
        {
          areaLabel,
          a: { label: 'Youth (15–24)' },
          b: { label: '25 and older' },
          focus: 'a',
          focusNoun: 'youth applicants',
          highestRate: 'Highest share of youth',
          lowestRate: 'Lowest share of youth',
        }
      ),
      notes: [
        'Age is counted on the day the applicant was registered.',
        ...otherTownNotes(rows.map((row) => ({ area: row.area ?? '' }))),
        ...(unspecified
          ? [`${countPhrase(unspecified, 'applicant has', 'applicants have')} no birthdate or are under 15, and are counted in Total only.`]
          : []),
      ],
    }
  },
}
