import { otherTownNotes, townAreaLabel } from '@/helpers/peso/reports/otherTownRows'
import { pesoReportService } from '@/services/peso/pesoReportService'
import { buildComparisonAnalysis } from '@/helpers/peso/reportAnalysisHelper'
import type { ReportDefinition, ReportResult } from '@/types/peso/reports'

/**
 * Applicants by Sex: applicants registered in the period, male and female. The whole province is counted per
 * municipality, one town per barangay (applicants.report_applicants_by_sex, migration 167).
 */
export const applicantsBySexReport: ReportDefinition = {
  id: 'applicants-by-sex',
  title: 'Applicants by Sex',
  group: 'applicants',
  async generate(filters): Promise<ReportResult> {
    const rows = await pesoReportService.applicantsBySex(filters)
    const sum = (key: 'male' | 'female' | 'unspecified' | 'total') => rows.reduce((total, row) => total + row[key], 0)
    const unspecified = sum('unspecified')
    const areaLabel = townAreaLabel(filters.municipality, rows)

    return {
      columns: [
        { key: 'area', label: areaLabel, align: 'left' },
        { key: 'male', label: 'Male', format: 'number' },
        { key: 'female', label: 'Female', format: 'number' },
        { key: 'total', label: 'Total', format: 'number' },
      ],
      rows: rows.map((row) => ({ area: row.area, male: row.male, female: row.female, total: row.total })),
      totals: rows.length ? { area: 'Total', male: sum('male'), female: sum('female'), total: sum('total') } : null,
      analysis: buildComparisonAnalysis(
        rows.map((row) => ({ area: row.area, a: row.male, b: row.female, total: row.total })),
        {
          areaLabel,
          a: { label: 'Male' },
          b: { label: 'Female' },
          focus: 'b',
          focusNoun: 'female applicants',
          highestRate: 'Highest share of female applicants',
          lowestRate: 'Lowest share of female applicants',
        }
      ),
      notes: [
        'Applicants are counted on the date they were registered in the system.',
        ...otherTownNotes(rows),
        ...(unspecified
          ? [`${unspecified.toLocaleString('en-PH')} applicant${unspecified === 1 ? ' has' : 's have'} no sex recorded and ${unspecified === 1 ? 'is' : 'are'} counted in Total only.`]
          : []),
      ],
    }
  },
}
