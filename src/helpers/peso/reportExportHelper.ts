import type { ReportCellValue, ReportColumn, ReportHeading, ReportResult } from '@/types/peso/reports'
import { formatDisplayDate } from '@/helpers/common/dateFormatHelper'

// SheetJS (~900 KB) and jsPDF load only when a report is downloaded, not with the Reports page. A failed load
// (a new deploy replaced the files, or the dev server's cache was rebuilding) is not a server problem: say so.
const LOAD_FAILED = "The download couldn't start. Refresh the page and try again."
const loadXlsx = () =>
  import('xlsx').catch(() => {
    throw new Error(LOAD_FAILED)
  })
const loadJsPdf = async () => {
  try {
    return (await import('jspdf')).jsPDF
  } catch {
    throw new Error(LOAD_FAILED)
  }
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

function headingLines(heading: ReportHeading): string[] {
  return [
    heading.coverage,
    ...(heading.period ? [`Period: ${heading.period}`] : []),
    `Generated: ${heading.generatedAt}`,
  ]
}

/** Excel: the heading lines, a blank row, then the table; numbers stay numbers so they can be summed */
export async function downloadReportExcel(heading: ReportHeading, result: ReportResult, fileName: string) {
  const XLSX = await loadXlsx()
  const excelCell = (value: ReportCellValue | undefined, column: ReportColumn) =>
    column.format === 'date' && value ? formatDisplayDate(String(value), String(value)) : (value ?? '')

  const aoa: (string | number)[][] = [
    [heading.title],
    ...headingLines(heading).map((line) => [line]),
    [],
    result.columns.map((column) => column.label),
    ...result.rows.map((row) => result.columns.map((column) => excelCell(row[column.key], column))),
  ]
  if (result.totals) aoa.push(result.columns.map((column) => excelCell(result.totals?.[column.key], column)))
  if (result.notes?.length) aoa.push([], ...result.notes.map((note) => [note]))

  const sheet = XLSX.utils.aoa_to_sheet(aoa)
  sheet['!cols'] = result.columns.map((column) => ({
    wch: Math.min(
      48,
      Math.max(column.label.length, ...result.rows.map((row) => String(row[column.key] ?? '').length)) + 2
    ),
  }))
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, sheet, 'Report')
  XLSX.writeFile(workbook, `${fileName}.xlsx`)
}

/** PDF: A4 table with the heading on page 1, the column header repeated on every page, and page numbers */
export async function downloadReportPdf(
  heading: ReportHeading,
  result: ReportResult,
  fileName: string,
  orientation: 'portrait' | 'landscape' = 'portrait'
) {
  const JsPdf = await loadJsPdf()
  const doc = new JsPdf({ orientation, unit: 'pt', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = 36
  const tableWidth = pageWidth - margin * 2
  const rowHeight = 18
  const columnWidth = tableWidth / Math.max(result.columns.length, 1)

  let y = margin
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.text(heading.title, margin, y + 10)
  y += 26
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  for (const line of headingLines(heading)) {
    doc.text(line, margin, y)
    y += 13
  }
  y += 8

  const cellX = (index: number, column: ReportColumn) => {
    const left = margin + index * columnWidth
    const align = column.align ?? 'center'
    return align === 'left' ? left + 4 : align === 'right' ? left + columnWidth - 4 : left + columnWidth / 2
  }
  // One line per cell: cut to the column width so neighbouring cells never overlap
  const fit = (text: string) => (doc.splitTextToSize(text, columnWidth - 8) as string[])[0] ?? ''

  const drawRow = (cells: string[], options: { bold?: boolean; fill?: boolean } = {}) => {
    if (options.fill) {
      doc.setFillColor(240, 240, 240)
      doc.rect(margin, y, tableWidth, rowHeight, 'F')
    }
    doc.setFont('helvetica', options.bold ? 'bold' : 'normal')
    result.columns.forEach((column, index) => {
      doc.text(fit(cells[index] ?? ''), cellX(index, column), y + 12, { align: column.align ?? 'center' })
    })
    doc.setDrawColor(210, 210, 210)
    doc.line(margin, y + rowHeight, margin + tableWidth, y + rowHeight)
    y += rowHeight
  }
  const drawHeader = () => drawRow(result.columns.map((column) => column.label), { bold: true, fill: true })

  doc.setFontSize(8)
  drawHeader()
  const bodyRows = result.rows.map((row) => result.columns.map((column) => formatReportCell(row[column.key], column)))
  const totalsRow = result.totals ? result.columns.map((column) => formatReportCell(result.totals?.[column.key], column)) : null

  for (const [index, cells] of [...bodyRows, ...(totalsRow ? [totalsRow] : [])].entries()) {
    if (y + rowHeight > pageHeight - margin - 14) {
      doc.addPage()
      y = margin
      drawHeader()
    }
    drawRow(cells, { bold: totalsRow !== null && index === bodyRows.length })
  }

  if (result.notes?.length) {
    y += 10
    doc.setFont('helvetica', 'italic')
    for (const note of result.notes) {
      for (const line of doc.splitTextToSize(note, tableWidth) as string[]) {
        if (y > pageHeight - margin - 14) {
          doc.addPage()
          y = margin
        }
        doc.text(line, margin, y)
        y += 11
      }
    }
  }

  const pages = doc.getNumberOfPages()
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page)
    doc.text(`Page ${page} of ${pages}`, pageWidth - margin, pageHeight - margin / 2, { align: 'right' })
  }

  doc.save(`${fileName}.pdf`)
}
