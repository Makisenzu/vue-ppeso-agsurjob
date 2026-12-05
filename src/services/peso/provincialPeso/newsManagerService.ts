import { supabase } from '@/lib/supabaseClient'
import { newsTable, toNewsPhotoItem, toNewsPostItem } from '@/services/common/newsService'
import { buildSiteContentMediaPath } from '@/helpers/peso/provincialPeso/siteContentManagerHelper'
import {
  SITE_CONTENT_MEDIA_BUCKET,
  type NewsPhotoInsert,
  type NewsPhotoItem,
  type NewsPhotoRow,
  type NewsPostInsert,
  type NewsPostItem,
  type NewsPostRow,
} from '@/types/common/siteContent'

/** Provincial PESO management of News & Updates (migration 136). RLS limits writes to admin / provincial_peso. */
export const newsManagerService = {
  /** Every post, drafts included, newest first (no bodies or photos) */
  async fetchPosts(): Promise<NewsPostItem[]> {
    const { data, error } = await newsTable('peso_news_posts')
      .select('id, slug, title, summary, cover_path, cover_width, cover_height, status, published_at, created_by, created_at, updated_at')
      .order('created_at', { ascending: false })
    if (error) throw new Error(error.message || 'Failed to load the news.')
    return ((data ?? []) as NewsPostRow[]).map((row) => toNewsPostItem(row))
  },

  /** One post with its body and photos, for the edit page */
  async fetchPost(id: string): Promise<NewsPostItem> {
    const { data, error } = await newsTable('peso_news_posts').select('*, peso_news_photos(*)').eq('id', id).single()
    if (error) throw new Error(error.message || 'Failed to load the post.')
    const { peso_news_photos: photos, ...post } = data as NewsPostRow & { peso_news_photos: NewsPhotoRow[] }
    return toNewsPostItem(post, photos ?? [])
  },

  /** Uploads a cover or body photo under news/ (the storage policy in 136 only allows that folder); returns the path. */
  async uploadPhoto(file: File): Promise<string> {
    const path = buildSiteContentMediaPath('news', file.name)
    const { error } = await supabase.storage
      .from(SITE_CONTENT_MEDIA_BUCKET)
      .upload(path, file, { contentType: file.type, upsert: false })
    if (error) throw new Error(error.message || 'Failed to upload the photo.')
    return path
  },

  async createPost(payload: NewsPostInsert): Promise<NewsPostItem> {
    const { data, error } = await newsTable('peso_news_posts').insert(payload).select().single()
    if (error) throw new Error(error.message || 'Failed to add the post.')
    return toNewsPostItem(data as NewsPostRow)
  },

  async updatePost(id: string, payload: NewsPostInsert): Promise<NewsPostItem> {
    const { data, error } = await newsTable('peso_news_posts').update(payload).eq('id', id).select().single()
    if (error) throw new Error(error.message || 'Failed to save the post.')
    return toNewsPostItem(data as NewsPostRow)
  },

  async addPhoto(payload: NewsPhotoInsert): Promise<NewsPhotoItem> {
    const { data, error } = await newsTable('peso_news_photos').insert(payload).select().single()
    if (error) throw new Error(error.message || 'Failed to add the photo.')
    return toNewsPhotoItem(data as NewsPhotoRow)
  },

  async deletePhotos(ids: string[]): Promise<void> {
    if (!ids.length) return
    const { error } = await newsTable('peso_news_photos').delete().in('id', ids)
    if (error) throw new Error(error.message || 'Failed to remove the photos.')
  },

  /** Paths of the body photos of these posts, so their files can be removed with the posts */
  async fetchPhotoPaths(postIds: string[]): Promise<string[]> {
    if (!postIds.length) return []
    const { data, error } = await newsTable('peso_news_photos').select('image_path').in('post_id', postIds)
    if (error) throw new Error(error.message || 'Failed to load the photos.')
    return ((data ?? []) as Pick<NewsPhotoRow, 'image_path'>[]).map((row) => row.image_path)
  },

  /** Deletes the posts in one request; their photo rows go with them (ON DELETE CASCADE) */
  async deletePosts(ids: string[]): Promise<void> {
    if (!ids.length) return
    const { error } = await newsTable('peso_news_posts').delete().in('id', ids)
    if (error) throw new Error(error.message || 'Failed to delete the posts.')
  },
}
