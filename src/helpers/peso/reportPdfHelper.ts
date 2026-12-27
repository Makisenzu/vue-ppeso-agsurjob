import type { jsPDF } from 'jspdf'
import { countAxis } from '@/helpers/peso/reportAnalysisHelper'
import { formatReportCell, headingLines, REPORT_LOAD_FAILED } from '@/helpers/peso/reportExportHelper'
import { drawReportLetterhead, LETTERHEAD_HEIGHT, LETTERHEAD_WIDTH } from '@/helpers/peso/reportLetterheadHelper'
import type { ReportAnalysis, ReportColumn, ReportHeading, ReportOffice, ReportResult, ReportTableData } from '@/types/peso/reports'

// jsPDF loads only when a report is downloaded, not with the Reports page
const loadJsPdf = async () => {
  try {
    return (await import('jspdf')).jsPDF
  } catch {
    throw new Error(REPORT_LOAD_FAILED)
  }
}

type Rgb = [number, number, number]
const NAVY: Rgb = [31, 56, 100]
const INK: Rgb = [33, 37, 41]
const MUTED: Rgb = [100, 106, 115]
const RULE: Rgb = [214, 219, 226]
const TOTAL_FILL: Rgb = [232, 237, 245]
const STRIPE_FILL: Rgb = [248, 249, 251]
// Series colors of the light theme (--chart-report-a / -b): blue and orange
const SERIES_RGB: Record<'a' | 'b', Rgb> = { a: [37, 125, 224], b: [244, 114, 48] }

const MARGIN = 40
const FOOTER_SPACE = 24
const CELL_PADDING = 6
const LINE_HEIGHT = 11

/** The PDF's built-in font has no peso sign or minus sign */
const printable = (text: string) => text.replace(/₱/g, 'PHP ').replace(/−/g, '-')

/** Writes down the page, starting a new one when the next piece doesn't fit above the footer */
class PdfPage {
  y = MARGIN
  readonly width: number
  readonly height: number
  readonly contentWidth: number
  readonly doc: jsPDF

  constructor(doc: jsPDF) {
    this.doc = doc
    this.width = doc.internal.pageSize.getWidth()
    this.height = doc.internal.pageSize.getHeight()
    this.contentWidth = this.width - MARGIN * 2
  }

  /** True when a new page was started */
  reserve(needed: number): boolean {
    if (this.y + needed <= this.height - MARGIN - FOOTER_SPACE) return false
    this.doc.addPage()
    this.y = MARGIN
    return true
  }

  font(style: 'normal' | 'bold' | 'italic', size: number, color: Rgb = INK) {
    this.doc.setFont('helvetica', style)
    this.doc.setFontSize(size)
    this.doc.setTextColor(...color)
  }

  wrap(text: string, width: number): string[] {
    return this.doc.splitTextToSize(printable(text), width) as string[]
  }

  sectionTitle(text: string, needed: number) {
    this.reserve(needed + 20)
    this.font('bold', 10.5, NAVY)
    this.doc.text(printable(text), MARGIN, this.y + 8)
    this.y += 20
  }
}

/** PDF (A4): letterhead and title, the main shares, the table, what stands out, the chart, then the notes */
export async function downloadReportPdf(
  heading: ReportHeading,
  result: ReportResult,
  fileName: string,
  office: ReportOffice,
  orientation: 'portrait' | 'landscape' = 'portrait'
) {
  const [JsPdf, letterhead] = await Promise.all([loadJsPdf(), drawReportLetterhead(office)])
  const doc = new JsPdf({ orientation, unit: 'pt', format: 'a4' })
  const page = new PdfPage(doc)

  drawTitle(page, letterhead, heading)
  if (result.analysis) drawHighlights(page, result.analysis)
  drawTable(page, result)
  for (const section of result.sections ?? []) {
    page.y += 8
    // Kept whole: these are short
    page.sectionTitle(section.title, (section.rows.length + 1) * 21)
    drawTable(page, section)
  }
  if (result.notes?.length) drawNotes(page, result.notes)
  if (result.analysis) {
    drawFindings(page, result.analysis)
    // One bar group compares nothing: the shares on top already say it
    if (result.analysis.bars.length > 1) drawChart(page, result.analysis)
  }
  drawFooters(page, heading.title)

  doc.save(`${fileName}.pdf`)
}

function drawTitle(page: PdfPage, letterhead: HTMLCanvasElement, heading: ReportHeading) {
  const { doc } = page
  const width = Math.min(page.contentWidth, 500)
  const height = (width * LETTERHEAD_HEIGHT) / LETTERHEAD_WIDTH
  doc.addImage(letterhead, 'PNG', (page.width - width) / 2, page.y - 14, width, height, undefined, 'FAST')
  page.y += height + 12
  page.font('bold', 14)
  doc.text(printable(heading.title), page.width / 2, page.y, { align: 'center' })
  page.y += 16
  page.font('normal', 10, MUTED)
  for (const line of headingLines(heading)) {
    doc.text(printable(line), page.width / 2, page.y, { align: 'center' })
    page.y += 13
  }
  page.y += 10
}

