import { format, parseISO } from 'date-fns'
import { DISPLAY_DATE_FORMAT } from '@/helpers/common/dateFormatHelper'
import { formatFileSize } from '@/helpers/common/uploadHelpers'
import {
  SITE_CONTENT_IMAGE_MAX_MB,
  SITE_CONTENT_IMAGE_TYPES,
  SITE_CONTENT_VIDEO_MAX_MB,
  SITE_CONTENT_VIDEO_TYPES,
  type SiteContentMediaType,
  type SiteContentRow,
  type SiteContentSectionMeta,
  type SiteContentState,
} from '@/types/common/siteContent'

const STATE_BADGE_CLASS: Record<SiteContentState, string> = {
  Draft: 'bg-muted text-muted-foreground border-border',
  Scheduled: 'bg-info/10 text-info border-info/30',
  Live: 'bg-success/10 text-success border-success/30',
  Expired: 'bg-warning/10 text-warning border-warning/30',
  Archived: 'bg-muted text-muted-foreground border-border',
}

/** Same "live" rule as the RLS policy in migration 046, evaluated at `now`. */
export function getSiteContentState(row: Pick<SiteContentRow, 'status' | 'published_at' | 'expires_at'>, now = new Date()): SiteContentState {
  if (row.status === 'draft') return 'Draft'
  if (row.status === 'archived') return 'Archived'
  if (row.published_at && parseISO(row.published_at) > now) return 'Scheduled'
  if (row.expires_at && parseISO(row.expires_at) <= now) return 'Expired'
  return 'Live'
}

export function getSiteContentStateBadgeClass(state: SiteContentState): string {
  return STATE_BADGE_CLASS[state]
}

/** "10/22/2026 → 11/30/2026", "From 10/22/2026", or "—" for unpublished drafts. */
export function formatSiteContentSchedule(publishedAt: string | null, expiresAt: string | null): string {
  const fmt = (iso: string) => format(parseISO(iso), DISPLAY_DATE_FORMAT)
  if (publishedAt && expiresAt) return `${fmt(publishedAt)} → ${fmt(expiresAt)}`
  if (publishedAt) return `From ${fmt(publishedAt)}`
  if (expiresAt) return `Until ${fmt(expiresAt)}`
  return '—'
}

/** ISO timestamp → value for <input type="datetime-local"> (local time). */
export function toDateTimeLocal(iso: string | null): string {
  return iso ? format(parseISO(iso), "yyyy-MM-dd'T'HH:mm") : ''
}

/** <input type="datetime-local"> value → ISO timestamp, or null when empty. */
export function fromDateTimeLocal(value: string | null | undefined): string | null {
  return value ? new Date(value).toISOString() : null
}

/**
 * Whether a picked file can be a slide background, and as what. Throws a readable message for
 * other types or files over the limit (photos 5MB, videos 50MB, as in the bucket from 048).
 */
export function getSiteContentMediaType(file: File): SiteContentMediaType {
  const isVideo = SITE_CONTENT_VIDEO_TYPES.includes(file.type)
  if (!isVideo && !SITE_CONTENT_IMAGE_TYPES.includes(file.type)) {
    throw new Error('Use a JPG, PNG or WebP photo, or an MP4 or WebM video.')
  }
  const maxMb = isVideo ? SITE_CONTENT_VIDEO_MAX_MB : SITE_CONTENT_IMAGE_MAX_MB
  if (file.size > maxMb * 1024 * 1024) {
    throw new Error(`This ${isVideo ? 'video' : 'photo'} is ${formatFileSize(file.size)}. The limit is ${maxMb}MB.`)
  }
  return isVideo ? 'video' : 'image'
}

/** Program card backgrounds are photos only (the gallery renders an <img>); throws a readable message otherwise. */
export function assertProgramCardPhoto(file: File): void {
  if (getSiteContentMediaType(file) === 'video') throw new Error('Program cards need a photo: use a JPG, PNG or WebP.')
}

