import { pesoReportService } from '@/services/peso/pesoReportService'
import type { ReportDefinition, ReportResult } from '@/types/peso/reports'

/** The RPC's row limit */
const MAX_LOCATIONS = 500

/**
 * Preferred Work Locations: the cities, municipalities and countries applicants registered in the period want to
 * work in, most chosen first (applicants.report_preferred_work_locations, migration 193).
 */
export const preferredWorkLocationsReport: ReportDefinition = {
  id: 'preferred-work-locations',
  title: 'Preferred Work Locations',
  group: 'applicants',
  async generate(filters): Promise<ReportResult> {
    const rows = await pesoReportService.preferredWorkLocations(filters)

    return {
      columns: [
        { key: 'location', label: 'Location', align: 'left' },
        { key: 'scope', label: 'Local / Overseas' },
        { key: 'jobseekers', label: 'Applicants', format: 'number' },
        { key: 'unemployed', label: 'Unemployed', format: 'number' },
      ],
      rows: rows.map((row) => ({ ...row })),
      notes: [
        'An applicant can choose more than one location.',
        ...(rows.length === MAX_LOCATIONS ? [`Only the ${MAX_LOCATIONS} locations chosen most often are listed.`] : []),
      ],
    }
  },
}
