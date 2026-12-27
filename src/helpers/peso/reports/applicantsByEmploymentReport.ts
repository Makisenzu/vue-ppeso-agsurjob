import { otherTownNotes, townAreaLabel } from '@/helpers/peso/reports/otherTownRows'
import { percentOf } from '@/helpers/peso/reports/reportTotals'
import { pesoReportService } from '@/services/peso/pesoReportService'
import { buildComparisonAnalysis, formatShare } from '@/helpers/peso/reportAnalysisHelper'
import { UNDEREMPLOYMENT_REASON_OPTIONS, UNDEREMPLOYMENT_WANT_OPTIONS } from '@/helpers/applicant/underemploymentHelper'
import type { ReportAnalysis, ReportDefinition, ReportResult, ReportSection } from '@/types/peso/reports'

/** How many underemployed applicants gave each answer, most first; every choice is listed, even at 0 */
function answersSection(title: string, options: readonly string[], counts: Map<string, number>, underemployed: number): ReportSection {
  return {
    title,
    columns: [
      { key: 'answer', label: 'Answer', align: 'left' },
      { key: 'applicants', label: 'Applicants', format: 'number' },
      { key: 'share', label: 'Share', format: 'percent' },
    ],
    rows: options
      .map((answer) => ({ answer, applicants: counts.get(answer) ?? 0 }))
      .sort((a, b) => b.applicants - a.applicants)
      .map((row) => ({ ...row, share: percentOf(row.applicants, underemployed) })),
  }
}

const count = (value: number) => value.toLocaleString('en-PH')

function withUnderemployed(analysis: ReportAnalysis | null, underemployed: number, employed: number): ReportAnalysis | null {
  if (!analysis || !employed) return analysis
  return {
    ...analysis,
    highlights: [
      ...analysis.highlights,
      { label: 'Underemployed', value: formatShare(underemployed, employed), detail: `${count(underemployed)} of ${count(employed)} employed` },
    ],
  }
}

/**
 * Applicants by Employment Status: applicants registered in the period, employed and unemployed, and what the
 * underemployed ones want and why. The whole
 * province is counted per municipality, one town per barangay (applicants.report_applicants_by_employment and
 * report_underemployment_answers, 193).
 */
export const applicantsByEmploymentReport: ReportDefinition = {
  id: 'applicants-by-employment',
  title: 'Applicants by Employment Status',
  group: 'applicants',
  async generate(filters): Promise<ReportResult> {
    const [rows, answers] = await Promise.all([
      pesoReportService.applicantsByEmployment(filters),
      pesoReportService.underemploymentAnswers(filters),
    ])
    const sum = (key: 'employed' | 'underemployed' | 'unemployed' | 'total') => rows.reduce((total, row) => total + row[key], 0)
    const areaLabel = townAreaLabel(filters.municipality, rows)
    const underemployed = sum('underemployed')
    const countsOf = (question: string) =>
      new Map(answers.filter((row) => row.question === question).map((row) => [row.answer ?? '', row.applicants]))

    return {
      columns: [
        { key: 'area', label: areaLabel, align: 'left' },
        { key: 'employed', label: 'Employed', format: 'number' },
        { key: 'underemployed', label: 'Underemployed', format: 'number' },
        { key: 'unemployed', label: 'Unemployed', format: 'number' },
        { key: 'total', label: 'Total', format: 'number' },
      ],
      rows: rows.map((row) => ({ ...row })),
      totals: rows.length ? { area: 'Total', employed: sum('employed'), underemployed, unemployed: sum('unemployed'), total: sum('total') } : null,
      sections: underemployed
        ? [
            answersSection('What Underemployed Applicants Want', UNDEREMPLOYMENT_WANT_OPTIONS, countsOf('want'), underemployed),
            answersSection('Why They Are Underemployed', UNDEREMPLOYMENT_REASON_OPTIONS, countsOf('reason'), underemployed),
          ]
        : [],
      analysis: withUnderemployed(buildComparisonAnalysis(
        rows.map((row) => ({ area: row.area, a: row.employed, b: row.unemployed, total: row.total })),
        {
          areaLabel,
          a: { label: 'Employed' },
          b: { label: 'Unemployed' },
          focus: 'b',
          focusNoun: 'unemployed applicants',
          highestRate: 'Highest unemployment rate',
          lowestRate: 'Lowest unemployment rate',
        }
      ), underemployed, sum('employed')),
      notes: [
        ...otherTownNotes(rows),
        'Employed includes the self-employed. No employment status counts as unemployed.',
        'Underemployed applicants are employed ones who said so, and are also counted under Employed.',
        ...(underemployed ? ['An underemployed applicant can give more than one answer.'] : []),
      ],
    }
  },
}
