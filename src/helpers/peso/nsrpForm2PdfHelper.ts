import type { PDFFont, PDFPage } from 'pdf-lib'
import { formatDisplayDate } from '@/helpers/common/dateFormatHelper'
import type { EstablishmentRow } from '@/types/common/establishment'
import type { NsrpForm2Entry, NsrpForm2Vacancy } from '@/types/peso/nsrpForm2'

/**
 * NSRP Form 2 (Establishment Registration), printed on DOLE's own PDF: the values are written over the blank
 * form, so it always looks like the official one. Page 1 is the employer, page 2 one vacancy. What the system
 * doesn't record (title, religion, sex, civil status, preferred residence, programs accepted, signatures)
 * stays blank for the pen.
 */
const TEMPLATE_URL = '/templates/NSRP-Form-2-Employer-Reg-Form.pdf'

const PAGE_SIZE: [number, number] = [595.44, 841.92]
const FONT_SIZE = 10
const MIN_FONT_SIZE = 6.5
const LINE_HEIGHT = 1.15
const DESCENDER = 0.22
const SEE_EXTRA_SHEET = '... (see extra sheet)'

/** Where an answer goes, in PDF points: from the baseline `y` of its first line down to `bottom` */
interface Box {
  label: string
  x: number
  right: number
  y: number
  bottom: number
}

type Point = [x: number, y: number]
type Answer = [box: Box, value: string | number | null | undefined]

const box = (label: string, x: number, right: number, y: number, bottom: number): Box => ({ label, x, right, y, bottom })

// ─── Page 1: establishment ───

const EMPLOYER_TYPE_BOXES = {
  government: [125.8, 557.9],
  'Direct Hire': [340.9, 557.9],
  'Local Recruitment Agency': [125.8, 544.5],
  'Overseas Recruitment Agency': [339.5, 544.5],
  'D.O. 174': [126, 531],
} satisfies Record<'government' | NonNullable<EstablishmentRow['private_employer_type']>, Point>

const WORKFORCE_BOXES: Record<NonNullable<EstablishmentRow['total_workforce']>, Point> = {
  'Micro (1-9)': [130.4, 510.1],
  'Small (10-99)': [216.8, 510.1],
  'Medium (100-199)': [312.4, 510.1],
  'Large (200 and up)': [427.6, 510.1],
}

function employerAnswers(e: EstablishmentRow): { answers: Answer[]; checks: Point[] } {
  const checks: Point[] = []
  if (e.employer_category === 'Public') checks.push(EMPLOYER_TYPE_BOXES.government)
  else if (e.private_employer_type) checks.push(EMPLOYER_TYPE_BOXES[e.private_employer_type])
  if (e.total_workforce) checks.push(WORKFORCE_BOXES[e.total_workforce])

  return {
    checks,
    answers: [
      [box('Establishment Name', 139, 559, 622.3, 612), e.business_name],
      [box('Acronym/Abbreviation', 150, 559, 601.1, 591), e.acronym],
      [box('Tax Identification Number', 164, 559, 579.5, 569), e.tin],
      [box('Line of Business/Industry', 236, 559, 488.5, 478), e.industry_line],
      [box('Address', 81, 559, 466, 460), e.street],
      [box('Barangay', 87, 559, 448.9, 438), e.barangay],
      [box('City/Municipality', 124, 559, 427.3, 417), e.city_municipality],
      [box('Province', 84, 559, 405.7, 399), e.province],
      [box('Contact Person', 167, 559, 352.9, 342), e.contact_person_name],
      [box('Position', 81, 559, 331.3, 321), e.contact_person_position],
      [box('Telephone No', 108, 559, 309.7, 299), e.telephone_number],
      [box('Mobile No', 92, 559, 288.1, 277), e.mobile_number],
      [box('Fax No', 75, 559, 265.5, 255), e.fax_number],
      [box('Email Address', 108, 559, 243.9, 233), e.email_address],
    ],
  }
}

// ─── Page 2: one vacancy ───

const NATURE_OF_WORK_BOXES: Record<NsrpForm2Vacancy['nature_of_work'], Point> = {
  Permanent: [309.7, 744],
  'Contract of Service': [309.7, 730.5],
  'Project-based': [309.7, 717.3],
  'Internship / OJT': [406, 744],
  'Part-time': [405.6, 730.5],
  'Work from home / online job': [405.4, 717.3],
}

const ACCEPTS_PWD_BOXES: Record<'yes' | 'no', Point> = { yes: [132.9, 504.1], no: [187.2, 504.1] }

const DISABILITY_BOXES: Record<'Visual' | 'Hearing' | 'Speech' | 'Physical' | 'Others', Point> = {
  Visual: [293.1, 504.1],
  Hearing: [361.2, 504.1],
  Speech: [434.8, 504.1],
  Physical: [293.4, 490.7],
  Others: [360.5, 490.7],
}

