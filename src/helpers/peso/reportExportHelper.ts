import type { ReportCellValue, ReportColumn, ReportHeading, ReportResult } from '@/types/peso/reports'
import { formatDisplayDate } from '@/helpers/common/dateFormatHelper'
import { countAxis, formatShare } from '@/helpers/peso/reportAnalysisHelper'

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

  // Second sheet: the headline shares, the findings, and the chart's numbers (SheetJS can't draw charts)
  const analysis = result.analysis
  if (analysis) {
    const [a, b] = analysis.series
    const analysisSheet = XLSX.utils.aoa_to_sheet([
      [`${heading.title}: Analysis`],
      [],
      ...analysis.highlights.map((item) => [item.label, item.value, item.detail]),
      [],
      ['Findings'],
      ...analysis.findings.map((finding) => [finding]),
      [],
      [analysis.areaLabel, a.label, b.label, 'Total', `${a.label} %`, `${b.label} %`],
      ...analysis.bars.map((bar) => [bar.area, bar.a, bar.b, bar.total, formatShare(bar.a, bar.total), formatShare(bar.b, bar.total)]),
    ])
    analysisSheet['!cols'] = [{ wch: 36 }, { wch: 14 }, { wch: 14 }, { wch: 10 }, { wch: 14 }, { wch: 14 }]
    XLSX.utils.book_append_sheet(workbook, analysisSheet, 'Analysis')
  }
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

  // Start a new page when the next `needed` points don't fit above the page number
  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - margin - 14) {
      doc.addPage()
      y = margin
    }
  }

  if (result.analysis) {
    drawPdfAnalysis(doc, result.analysis, { margin, width: tableWidth, get: () => y, set: (value) => (y = value), ensureSpace })
    y += 14
  }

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

// Series colors of the light theme (--chart-report-a / -b): blue and orange
const SERIES_RGB: Record<'a' | 'b', [number, number, number]> = { a: [37, 125, 224], b: [244, 114, 48] }

interface PdfCursor {
  margin: number
  width: number
  get: () => number
  set: (y: number) => void
  ensureSpace: (needed: number) => void
}

/** PDF: the headline shares, the findings, and the horizontal grouped bar chart, above the table */
function drawPdfAnalysis(doc: import('jspdf').jsPDF, analysis: NonNullable<ReportResult['analysis']>, cursor: PdfCursor) {
  const { margin, width, ensureSpace } = cursor
  let y = cursor.get()
  const sync = () => cursor.set(y)
  const reserve = (needed: number) => {
    sync()
    ensureSpace(needed)
    y = cursor.get()
  }

  reserve(40)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.text('Analysis', margin, y + 4)
  y += 18
  doc.setFontSize(9)
  for (const item of analysis.highlights) {
    reserve(12)
    const headline = `${item.label}: ${item.value}`
    doc.setFont('helvetica', 'bold')
    doc.text(headline, margin, y)
    // Measured in bold, before switching back, so the detail starts after the bold text
    const headlineWidth = doc.getTextWidth(headline)
    doc.setFont('helvetica', 'normal')
    doc.text(`(${item.detail})`, margin + headlineWidth + 4, y)
    y += 12
  }
  y += 4
  for (const finding of analysis.findings) {
    for (const [index, line] of (doc.splitTextToSize(finding, width - 10) as string[]).entries()) {
      reserve(11)
      doc.text(index === 0 ? '•' : '', margin, y)
      doc.text(line, margin + 10, y)
      y += 11
    }
  }
  y += 12

  // Chart: an area label column, then two bars per area on one count axis from zero
  const labelWidth = 110
  const plotLeft = margin + labelWidth
  const plotWidth = width - labelWidth - 12
  const axis = countAxis(Math.max(0, ...analysis.bars.flatMap((bar) => [bar.a, bar.b])))
  const xOf = (value: number) => plotLeft + (value / axis.max) * plotWidth
  const barHeight = 5
  const groupHeight = barHeight * 2 + 1 + 7

  reserve(30)
  doc.setFont('helvetica', 'bold')
  doc.text(`Applicants per ${analysis.areaLabel.toLowerCase()}`, margin, y)
  doc.setFont('helvetica', 'normal')
  let legendX = margin + width
  for (const series of [...analysis.series].reverse()) {
    legendX -= doc.getTextWidth(series.label)
    doc.text(series.label, legendX, y)
    legendX -= 10
    doc.setFillColor(...SERIES_RGB[series.key])
    doc.rect(legendX, y - 6, 7, 7, 'F')
    legendX -= 14
  }
  y += 10

  doc.setFontSize(8)
  for (const bar of analysis.bars) {
    reserve(groupHeight)
    doc.setDrawColor(225, 225, 225)
    for (const tick of axis.ticks) doc.line(xOf(tick), y, xOf(tick), y + groupHeight)
    doc.setTextColor(90, 90, 90)
    doc.text((doc.splitTextToSize(bar.area, labelWidth - 8) as string[])[0] ?? '', margin, y + barHeight + 4)
    doc.setTextColor(0, 0, 0)
    const values = [bar.a, bar.b]
    analysis.series.forEach((series, index) => {
      const length = xOf(values[index]!) - plotLeft
      if (length <= 0) return
      doc.setFillColor(...SERIES_RGB[series.key])
      doc.roundedRect(plotLeft, y + 3 + index * (barHeight + 1), length, barHeight, 1.5, 1.5, 'F')
    })
    y += groupHeight
  }

  reserve(12)
  doc.setTextColor(90, 90, 90)
  for (const [index, tick] of axis.ticks.entries()) {
    const align = index === 0 ? 'left' : index === axis.ticks.length - 1 ? 'right' : 'center'
    doc.text(tick.toLocaleString('en-PH'), xOf(tick), y + 8, { align })
  }
  doc.setTextColor(0, 0, 0)
  y += 12
  sync()
}
