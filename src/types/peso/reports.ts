/** PESO Reports (Provincial and Municipal): the catalog of reports the system can generate */

export type ReportAudience = 'provincial_peso' | 'municipal_peso'

/** The catalog's tables: one per kind of record a report counts. Add an id here and a row in REPORT_GROUPS */
export type ReportGroupId = 'applicants' | 'employers' | 'placement'

export interface ReportGroup {
  id: ReportGroupId
  title: string
  /** Shown in the group's table while it has no report */
  emptyText: string
}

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

export interface ReportTableData {
  columns: ReportColumn[]
  rows: Record<string, ReportCellValue>[]
  /** Optional last row (e.g. "Total"), keyed like the rows */
  totals?: Record<string, ReportCellValue> | null
}

/** A smaller table under the main one, with its own title and columns (no more columns than the main table) */
export interface ReportSection extends ReportTableData {
  title: string
}

export interface ReportResult extends ReportTableData {
  sections?: ReportSection[]
  /** Lines printed under the table (sources, definitions) */
  notes?: string[]
  /** Percentages, findings and a bar chart of two compared counts (e.g. employed vs unemployed) */
  analysis?: ReportAnalysis | null
}

/** One of the two compared series; `a` is drawn blue, `b` orange (--chart-report-a / -b) */
export interface ReportSeries {
  key: 'a' | 'b'
  label: string
}

/** A headline number: "Unemployed · 62.4% · 1,204 of 1,930" */
export interface ReportHighlight {
  label: string
  value: string
  detail: string
}

/** One bar group of the chart: an area (municipality / barangay) and its two counts */
export interface ReportBar {
  area: string
  a: number
  b: number
  total: number
}

export interface ReportAnalysis {
  series: [ReportSeries, ReportSeries]
  /** The total, then the two series; any after those have no color in the chart */
  highlights: ReportHighlight[]
  /** Short plain sentences, most important first */
  findings: string[]
  bars: ReportBar[]
  /** What one bar group is, e.g. 'Municipality' */
  areaLabel: string
  /** The chart's caption, e.g. 'Applicants per municipality' */
  chartTitle: string
}

export interface ReportDefinition {
  /** URL slug, unique: /provincial-peso/reports/<id> */
  id: string
  title: string
  /** The catalog table it is listed in (REPORT_GROUPS) */
  group: ReportGroupId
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

/** The office that downloads the report, for its letterhead */
export interface ReportOffice {
  /** The Municipal PESO's town; null for Provincial PESO */
  municipality: string | null
  /** The town's logo (Site Contents); null when it has none */
  logoUrl: string | null
}

/** Header lines printed on the screen preview, the Excel sheet and the PDF */
export interface ReportHeading {
  title: string
  /** The one town a Provincial PESO's report covers; null when it covers all of the office's own area */
  coverage: string | null
  /** "December 1, 2026 to December 27, 2026", or "As of ..." for a snapshot of today */
  period: string
}