const joinList = (values: string[] | null | undefined) => (values ?? []).filter(Boolean).join(', ')

function vacancyAnswers(v: NsrpForm2Vacancy): { answers: Answer[]; checks: Point[] } {
  const checks: Point[] = [NATURE_OF_WORK_BOXES[v.nature_of_work]]
  let otherDisability = ''
  if (v.accepts_pwd !== null) checks.push(ACCEPTS_PWD_BOXES[v.accepts_pwd ? 'yes' : 'no'])
  if (v.accepts_pwd) {
    const disabilities = v.pwd_disabilities ?? []
    for (const name of ['Visual', 'Hearing', 'Speech', 'Physical'] as const) {
      if (disabilities.includes(name)) checks.push(DISABILITY_BOXES[name])
    }
    // The form has no Mental box: it goes under Others
    otherDisability = joinList([disabilities.includes('Mental') ? 'Mental' : '', v.pwd_other_disability ?? ''])
    if (otherDisability || disabilities.includes('Others')) checks.push(DISABILITY_BOXES.Others)
  }

  return {
    checks,
    answers: [
      [box('Position Title', 100, 562, 771.3, 768), v.position_title],
      [box('Job Description', 36, 292, 743, 643), v.job_description],
      [box('Place of Work', 374, 562, 687.3, 682), v.place_of_work],
      [box('Salary', 338, 562, 666.9, 660), v.salary],
      [box('Vacancy Count', 378, 562, 646.3, 641), v.vacancy_count],
      [box('Work Experience (month/s)', 166, 292, 607.6, 602), v.work_experience_months],
      [box('Other qualifications', 36, 562, 558, 517), joinList(v.other_qualifications)],
      [box('Others (please specify)', 377, 534, 479, 476), otherDisability],
      [box('Educational Level', 119, 274, 455.9, 450), v.educational_level],
      [box('Course/major', 354, 562, 455.9, 450), v.course_shs_strand],
      [box('License', 72, 274, 436.7, 431), v.license],
      [box('Eligibility', 332, 562, 436.7, 431), v.eligibility],
      [box('Certification', 96, 316, 420.1, 405), v.certification],
      [box('Language/dialect Spoken', 448, 562, 420.1, 405), joinList(v.language_dialect_spoken)],
      [box('Posting Date', 166, 562, 332.3, 327), formatDisplayDate(v.posting_date)],
      [box('Valid Until', 156, 562, 313.1, 308), formatDisplayDate(v.valid_until)],
    ],
  }
}

// ─── Writing on the page ───

/** Text the PDF's built-in font can draw: the peso sign becomes PHP, other missing characters are left out */
function toPrintable(value: string | number, font: PDFFont): string {
  const text = String(value).replace(/₱\s*/g, 'PHP ').replace(/\r\n?/g, '\n').replace(/\t/g, ' ').normalize('NFC').trim()
  const supported = new Set(font.getCharacterSet())
  return [...text].filter((char) => char === '\n' || supported.has(char.codePointAt(0)!)).join('')
}

function wrapText(text: string, font: PDFFont, size: number, width: number): string[] {
  const fits = (value: string) => font.widthOfTextAtSize(value, size) <= width
  const lines: string[] = []
  for (const paragraph of text.split('\n')) {
    let line = ''
    for (const word of paragraph.split(/ +/)) {
      const joined = line ? `${line} ${word}` : word
      if (fits(joined)) {
        line = joined
        continue
      }
      if (line) lines.push(line)
      // A word longer than the box (an email, a link) is broken
      line = ''
      for (const char of word) {
        if (line && !fits(line + char)) {
          lines.push(line)
          line = ''
        }
        line += char
      }
    }
    lines.push(line)
  }
  return lines
}

/** Writes an answer in its box, smaller when it is long; false when it doesn't fit even at the smallest size */
function drawAnswer(page: PDFPage, font: PDFFont, target: Box, text: string): boolean {
  const width = target.right - target.x
  // Room is left under the last line for letters like g and y
  const maxLines = (size: number) =>
    1 + Math.max(0, Math.floor((target.y - target.bottom - size * DESCENDER) / (size * LINE_HEIGHT)))
  let size = FONT_SIZE
  let lines = wrapText(text, font, size, width)
  while (lines.length > maxLines(size) && size > MIN_FONT_SIZE) {
    size -= 0.5
    lines = wrapText(text, font, size, width)
  }

  const complete = lines.length <= maxLines(size)
  if (!complete) {
    lines = lines.slice(0, maxLines(size))
    let last = lines[lines.length - 1]!
    while (last && font.widthOfTextAtSize(last + SEE_EXTRA_SHEET, size) > width) last = last.slice(0, -1)
    lines[lines.length - 1] = last.trimEnd() + SEE_EXTRA_SHEET
  }
  lines.forEach((line, index) => page.drawText(line, { x: target.x, y: target.y - index * size * LINE_HEIGHT, size, font }))
  return complete
}

