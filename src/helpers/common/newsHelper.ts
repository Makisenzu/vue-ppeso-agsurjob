import { format, parseISO } from 'date-fns'
import type { RouteLocationRaw } from 'vue-router'
import { formatDisplayDateInWords } from '@/helpers/common/dateFormatHelper'
import type { NewsPhotoItem, NewsPostItem, NewsPostRow } from '@/types/common/siteContent'

/** One news card (What is PESO? page, /news, related posts under an article) */
export interface NewsCardView {
  id: string
  title: string
  summary: string | null
  date: string
  imageUrl: string | null
  width: number | null
  height: number | null
  to: RouteLocationRaw
}

/** A run of the article body: a paragraph, or one or two photos side by side */
export type NewsArticleBlock =
  | { kind: 'text'; key: string; text: string }
  | { kind: 'photos'; key: string; photos: NewsPhotoItem[] }

export type NewsPostState = 'Draft' | 'Scheduled' | 'Published'

const STATE_BADGE_CLASS: Record<NewsPostState, string> = {
  Draft: 'bg-muted text-muted-foreground border-border',
  Scheduled: 'bg-info/10 text-info border-info/30',
  Published: 'bg-success/10 text-success border-success/30',
}

export const newsArticleRoute = (slug: string): RouteLocationRaw => ({ name: 'news-article', params: { slug } })

export function toNewsCardView(post: NewsPostItem): NewsCardView {
  return {
    id: post.id,
    title: post.title,
    summary: post.summary,
    // News dates read in words ("December 5, 2026"), unlike the MM/DD/YYYY of the rest of the app
    date: formatDisplayDateInWords(post.published_at),
    imageUrl: post.cover_url,
    width: post.cover_width,
    height: post.cover_height,
    to: newsArticleRoute(post.slug),
  }
}

/** Body text as paragraphs: a blank line starts a new one; single line breaks stay inside it */
export const toNewsParagraphs = (body: string) =>
  body
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)

/**
 * The body as it reads on the article page: a pair of photos after each paragraph (the way press
 * releases place them), then any paragraphs or photos left over.
 */
export function toNewsArticleBlocks(body: string, photos: readonly NewsPhotoItem[]): NewsArticleBlock[] {
  const paragraphs = toNewsParagraphs(body)
  const pairs: NewsPhotoItem[][] = []
  for (let index = 0; index < photos.length; index += 2) pairs.push(photos.slice(index, index + 2))

  const blocks: NewsArticleBlock[] = []
  const count = Math.max(paragraphs.length, pairs.length)
  for (let index = 0; index < count; index += 1) {
    const text = paragraphs[index]
    const pair = pairs[index]
    if (text) blocks.push({ kind: 'text', key: `p${index}`, text })
    if (pair) blocks.push({ kind: 'photos', key: `g${index}`, photos: pair })
  }
  return blocks
}

/** Same rule as the RLS policy in 136: published once its date has passed */
export function getNewsPostState(row: Pick<NewsPostRow, 'status' | 'published_at'>, now = new Date()): NewsPostState {
  if (row.status === 'draft') return 'Draft'
  if (row.published_at && parseISO(row.published_at) > now) return 'Scheduled'
  return 'Published'
}

export const getNewsPostStateBadgeClass = (state: NewsPostState) => STATE_BADGE_CLASS[state]

/** Publish date picker value (yyyy-MM-dd, local) from a saved timestamp */
export const toNewsDateInput = (iso: string | null) => (iso ? format(parseISO(iso), 'yyyy-MM-dd') : '')

/** The picked publish date as a timestamp at the start of that day (local), so today goes public at once */
export const fromNewsDateInput = (value: string | null | undefined) =>
  value ? new Date(`${value}T00:00:00`).toISOString() : null
