/** PESO Reports (Provincial and Municipal): the catalog of reports the system can generate */

export type ReportAudience = 'provincial_peso' | 'municipal_peso'

/** What the user picked on the generate page; dates are ISO (YYYY-MM-DD) */
export interface ReportFilters {
  dateFrom: string
  dateTo: string
  /** The town the report covers. Null = whole province (Provincial PESO only); a Municipal PESO always gets its own town */
  municipality: string | null
}

export type ReportCellValue = string | number | null

export interface ReportColumn {
  key: string
  label: string
  /** Defaults to center (headers and cells together); use 'left' for a name / label column */
  align?: 'left' | 'center' | 'right'
  /** How the value is shown on screen and in the PDF; Excel keeps numbers as numbers */
  format?: 'text' | 'number' | 'percent' | 'date'
}

export interface ReportResult {
  columns: ReportColumn[]
  rows: Record<string, ReportCellValue>[]
  /** Optional last row (e.g. "Total"), keyed like the rows */
  totals?: Record<string, ReportCellValue> | null
  /** Lines printed under the table (sources, definitions) */
  notes?: string[]
}

export interface ReportDefinition {
  /** URL slug, unique: /provincial-peso/reports/<id> */
  id: string
  title: string
  description: string
  /** Groups the catalog, e.g. 'Employment Facilitation', 'Programs' */
  category: string
  /** Who can generate it; both PESOs when left out */
  audience?: ReportAudience[]
  /** Hides the date range when the report is a snapshot of today; true when left out */
  usesDateRange?: boolean
  /** PDF page orientation; portrait when left out */
  orientation?: 'portrait' | 'landscape'
  /**
   * Builds the report. Aggregate in SQL (a summary RPC that returns the finished rows), never by downloading
   * records into the browser (CLAUDE.md, province-wide scale). The RPC's RLS still limits a Municipal PESO
   * to its own town; `filters.municipality` is only what the user asked for.
   */
  generate: (filters: ReportFilters) => Promise<ReportResult>
}

/** Header lines printed on the screen preview, the Excel sheet and the PDF */
export interface ReportHeading {
  title: string
  office: string
  coverage: string
  period: string | null
  generatedAt: string
}