/** An X in one of the form's square boxes; the point is the box's text position on the form */
function drawCheck(page: PDFPage, [x, y]: Point) {
  const [left, right, bottom, top] = [x + 1, x + 5.7, y + 0.6, y + 5.3]
  page.drawLine({ start: { x: left, y: bottom }, end: { x: right, y: top }, thickness: 1.1 })
  page.drawLine({ start: { x: left, y: top }, end: { x: right, y: bottom }, thickness: 1.1 })
}

let templateRequest: Promise<ArrayBuffer> | null = null

/** The blank form, downloaded once per visit */
function loadTemplate(): Promise<ArrayBuffer> {
  templateRequest ??= fetch(TEMPLATE_URL)
    .then((response) => {
      if (!response.ok) throw new Error('The blank NSRP Form 2 could not be loaded.')
      return response.arrayBuffer()
    })
    .catch((error: unknown) => {
      templateRequest = null
      throw error
    })
  return templateRequest
}

/**
 * One PDF with the Form 2 of every employer given: page 1, then page 2 for each vacancy (one blank page 2 when
 * there is none), then an extra sheet for answers too long for their box, as the form's instructions allow.
 */
export async function buildNsrpForm2Pdf(entries: NsrpForm2Entry[], options: { autoPrint?: boolean } = {}): Promise<Blob> {
  const [{ PDFDocument, PDFName, StandardFonts }, template] = await Promise.all([import('pdf-lib'), loadTemplate()])
  const pdf = await PDFDocument.create()
  pdf.setTitle('NSRP Form 2')
  const [font, bold] = await Promise.all([pdf.embedFont(StandardFonts.Helvetica), pdf.embedFont(StandardFonts.HelveticaBold)])
  // Embedded once and reused on every page, so a batch stays about as small as a single form
  const [employerForm, vacancyForm] = await pdf.embedPdf(template, [0, 1])

  const addFormPage = (
    form: typeof employerForm,
    employerName: string,
    content: { answers: Answer[]; checks: Point[] },
  ) => {
    const page = pdf.addPage(PAGE_SIZE)
    page.drawPage(form!)
    content.checks.forEach((point) => drawCheck(page, point))
    const overflow: { label: string; text: string }[] = []
    for (const [target, value] of content.answers) {
      const text = value === null || value === undefined ? '' : toPrintable(value, font)
      if (text && !drawAnswer(page, font, target, text)) overflow.push({ label: target.label, text })
    }
    if (overflow.length) addExtraSheet(employerName, overflow)
  }

  const addExtraSheet = (employerName: string, items: { label: string; text: string }[]) => {
    const [margin, width] = [40, PAGE_SIZE[0] - 80]
    let page: PDFPage | null = null
    let y = 0
    const write = (line: string, lineFont: PDFFont) => {
      if (!page || y < margin) {
        page = pdf.addPage(PAGE_SIZE)
        y = PAGE_SIZE[1] - margin - FONT_SIZE
      }
      page.drawText(line, { x: margin, y, size: FONT_SIZE, font: lineFont })
      y -= FONT_SIZE * 1.35
    }
    for (const line of wrapText(`NSRP Reg Form 2 - Extra Sheet: ${toPrintable(employerName, bold)}`, bold, FONT_SIZE, width)) {
      write(line, bold)
    }
    for (const item of items) {
      y -= FONT_SIZE
      write(`${item.label}:`, bold)
      wrapText(item.text, font, FONT_SIZE, width).forEach((line) => write(line, font))
    }
  }

  for (const { establishment, vacancies } of entries) {
    addFormPage(employerForm, establishment.business_name, employerAnswers(establishment))
    if (vacancies.length === 0) addFormPage(vacancyForm, establishment.business_name, { answers: [], checks: [] })
    for (const vacancy of vacancies) {
      addFormPage(vacancyForm, `${establishment.business_name}, ${vacancy.position_title}`, vacancyAnswers(vacancy))
    }
  }

  if (options.autoPrint) {
    pdf.catalog.set(PDFName.of('OpenAction'), pdf.context.obj({ Type: 'Action', S: 'Named', N: 'Print' }))
  }
  const bytes = await pdf.save()
  return new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' })
}

/** File name of the download: the employer's name, or how many employers are in it */
export function nsrpForm2FileName(entries: NsrpForm2Entry[]): string {
  const name = entries.length === 1 ? entries[0]!.establishment.business_name : `${entries.length} Employers`
  return `NSRP-Form-2_${name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '')}.pdf`
}
