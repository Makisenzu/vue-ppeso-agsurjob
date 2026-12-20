import { otherTownNotes, townAreaLabel } from '@/helpers/peso/reports/otherTownRows'
import { totalsRow } from '@/helpers/peso/reports/reportTotals'
import { pesoReportService } from '@/services/peso/pesoReportService'
import type { ReportDefinition, ReportResult } from '@/types/peso/reports'

/**
 * Applicants from Vulnerable Sectors: applicants registered in the period who are PWD, 4Ps beneficiaries,
 * OFWs or former OFWs (applicants.report_applicants_by_sector, migration 180).
 */
export const applicantsBySectorReport: ReportDefinition = {
  id: 'applicants-by-sector',
  title: 'Applicants from Vulnerable Sectors',
  group: 'applicants',
  async generate(filters): Promise<ReportResult> {
    const rows = await pesoReportService.applicantsBySector(filters)
    const areas = rows.map((row) => ({ area: row.area ?? '' }))

    return {
      columns: [
        { key: 'area', label: townAreaLabel(filters.municipality, areas), align: 'left' },
        { key: 'pwd', label: 'PWD', format: 'number' },
        { key: 'four_ps', label: '4Ps', format: 'number' },
        { key: 'ofw', label: 'OFW', format: 'number' },
        { key: 'former_ofw', label: 'Former OFW', format: 'number' },
        { key: 'total', label: 'All Applicants', format: 'number' },
      ],
      rows: rows.map((row) => ({ ...row })),
      totals: totalsRow(rows, 'area', ['pwd', 'four_ps', 'ofw', 'former_ofw', 'total']),
      notes: [
        'An applicant can belong to more than one sector, so the sectors don’t add up to All Applicants.',
        ...otherTownNotes(areas),
      ],
    }
  },
}
