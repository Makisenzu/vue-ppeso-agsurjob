import provinceSeal from '@/assets/images/agsur-medium.webp'
import provincialPesoLogo from '@/assets/images/pesologo-medium.webp'
import pesoLogo from '@/assets/images/peso.png'
import { municipalityKeyFor } from '@/helpers/peso/pesoScopeHelper'
import { LANDING_MUNICIPALITIES } from '@/types/common/siteContent'
import type { ReportOffice } from '@/types/peso/reports'

/** The letterhead's proportions; it is drawn at 3x so it prints sharp */
export const LETTERHEAD_WIDTH = 750
export const LETTERHEAD_HEIGHT = 192
const SCALE = 3
const LOGO_SIZE = 108
const LOGO_LEFT = 20

const SERIF = "'Times New Roman', Tinos, 'Liberation Serif', Times, serif"
const SANS = "Calibri, Carlito, 'Segoe UI', Arial, sans-serif"

interface LetterheadLine {
  text: string
  /** Bold small capitals: the province or town that made the report */
  strong?: boolean
}

interface Letterhead {
  leftLogos: string[]
  rightLogo: string
  lines: LetterheadLine[]
  officeName: string
}

/** Who made the report: Provincial PESO's own letterhead, or the Municipal PESO's town with its logo */
function letterheadFor(office: ReportOffice): Letterhead {
  if (!office.municipality) {
    return {
      leftLogos: [provinceSeal],
      rightLogo: provincialPesoLogo,
      lines: [
        { text: 'Republic of the Philippines' },
        { text: 'Province of Agusan del Sur', strong: true },
        { text: 'Gov. Democrito O. Plaza Government Center, Prosperidad' },
        { text: 'Telefax: (085) 343-7480' },
      ],
      officeName: 'PROVINCIAL PUBLIC EMPLOYMENT SERVICE OFFICE',
    }
  }
  const key = municipalityKeyFor(office.municipality)
  const town = LANDING_MUNICIPALITIES.find((item) => item.key === key)?.name ?? office.municipality
  // Bayugan is the province's only city; the town list names it without "City of"
  const townLine = key === 'bayugan' ? 'City of Bayugan' : /\bcity\b/i.test(town) ? town : `Municipality of ${town}`
  return {
    // A town without a logo in Site Contents (or one that can't load) prints the province's seal
    leftLogos: [...(office.logoUrl ? [office.logoUrl] : []), provinceSeal],
    rightLogo: pesoLogo,
    lines: [
      { text: 'Republic of the Philippines' },
      { text: 'Province of Agusan del Sur' },
      { text: townLine, strong: true },
    ],
    officeName: 'PUBLIC EMPLOYMENT SERVICE OFFICE',
  }
}

/** Fetched as a file, so a logo from storage can be drawn and exported (a cached <img> copy could not be) */
async function loadImage(url: string): Promise<HTMLImageElement> {
  const response = await fetch(url, { cache: 'no-store' })
  if (!response.ok) throw new Error(`Logo not loaded (${response.status})`)
  const objectUrl = URL.createObjectURL(await response.blob())
  try {
    const image = new Image()
    image.src = objectUrl
    await image.decode()
    return image
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

/** The first logo that loads; a report still downloads without one */
async function loadFirstImage(urls: string[]): Promise<HTMLImageElement | null> {
  for (const url of urls) {
    try {
      return await loadImage(url)
    } catch (error) {
      console.warn('[reportLetterheadHelper] Logo skipped:', error)
    }
  }
  return null
}

/** The office's letterhead as one picture, the same for the Excel and the PDF of a report */
export async function drawReportLetterhead(office: ReportOffice): Promise<HTMLCanvasElement> {
  const letterhead = letterheadFor(office)
  const [left, right] = await Promise.all([loadFirstImage(letterhead.leftLogos), loadFirstImage([letterhead.rightLogo])])

  const canvas = document.createElement('canvas')
  canvas.width = LETTERHEAD_WIDTH * SCALE
  canvas.height = LETTERHEAD_HEIGHT * SCALE
  const context = canvas.getContext('2d')
  if (!context) throw new Error('The report header could not be drawn.')
  context.scale(SCALE, SCALE)
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, LETTERHEAD_WIDTH, LETTERHEAD_HEIGHT)

  // Logos keep their shape inside the same square on each side
  const drawLogo = (image: HTMLImageElement | null, x: number) => {
    if (!image) return
    const ratio = Math.min(LOGO_SIZE / image.naturalWidth, LOGO_SIZE / image.naturalHeight)
    const width = image.naturalWidth * ratio
    const height = image.naturalHeight * ratio
    context.drawImage(image, x + (LOGO_SIZE - width) / 2, (LOGO_SIZE - height) / 2, width, height)
  }
  drawLogo(left, LOGO_LEFT)
  drawLogo(right, LETTERHEAD_WIDTH - LOGO_LEFT - LOGO_SIZE)

  context.fillStyle = '#000000'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  const center = LETTERHEAD_WIDTH / 2
  const lineHeight = 24
  const firstLine = LOGO_SIZE / 2 - ((letterhead.lines.length - 1) * lineHeight) / 2
  letterhead.lines.forEach((line, index) => {
    context.font = `${line.strong ? 'small-caps bold' : 'normal'} 20px ${SERIF}`
    context.fillText(line.text, center, firstLine + index * lineHeight, LETTERHEAD_WIDTH - 2 * (LOGO_LEFT + LOGO_SIZE + 8))
  })
  context.font = `bold 32px ${SANS}`
  context.fillText(letterhead.officeName, center, 148, LETTERHEAD_WIDTH)

  context.fillRect(0, 176, LETTERHEAD_WIDTH, 4)
  context.fillRect(0, 183, LETTERHEAD_WIDTH, 2)
  return canvas
}
