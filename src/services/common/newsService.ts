import { supabase } from '@/lib/supabaseClient'
import { mediaService } from '@/services/common/mediaService'
import {
  SITE_CONTENT_MEDIA_BUCKET,
  type NewsPhotoItem,
  type NewsPhotoRow,
  type NewsPostItem,
  type NewsPostRow,
} from '@/types/common/siteContent'

// system.peso_news_posts / peso_news_photos (migration 136) are not in database.types.ts until
// `npm run types:gen` is re-run, so they are read through the untyped client and typed by their rows.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const newsTable = (table: 'peso_news_posts' | 'peso_news_photos') => (supabase.schema('system') as any).from(table)

/** Card columns; the body is included so a post without a summary still gets an excerpt on its card */
const CARD_COLUMNS =
  'id, slug, title, summary, body, cover_path, cover_width, cover_height, status, published_at, created_by, created_at, updated_at'

export const toNewsPhotoItem = (row: NewsPhotoRow): NewsPhotoItem => ({
  ...row,
  image_url: mediaService.getPublicUrl(row.image_path, SITE_CONTENT_MEDIA_BUCKET),
})

export const toNewsPostItem = (row: NewsPostRow, photos: NewsPhotoRow[] = []): NewsPostItem => ({
  ...row,
  body: row.body ?? '',
  cover_url: row.cover_path ? mediaService.getPublicUrl(row.cover_path, SITE_CONTENT_MEDIA_BUCKET) : null,
  photos: [...photos].sort((a, b) => a.sort_order - b.sort_order).map(toNewsPhotoItem),
})

/**
 * Published posts only. RLS already hides drafts from visitors, but PESO staff can read them, so the
 * published filter is repeated to keep the public pages public for them too.
 */
const publishedPosts = (columns: string) =>
  newsTable('peso_news_posts')
    .select(columns)
    .eq('status', 'published')
    .lte('published_at', new Date().toISOString())

export const newsService = {
  /** Newest published posts first (latest publish date, then latest added), without their photos; `excludeId` leaves out the article being read */
  async fetchLatestPosts(limit: number, excludeId?: string): Promise<NewsPostItem[]> {
    // Posts with the same publish date (it is a day, saved as midnight) go newest-added first
    let request = publishedPosts(CARD_COLUMNS)
      .order('published_at', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(limit)
    if (excludeId) request = request.neq('id', excludeId)
    const { data, error } = await request
    if (error) throw new Error(error.message || 'Failed to load the news.')
    return ((data ?? []) as NewsPostRow[]).map((row) => toNewsPostItem(row))
  },

  /** A published post with its photos, or null when there is none (unknown, draft or scheduled) */
  async fetchPostBySlug(slug: string): Promise<NewsPostItem | null> {
    const { data, error } = await publishedPosts('*, peso_news_photos(*)').eq('slug', slug).maybeSingle()
    if (error) throw new Error(error.message || 'Failed to load the article.')
    if (!data) return null
    const { peso_news_photos: photos, ...post } = data as NewsPostRow & { peso_news_photos: NewsPhotoRow[] }
    return toNewsPostItem(post, photos ?? [])
  },
}
