import type { WorkSheet } from 'xlsx'
import { downloadBlob } from '@/helpers/common/htmlPdfHelper'
import { formatDisplayDate } from '@/helpers/common/dateFormatHelper'
import { headingLines, REPORT_LOAD_FAILED } from '@/helpers/peso/reportExportHelper'
import { drawReportLetterhead } from '@/helpers/peso/reportLetterheadHelper'
import type { ReportCellValue, ReportColumn, ReportHeading, ReportOffice, ReportResult, ReportTableData } from '@/types/peso/reports'

// SheetJS (~900 KB) loads only when a report is downloaded, not with the Reports page
const loadXlsx = () =>
  import('xlsx').catch(() => {
    throw new Error(REPORT_LOAD_FAILED)
  })

// ─── Letterhead picture, in pixels, and the blank rows kept for it ───
const PICTURE_WIDTH = 640
const PICTURE_HEIGHT = 164
const ROW_HEIGHT_PT = 15
const PICTURE_ROWS = Math.ceil(PICTURE_HEIGHT / 20)
/** The table is never narrower than this, so the letterhead always fits over it */
const MIN_TABLE_WIDTH = 700

const EMU_PER_PIXEL = 9525
const REL_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const PACKAGE_REL_NS = 'http://schemas.openxmlformats.org/package/2006/relationships'
const DRAWING_NS = 'http://schemas.openxmlformats.org/drawingml/2006'
const XML_HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'

/** Width of a column `wch` characters wide: Excel draws it about 8% wider in print than on screen, so in between */
const columnPixels = (wch: number) => (wch * 7 + 5) * 1.04

// ─── Cell styles ───
// SheetJS (community) writes no styles, so these are the file's own style sheet; the order is the style's number
const CELL_STYLES = [
  { name: 'default', xf: '<xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>' },
  { name: 'title', xf: cellXf({ font: 1, align: 'center' }) },
  { name: 'subtitle', xf: cellXf({ font: 2, align: 'center' }) },
  { name: 'headerLeft', xf: cellXf({ font: 3, fill: 2, border: 1, align: 'left' }) },
  { name: 'header', xf: cellXf({ font: 3, fill: 2, border: 1, align: 'center' }) },
  { name: 'bodyLeft', xf: cellXf({ border: 1, align: 'left' }) },
  { name: 'body', xf: cellXf({ border: 1, align: 'center', format: 3 }) },
  { name: 'bodyPercent', xf: cellXf({ border: 1, align: 'center', format: 164 }) },
  { name: 'totalLeft', xf: cellXf({ font: 4, fill: 3, border: 2, align: 'left' }) },
  { name: 'total', xf: cellXf({ font: 4, fill: 3, border: 2, align: 'center', format: 3 }) },
  { name: 'totalPercent', xf: cellXf({ font: 4, fill: 3, border: 2, align: 'center', format: 164 }) },
  { name: 'section', xf: cellXf({ font: 5, align: 'left' }) },
  { name: 'text', xf: cellXf({ align: 'left' }) },
  { name: 'note', xf: cellXf({ font: 6, align: 'left' }) },
] as const
type CellStyle = (typeof CELL_STYLES)[number]['name']
const styleNumber = (name: CellStyle) => CELL_STYLES.findIndex((style) => style.name === name)

function cellXf(style: { font?: number; fill?: number; border?: number; format?: number; align: 'left' | 'center' }): string {
  return (
    `<xf numFmtId="${style.format ?? 0}" fontId="${style.font ?? 0}" fillId="${style.fill ?? 0}" borderId="${style.border ?? 0}" ` +
    'applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">' +
    `<alignment horizontal="${style.align}" vertical="center" wrapText="1"/></xf>`
  )
}

