import { otherTownNotes, townAreaLabel } from '@/helpers/peso/reports/otherTownRows'
import { countPhrase, totalsRow } from '@/helpers/peso/reports/reportTotals'
import { pesoReportService } from '@/services/peso/pesoReportService'
import { buildComparisonAnalysis } from '@/helpers/peso/reportAnalysisHelper'
import type { ReportDefinition, ReportResult } from '@/types/peso/reports'

const LEVELS = [
  { key: 'elementary', label: 'Elementary' },
  { key: 'secondary', label: 'High School' },
  { key: 'senior_high', label: 'Senior High' },
  { key: 'tech_voc', label: 'Tech-Voc' },
  { key: 'college', label: 'College' },
  { key: 'post_graduate', label: 'Post-Graduate' },
] as const

/**
 * Applicants by Educational Attainment: applicants registered in the period, by the highest level on their
 * NSRP form (applicants.report_applicants_by_education, migration 180).
 */
export const applicantsByEducationReport: ReportDefinition = {
  id: 'applicants-by-education',
  title: 'Applicants by Educational Attainment',
  group: 'applicants',
  orientation: 'landscape',
  async generate(filters): Promise<ReportResult> {
    const rows = await pesoReportService.applicantsByEducation(filters)
    const areas = rows.map((row) => ({ area: row.area ?? '' }))
    const areaLabel = townAreaLabel(filters.municipality, areas)
    const totals = totalsRow(rows, 'area', [...LEVELS.map((level) => level.key), 'unspecified', 'total'])
    const unspecified = Number(totals?.unspecified ?? 0)

    return {
      columns: [
        { key: 'area', label: areaLabel, align: 'left' },
        ...LEVELS.map((level) => ({ key: level.key, label: level.label, format: 'number' as const })),
        { key: 'total', label: 'Total', format: 'number' },
      ],
      rows: rows.map((row) => ({ ...row })),
      totals,
      analysis: buildComparisonAnalysis(
        rows.map((row) => ({
          area: row.area ?? '',
          a: row.college + row.post_graduate,
          b: row.elementary + row.secondary + row.senior_high + row.tech_voc,
          total: row.total,
        })),
        {
          areaLabel,
          a: { label: 'College and above' },
          b: { label: 'Below college' },
          focus: 'a',
          focusNoun: 'college-level applicants',
          highestRate: 'Highest share with college',
          lowestRate: 'Lowest share with college',
        }
      ),
      notes: [
        'Each applicant is counted once, at the highest level on their NSRP form, finished or not.',
        ...otherTownNotes(areas),
        ...(unspecified
          ? [`${countPhrase(unspecified, 'applicant has', 'applicants have')} no education recorded and are counted in Total only.`]
          : []),
      ],
    }
  },
}
