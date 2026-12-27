import type { ReportCellValue, ReportColumn, ReportHeading } from '@/types/peso/reports'
import { formatDisplayDate } from '@/helpers/common/dateFormatHelper'

/** A failed load (a new deploy replaced the files, or the dev server's cache was rebuilding) is not a server problem */
export const REPORT_LOAD_FAILED = "The download couldn't start. Refresh the page and try again."

/** The lines under a report's title: the town (when the letterhead doesn't already say it) and the period */
export function headingLines(heading: ReportHeading): string[] {
  return [heading.coverage, heading.period].filter((line): line is string => !!line)
}

/** A cell as shown on screen and in the PDF: numbers grouped, percents with %, dates MM/DD/YYYY */
export function formatReportCell(value: ReportCellValue | undefined, column: ReportColumn): string {
  if (value === null || value === undefined || value === '') return '—'
  switch (column.format) {
    case 'number':
      return typeof value === 'number' ? value.toLocaleString('en-PH') : String(value)
    case 'percent':
      return typeof value === 'number' ? `${value.toLocaleString('en-PH', { maximumFractionDigits: 1 })}%` : String(value)
    case 'date':
      return formatDisplayDate(String(value), String(value))
    default:
      return String(value)
  }
}

/** The text-align class of a column, the same for its header and cells */
export function reportAlignClass(column: ReportColumn): string {
  const align = column.align ?? 'center'
  return align === 'left' ? 'text-left' : align === 'right' ? 'text-right' : 'text-center'
}

/** File name without extension: report id and period, e.g. "jobseekers-by-municipality_2026-12-01_2026-12-14" */
export function reportFileName(id: string, dateFrom: string | null, dateTo: string | null): string {
  return [id, dateFrom, dateTo].filter(Boolean).join('_')
}