function stylesXml(): string {
  const font = (size: number, color: string, extra = '') =>
    `<font>${extra}<sz val="${size}"/><color rgb="FF${color}"/><name val="Calibri"/><family val="2"/></font>`
  const fill = (color: string) => `<fill><patternFill patternType="solid"><fgColor rgb="FF${color}"/><bgColor indexed="64"/></patternFill></fill>`
  const side = (name: string, style: string, color: string) => `<${name} style="${style}"><color rgb="FF${color}"/></${name}>`
  const box = (top: string, topColor: string) =>
    `<border>${side('left', 'thin', 'D6DBE2')}${side('right', 'thin', 'D6DBE2')}${side('top', top, topColor)}${side('bottom', top, topColor)}<diagonal/></border>`
  const fonts = [
    font(11, '212529'),
    font(14, '212529', '<b/>'),
    font(11, '646A73'),
    font(11, 'FFFFFF', '<b/>'),
    font(11, '212529', '<b/>'),
    font(11, '1F3864', '<b/>'),
    font(9, '646A73', '<i/>'),
  ]
  const fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>', fill('1F3864'), fill('E8EDF5')]
  const borders = ['<border><left/><right/><top/><bottom/><diagonal/></border>', box('thin', 'D6DBE2'), box('medium', '1F3864')]
  return (
    `${XML_HEAD}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    // The values are already percents (62.4), so the sign is only added
    '<numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.0&quot;%&quot;"/></numFmts>' +
    `<fonts count="${fonts.length}">${fonts.join('')}</fonts><fills count="${fills.length}">${fills.join('')}</fills>` +
    `<borders count="${borders.length}">${borders.join('')}</borders>` +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    `<cellXfs count="${CELL_STYLES.length}">${CELL_STYLES.map((style) => style.xf).join('')}</cellXfs>` +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'
  )
}

// ─── The sheet ───

interface SheetRow {
  cells: (string | number)[]
  /** One style per column */
  styles: CellStyle[]
  height?: number
  /** One text across the whole table */
  merged?: boolean
}

interface SheetLayout {
  rows: SheetRow[]
  /** Column widths in characters */
  widths: number[]
  /** Row number (from 1) of the table's header, repeated on every printed page */
  headerRow: number
}

const excelCell = (value: ReportCellValue | undefined, column: ReportColumn): string | number =>
  column.format === 'date' && value ? formatDisplayDate(String(value), String(value)) : (value ?? '—')

/** Wide enough for the values, and together at least as wide as the letterhead */
function sheetWidths(result: ReportResult): number[] {
  const widths = result.columns.map((column, index) => {
    const longestWord = Math.max(...column.label.split(/\s+/).map((word) => word.length))
    const longestValue = Math.max(
      0,
      ...[result, ...(result.sections ?? [])].flatMap((table) => {
        const own = table.columns[index]
        return own ? table.rows.map((row) => String(excelCell(row[own.key], own)).length) : []
      })
    )
    return Math.min(60, Math.max(longestWord, longestValue, 8) + 3)
  })
  const missing = MIN_TABLE_WIDTH - widths.reduce((sum, wch) => sum + columnPixels(wch), 0)
  return missing > 0 ? widths.map((wch) => wch + missing / 7 / widths.length) : widths
}

function layoutSheet(heading: ReportHeading, result: ReportResult): SheetLayout {
  const { columns } = result
  const widths = sheetWidths(result)
  const lineLength = widths.reduce((sum, wch) => sum + wch, 0)
  const linesOf = (text: string, width: number) => Math.max(1, Math.ceil(text.length / Math.max(1, width - 1)))

  const across = (text: string, style: CellStyle, height?: number): SheetRow => ({
    cells: [text, ...columns.slice(1).map(() => '')],
    styles: columns.map(() => style),
    // A merged cell doesn't grow with its text, so its height is set here
    height: height ?? linesOf(text, lineLength) * ROW_HEIGHT_PT,
    merged: true,
  })
  const blank = (): SheetRow => ({ cells: [], styles: [], height: ROW_HEIGHT_PT })
  const tableRow = (table: ReportTableData, row: Record<string, ReportCellValue>, kind: 'body' | 'total'): SheetRow => {
    const cells = table.columns.map((column) => excelCell(row[column.key], column))
    return {
      cells,
      styles: table.columns.map((column): CellStyle =>
        column.align === 'left' ? `${kind}Left` : column.format === 'percent' ? `${kind}Percent` : kind
      ),
      height: Math.max(...cells.map((cell, index) => linesOf(String(cell), widths[index]!))) * ROW_HEIGHT_PT + 3,
    }
  }

  const tableRows = (table: ReportTableData): SheetRow[] => [
    {
      cells: table.columns.map((column) => column.label),
      styles: table.columns.map((column) => (column.align === 'left' ? 'headerLeft' : 'header')),
      height: Math.max(...table.columns.map((column, index) => linesOf(column.label, widths[index]!))) * ROW_HEIGHT_PT + 8,
    },
    ...table.rows.map((row) => tableRow(table, row, 'body')),
    ...(table.totals ? [tableRow(table, table.totals, 'total')] : []),
  ]

  const rows: SheetRow[] = [
    ...Array.from({ length: PICTURE_ROWS }, blank),
    across(heading.title, 'title', 22),
    ...headingLines(heading).map((line) => across(line, 'subtitle', 16)),
    blank(),
  ]
  const headerRow = rows.length + 1
  rows.push(...tableRows(result))
  for (const section of result.sections ?? []) rows.push(blank(), across(section.title, 'section', 20), ...tableRows(section))
  if (result.notes?.length) rows.push(blank(), ...result.notes.map((note) => across(note, 'note')))
  if (result.analysis?.findings.length) {
    rows.push(blank(), across('Key Findings', 'section'), ...result.analysis.findings.map((finding) => across(`• ${finding}`, 'text')))
  }
  return { rows, widths, headerRow }
}

/** Where the picture starts so it sits centered over the table: the column it begins in, and how far into it */
function centeredStart(widths: number[]): { column: number; offset: number } {
  let left = Math.max(0, (widths.reduce((sum, wch) => sum + columnPixels(wch), 0) - PICTURE_WIDTH) / 2)
  for (const [column, wch] of widths.entries()) {
    if (left < columnPixels(wch)) return { column, offset: Math.round(left) }
    left -= columnPixels(wch)
  }
  return { column: 0, offset: 0 }
}

function drawingXml(widths: number[]): string {
  const { column, offset } = centeredStart(widths)
  const size = `cx="${PICTURE_WIDTH * EMU_PER_PIXEL}" cy="${PICTURE_HEIGHT * EMU_PER_PIXEL}"`
  return (
    `${XML_HEAD}<xdr:wsDr xmlns:xdr="${DRAWING_NS}/spreadsheetDrawing" xmlns:a="${DRAWING_NS}/main"><xdr:oneCellAnchor>` +
    `<xdr:from><xdr:col>${column}</xdr:col><xdr:colOff>${offset * EMU_PER_PIXEL}</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>` +
    `<xdr:ext ${size}/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="Letterhead" descr="Office letterhead"/>` +
    '<xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>' +
    `<xdr:blipFill><a:blip xmlns:r="${REL_NS}" r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>` +
    `<xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext ${size}/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr>` +
    '</xdr:pic><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>'
  )
}

const relationshipXml = (type: string, target: string) =>
  `${XML_HEAD}<Relationships xmlns="${PACKAGE_REL_NS}"><Relationship Id="rId1" Type="${REL_NS}/${type}" Target="${target}"/></Relationships>`

/** The sheet as SheetJS wrote it, plus each cell's style, the page setup and the letterhead (order fixed by the format) */
function finishSheetXml(xml: string, layout: SheetLayout, XLSX: typeof import('xlsx'), orientation: string): string {
  return xml
    .replace(/<sheetPr\s*\/>|<sheetPr>[\s\S]*?<\/sheetPr>/, '')
    .replace(/(<worksheet[^>]*>)/, '$1<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>')
    .replace('<sheetView ', '<sheetView showGridLines="0" ')
    .replace(/<c r="([A-Z]+\d+)"/g, (cell, address: string) => {
      const { r, c } = XLSX.utils.decode_cell(address)
      const style = layout.rows[r]?.styles[c]
      return style ? `${cell} s="${styleNumber(style)}"` : cell
    })
    .replace(
      /(<pageMargins[^>]*\/>)/,
      '<printOptions horizontalCentered="1"/>$1' +
        `<pageSetup paperSize="9" orientation="${orientation}" fitToWidth="1" fitToHeight="0"/>` +
        '<headerFooter><oddFooter>&amp;R&amp;8Page &amp;P of &amp;N</oddFooter></headerFooter>'
    )
    .replace('</worksheet>', `<drawing xmlns:r="${REL_NS}" r:id="rId1"/></worksheet>`)
}

/** Excel: letterhead, title, the table with numbers kept as numbers, notes and findings, set to print on A4 */
export async function downloadReportExcel(
  heading: ReportHeading,
  result: ReportResult,
  fileName: string,
  office: ReportOffice,
  orientation: 'portrait' | 'landscape' = 'portrait'
) {
  const [XLSX, letterhead] = await Promise.all([loadXlsx(), drawReportLetterhead(office)])
  const picture = await new Promise<Blob | null>((resolve) => letterhead.toBlob(resolve, 'image/png'))
  if (!picture) throw new Error('The report header could not be drawn.')

  const layout = layoutSheet(heading, result)
  const sheet: WorkSheet = XLSX.utils.aoa_to_sheet(layout.rows.map((row) => row.cells))
  sheet['!cols'] = layout.widths.map((wch) => ({ wch }))
  sheet['!rows'] = layout.rows.map((row) => ({ hpt: row.height ?? ROW_HEIGHT_PT }))
  sheet['!margins'] = { left: 0.5, right: 0.5, top: 0.5, bottom: 0.6, header: 0.3, footer: 0.3 }
  if (layout.widths.length > 1) {
    sheet['!merges'] = layout.rows.flatMap((row, r) =>
      row.merged ? [{ s: { r, c: 0 }, e: { r, c: layout.widths.length - 1 } }] : []
    )
  }
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, sheet, 'Report')
  workbook.Workbook = {
    Names: [{ Name: '_xlnm.Print_Titles', Sheet: 0, Ref: `Report!$${layout.headerRow}:$${layout.headerRow}` }],
  }

  // An .xlsx is a zip: SheetJS can't write styles or pictures, so those parts are added to its file
  const { CFB } = XLSX
  const zip = CFB.read(new Uint8Array(XLSX.write(workbook, { type: 'array', bookType: 'xlsx' })), { type: 'array' })
  const readText = (path: string) => {
    const entry = CFB.find(zip, path)
    if (!entry) throw new Error('The Excel file could not be made.')
    return new TextDecoder().decode(new Uint8Array(entry.content as ArrayLike<number>))
  }
  const put = (path: string, content: string | Uint8Array) =>
    CFB.utils.cfb_add(zip, path, typeof content === 'string' ? new TextEncoder().encode(content) : content)

  put('/xl/styles.xml', stylesXml())
  put('/xl/worksheets/sheet1.xml', finishSheetXml(readText('/xl/worksheets/sheet1.xml'), layout, XLSX, orientation))
  put('/xl/worksheets/_rels/sheet1.xml.rels', relationshipXml('drawing', '../drawings/drawing1.xml'))
  put('/xl/drawings/drawing1.xml', drawingXml(layout.widths))
  put('/xl/drawings/_rels/drawing1.xml.rels', relationshipXml('image', '../media/letterhead.png'))
  put('/xl/media/letterhead.png', new Uint8Array(await picture.arrayBuffer()))
  const contentTypes = readText('/[Content_Types].xml')
  put(
    '/[Content_Types].xml',
    contentTypes
      .replace(/(<Types[^>]*>)/, /Extension="png"/i.test(contentTypes) ? '$1' : '$1<Default Extension="png" ContentType="image/png"/>')
      .replace(
        '</Types>',
        '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/></Types>'
      )
  )

  const bytes = CFB.write(zip, { fileType: 'zip', type: 'array', compression: true }) as ArrayLike<number>
  downloadBlob(
    new Blob([new Uint8Array(bytes)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    `${fileName}.xlsx`
  )
}
