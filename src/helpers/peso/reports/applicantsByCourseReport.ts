import { buildComparisonAnalysis } from '@/helpers/peso/reportAnalysisHelper'
import { countPhrase, totalsRow } from '@/helpers/peso/reports/reportTotals'
import { pesoReportService } from '@/services/peso/pesoReportService'
import type { ReportAnalysis, ReportDefinition, ReportResult } from '@/types/peso/reports'

/** The chart shows the largest courses only; the table lists them all */
const CHART_COURSES = 20

/** "Bachelor of Science in Criminology" → "BS Criminology", so the chart's labels differ where they can be read */
const shortCourse = (course: string) =>
  course
    .replace(/^Bachelor of Science in /i, 'BS ')
    .replace(/^Bachelor of Arts in /i, 'AB ')
    .replace(/ major in /i, ' - ')

function withChartCourses(analysis: ReportAnalysis | null): ReportAnalysis | null {
  if (!analysis) return null
  return {
    ...analysis,
    bars: analysis.bars.slice(0, CHART_COURSES).map((bar) => ({ ...bar, area: shortCourse(bar.area) })),
    chartTitle: analysis.bars.length > CHART_COURSES ? `Top ${CHART_COURSES} courses` : analysis.chartTitle,
  }
}

/**
 * Applicants by Course: applicants registered in the period, each counted once under the course of their
 * highest education level (applicants.report_applicants_by_course, migration 189).
 */
export const applicantsByCourseReport: ReportDefinition = {
  id: 'applicants-by-course',
  title: 'Applicants by Course',
  group: 'applicants',
  async generate(filters): Promise<ReportResult> {
    const all = await pesoReportService.applicantsByCourse(filters)
    const rows = all.flatMap((row) => (row.course === null ? [] : [{ ...row, course: row.course }]))
    const withoutCourse = all.find((row) => row.course === null)?.total ?? 0

    return {
      columns: [
        { key: 'course', label: 'Course', align: 'left' },
        { key: 'employed', label: 'Employed', format: 'number' },
        { key: 'unemployed', label: 'Unemployed', format: 'number' },
        { key: 'total', label: 'Total', format: 'number' },
      ],
      rows,
      totals: totalsRow(rows, 'course', ['employed', 'unemployed', 'total']),
      analysis: withChartCourses(
        buildComparisonAnalysis(
          rows.map((row) => ({ area: row.course, a: row.employed, b: row.unemployed, total: row.total })),
          {
            areaLabel: 'Course',
            a: { label: 'Employed' },
            b: { label: 'Unemployed' },
            focus: 'b',
            focusNoun: 'unemployed applicants',
            highestRate: 'Highest unemployment rate',
            lowestRate: 'Lowest unemployment rate',
          }
        )
      ),
      notes: [
        'Each applicant is counted once, under the course or strand of their highest education level.',
        ...(withoutCourse
          ? [`${countPhrase(withoutCourse, 'applicant has', 'applicants have')} no course at that level and ${withoutCourse === 1 ? 'is' : 'are'} not counted.`]
          : []),
      ],
    }
  },
}