/** The total and the two shares, side by side between two lines */
function drawHighlights(page: PdfPage, analysis: ReportAnalysis) {
  const { doc } = page
  const height = 50
  page.reserve(height + 16)
  const width = page.contentWidth / analysis.highlights.length
  doc.setDrawColor(...RULE)
  doc.setLineWidth(0.6)
  doc.rect(MARGIN, page.y, page.contentWidth, height)
  analysis.highlights.forEach((item, index) => {
    const left = MARGIN + index * width
    const center = left + width / 2
    if (index > 0) doc.line(left, page.y + 9, left, page.y + height - 9)
    page.font('bold', 15, NAVY)
    doc.text(item.value, center, page.y + 20, { align: 'center' })
    page.font('bold', 8.5)
    doc.text(printable(item.label), center, page.y + 32, { align: 'center' })
    page.font('normal', 8, MUTED)
    doc.text(printable(item.detail), center, page.y + 42, { align: 'center' })
  })
  page.y += height + 16
}

/** Each column as wide as its longest text; spare room is shared, and too much is taken from the widest */
function columnWidths(page: PdfPage, columns: ReportColumn[], cells: string[][]): number[] {
  const { doc } = page
  const widestWord = (text: string) => Math.max(0, ...text.split(/\s+/).map((word) => doc.getTextWidth(word)))
  page.font('bold', 9)
  const widths = columns.map((column, index) =>
    Math.max(
      widestWord(printable(column.label)),
      Math.min(260, Math.max(0, ...cells.map((row) => doc.getTextWidth(printable(row[index] ?? '')))))
    ) + CELL_PADDING * 2
  )
  const total = widths.reduce((sum, width) => sum + width, 0)
  if (total <= page.contentWidth) {
    const spare = (page.contentWidth - total) / widths.length
    return widths.map((width) => width + spare)
  }
  return widths.map((width) => (width * page.contentWidth) / total)
}

function drawTable(page: PdfPage, result: ReportTableData) {
  const { doc } = page
  const { columns } = result
  const body = result.rows.map((row) => columns.map((column) => formatReportCell(row[column.key], column)))
  const totals = result.totals ? columns.map((column) => formatReportCell(result.totals?.[column.key], column)) : null
  const widths = columnWidths(page, columns, totals ? [...body, totals] : body)
  const lefts = widths.map((_, index) => MARGIN + widths.slice(0, index).reduce((sum, width) => sum + width, 0))

  const drawRow = (cells: string[], kind: 'header' | 'body' | 'total', striped = false) => {
    const setFont = () => page.font(kind === 'body' ? 'normal' : 'bold', 9, kind === 'header' ? [255, 255, 255] : INK)
    setFont()
    // Long names wrap: nothing is cut off
    const lines = cells.map((cell, index) => page.wrap(cell, widths[index]! - CELL_PADDING * 2))
    const height = Math.max(...lines.map((cell) => cell.length)) * LINE_HEIGHT + (kind === 'body' ? 7 : 10)
    if (page.reserve(height) && kind !== 'header') {
      drawRow(columns.map((column) => column.label), 'header')
      setFont()
    }
    const fill = kind === 'header' ? NAVY : kind === 'total' ? TOTAL_FILL : striped ? STRIPE_FILL : null
    if (fill) {
      doc.setFillColor(...fill)
      doc.rect(MARGIN, page.y, page.contentWidth, height, 'F')
    }
    lines.forEach((cell, index) => {
      const align = columns[index]!.align ?? 'center'
      const x =
        align === 'left'
          ? lefts[index]! + CELL_PADDING
          : align === 'right'
            ? lefts[index]! + widths[index]! - CELL_PADDING
            : lefts[index]! + widths[index]! / 2
      const top = page.y + (height - cell.length * LINE_HEIGHT) / 2 + 8.5
      cell.forEach((line, row) => doc.text(line, x, top + row * LINE_HEIGHT, { align }))
    })
    const isTotal = kind === 'total'
    doc.setDrawColor(...(isTotal ? NAVY : RULE))
    doc.setLineWidth(isTotal ? 1 : 0.5)
    if (isTotal) doc.line(MARGIN, page.y, MARGIN + page.contentWidth, page.y)
    doc.line(MARGIN, page.y + height, MARGIN + page.contentWidth, page.y + height)
    page.y += height
  }

  // The header never sits alone at the bottom of a page
  page.reserve(60)
  drawRow(columns.map((column) => column.label), 'header')
  body.forEach((cells, index) => drawRow(cells, 'body', index % 2 === 1))
  if (totals) drawRow(totals, 'total')
  page.y += 10
}