/** Municipality logos are images only (the spiral renders an <img>); throws a readable message otherwise. */
export function assertMunicipalityLogo(file: File): void {
  if (getSiteContentMediaType(file) === 'video') throw new Error('Logos need an image: use a PNG, WebP or JPG.')
}

/** Page banners are photos only (the hero renders an <img>); throws a readable message otherwise. */
export function assertPageHeroPhoto(file: File): void {
  if (getSiteContentMediaType(file) === 'video') throw new Error('Page banners need a photo: use a JPG, PNG or WebP.')
}

/** Achievement tiles are photos only (the masonry renders a background image); throws a readable message otherwise. */
export function assertAchievementPhoto(file: File): void {
  if (getSiteContentMediaType(file) === 'video') throw new Error('Achievements need a photo: use a JPG, PNG or WebP.')
}

/** News covers and body photos are images only (the article renders <img>); throws a readable message otherwise. */
export function assertNewsPhoto(file: File): void {
  if (getSiteContentMediaType(file) === 'video') throw new Error('News photos need an image: use a JPG, PNG or WebP.')
}

/** The photo's own pixel size; null when the browser can't decode it. Read before upload, for layout. */
export function readImageSize(file: File): Promise<{ width: number | null; height: number | null }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      resolve({ width: image.naturalWidth || null, height: image.naturalHeight || null })
      URL.revokeObjectURL(url)
    }
    image.onerror = () => {
      resolve({ width: null, height: null })
      URL.revokeObjectURL(url)
    }
    image.src = url
  })
}

/** Organizational chart photos are images only (the avatar renders an <img>); throws a readable message otherwise. */
export function assertOrgChartPhoto(file: File): void {
  if (getSiteContentMediaType(file) === 'video') throw new Error('Photos need an image: use a JPG, PNG or WebP.')
}

/**
 * Storage path for an uploaded photo / video: <folder>/<cleaned name>_<timestamp>.<ext>. The folder is a
 * site_contents id for slides (policy in 046), programs/<program> for program cards (policy in 049) or
 * municipalities/<municipality> for municipality logos (policy in 050) pages/<page> for page banners (policy in 051) or org-chart/<position id> for staff photos (policy in 052) or achievements for achievement photos (policy in 059) or news for news photos (policy in 136).
 */
export function buildSiteContentMediaPath(contentId: string, filename: string): string {
  const lastDot = filename.lastIndexOf('.')
  const ext = lastDot !== -1 ? filename.slice(lastDot + 1).toLowerCase() : 'jpg'
  const name = (lastDot !== -1 ? filename.slice(0, lastDot) : filename).replace(/[^a-zA-Z0-9]/g, '_').slice(0, 60)
  return `${contentId}/${name || 'image'}_${Date.now()}.${ext}`
}

// ─── Site Contents sections ───

/** Every section of Site Contents, in table order. Its editor is picked in useSiteContentSectionPage. */
export const SITE_CONTENT_SECTIONS: readonly SiteContentSectionMeta[] = [
  { id: 'carousel-slides', title: 'Carousel slides', shownOn: 'Landing page' },
  { id: 'program-cards', title: 'Program cards', shownOn: 'Landing page' },
  { id: 'municipality-logos', title: 'Municipality logos', shownOn: 'Landing page' },
  { id: 'page-heroes', title: 'Page banners', shownOn: 'What is PESO? page' },
  { id: 'job-fairs-page', title: 'Job Fairs page', shownOn: 'Job Fairs pages' },
  { id: 'achievements', title: 'Achievements', shownOn: 'What is PESO? page' },
  { id: 'news', title: 'News & Updates', shownOn: 'What is PESO? page and News pages' },
]

/** The section a :section route param names, or null for an unknown one */
export function findSiteContentSection(id: unknown): SiteContentSectionMeta | null {
  return SITE_CONTENT_SECTIONS.find((section) => section.id === id) ?? null
}