function drawNotes(page: PdfPage, notes: string[]) {
  for (const note of notes) {
    page.font('italic', 8, MUTED)
    const lines = page.wrap(note, page.contentWidth)
    page.reserve(lines.length * 10)
    page.font('italic', 8, MUTED)
    page.doc.text(lines, MARGIN, page.y + 6)
    page.y += lines.length * 10 + 1
  }
}

function drawFindings(page: PdfPage, analysis: ReportAnalysis) {
  // The first finding is the two shares, already on top
  const findings = analysis.findings.slice(1)
  if (!findings.length) return
  page.y += 14
  page.sectionTitle('Key Findings', findings.length * 13)
  for (const finding of findings) {
    page.font('normal', 9)
    const lines = page.wrap(finding, page.contentWidth - 12)
    page.reserve(lines.length * 12)
    page.font('normal', 9)
    page.doc.text('•', MARGIN + 2, page.y + 6)
    page.doc.text(lines, MARGIN + 12, page.y + 6)
    page.y += lines.length * 12 + 1
  }
}

/** Horizontal bars: an area label column, then two bars per area on one count axis from zero */
function drawChart(page: PdfPage, analysis: ReportAnalysis) {
  const { doc } = page
  const barHeight = 5
  const axisHeight = 14
  // A long list (Bayugan's 43 barangays) sits a little closer together to fit on one page
  const roomPerGroup = (page.height - MARGIN * 2 - FOOTER_SPACE - axisHeight - 22) / analysis.bars.length
  const groupHeight = Math.min(18, Math.max(14, roomPerGroup))
  // Wide enough for the longest label (course names are long), up to 40% of the page
  page.font('normal', 8)
  const longestLabel = Math.max(0, ...analysis.bars.map((bar) => doc.getTextWidth(printable(bar.area))))
  const labelWidth = Math.min(page.contentWidth * 0.4, Math.max(120, longestLabel + 10))
  const plotLeft = MARGIN + labelWidth
  const plotWidth = page.contentWidth - labelWidth - 12
  const axis = countAxis(Math.max(0, ...analysis.bars.flatMap((bar) => [bar.a, bar.b])))
  const xOf = (value: number) => plotLeft + (value / axis.max) * plotWidth

  const drawAxis = () => {
    page.font('normal', 8, MUTED)
    for (const tick of axis.ticks) doc.text(tick.toLocaleString('en-PH'), xOf(tick), page.y + 9, { align: 'center' })
    page.y += axisHeight
  }

  page.y += 14
  // Kept whole when it fits on one page
  const chartHeight = analysis.bars.length * groupHeight + axisHeight
  page.sectionTitle(analysis.chartTitle, Math.min(chartHeight, page.height - MARGIN * 2 - FOOTER_SPACE - 30))
  let legendX = MARGIN + page.contentWidth
  page.font('normal', 8.5)
  for (const series of [...analysis.series].reverse()) {
    legendX -= doc.getTextWidth(printable(series.label))
    doc.text(printable(series.label), legendX, page.y - 12)
    legendX -= 11
    doc.setFillColor(...SERIES_RGB[series.key])
    doc.rect(legendX, page.y - 18, 7, 7, 'F')
    legendX -= 14
  }

  for (const bar of analysis.bars) {
    // Each page of a long chart gets its own axis
    if (page.y + groupHeight + axisHeight > page.height - MARGIN - FOOTER_SPACE) {
      drawAxis()
      page.reserve(page.height)
    }
    doc.setDrawColor(...RULE)
    doc.setLineWidth(0.5)
    for (const tick of axis.ticks) doc.line(xOf(tick), page.y, xOf(tick), page.y + groupHeight)
    page.font('normal', 8)
    doc.text(page.wrap(bar.area, labelWidth - 8)[0] ?? '', plotLeft - 6, page.y + barHeight + 6, { align: 'right' })
    const values = [bar.a, bar.b]
    analysis.series.forEach((series, index) => {
      const length = xOf(values[index]!) - plotLeft
      if (length <= 0) return
      doc.setFillColor(...SERIES_RGB[series.key])
      doc.rect(plotLeft, page.y + 3 + index * (barHeight + 1), length, barHeight, 'F')
    })
    page.y += groupHeight
  }
  drawAxis()
}

/** Page numbers, and the report's name on the pages without its title */
function drawFooters(page: PdfPage, title: string) {
  const { doc } = page
  const pages = doc.getNumberOfPages()
  const y = page.height - MARGIN + 8
  for (let number = 1; number <= pages; number++) {
    doc.setPage(number)
    doc.setDrawColor(...RULE)
    doc.setLineWidth(0.5)
    doc.line(MARGIN, y - 12, page.width - MARGIN, y - 12)
    page.font('normal', 8, MUTED)
    if (number > 1) doc.text(printable(title), MARGIN, y)
    doc.text(`Page ${number} of ${pages}`, page.width - MARGIN, y, { align: 'right' })
  }
}
