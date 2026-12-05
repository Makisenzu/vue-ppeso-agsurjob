import { ref } from 'vue'
import { defineStore } from 'pinia'
import { newsManagerService } from '@/services/peso/provincialPeso/newsManagerService'
import { siteContentManagerService } from '@/services/peso/provincialPeso/siteContentManagerService'
import { useNewsStore } from '@/stores/common/newsStore'
import { useToastAlert } from '@/composables/common/useToastAlert'
import type { NewsPhotoItem, NewsPostInsert, NewsPostItem } from '@/types/common/siteContent'

/** A photo picked for upload, with its own pixel size (read in the browser) */
export interface NewsPhotoUpload {
  file: File
  width: number | null
  height: number | null
}

/** What the post form saves: its fields, the cover change and the body photos in their final order */
export interface NewsPostSaveInput {
  /** The post being edited (with its photos), or null for a new one */
  existing: NewsPostItem | null
  fields: Omit<NewsPostInsert, 'cover_path' | 'cover_width' | 'cover_height'>
  /** keep the current cover, remove it, or replace it with an upload */
  cover: { action: 'keep' } | { action: 'remove' } | { action: 'replace'; upload: NewsPhotoUpload }
  /** Saved photos kept and new uploads; the form lists new ones after the saved ones, as they will show */
  photos: ({ kind: 'saved'; photo: NewsPhotoItem } | { kind: 'new'; upload: NewsPhotoUpload })[]
}

/** Provincial PESO management of News & Updates (system.peso_news_posts / peso_news_photos, 136). */
export const useNewsManagerStore = defineStore('pesoNewsManager', () => {
  const toastAlert = useToastAlert()
  const publicNewsStore = useNewsStore()

  // ─── State ───
  const posts = ref<NewsPostItem[]>([])
  const isLoading = ref(false)
  const errorMessage = ref<string | null>(null)
  const isSaving = ref(false)
  const isDeleting = ref(false)
  const isBulkDeleting = ref(false)

  // ─── UI Flags ───
  const postToDelete = ref<NewsPostItem | null>(null)

  // Files are cleaned up best-effort: a leftover file is harmless, a failed save is not
  const removeImagesQuietly = async (paths: (string | null)[]) => {
    const clean = paths.filter((path): path is string => !!path)
    if (!clean.length) return
    try {
      await siteContentManagerService.removeImages(clean)
    } catch (error) {
      console.error(error)
    }
  }

  // ─── Actions ───
  async function fetchPosts(): Promise<void> {
    isLoading.value = true
    errorMessage.value = null
    try {
      posts.value = await newsManagerService.fetchPosts()
    } catch (error: any) {
      errorMessage.value = error.message
      toastAlert.error('Error', error.message)
    } finally {
      isLoading.value = false
    }
  }

  /** One post with its body and photos; null (and a toast) when it can't be loaded */
  async function fetchPost(id: string): Promise<NewsPostItem | null> {
    try {
      return await newsManagerService.fetchPost(id)
    } catch (error: any) {
      toastAlert.error('Error', error.message)
      return null
    }
  }

  /**
   * Saves the post, then its photos. The cover uploads first so the post row is written once; new body
   * photos upload one by one, and one that fails is reported without undoing the post.
   */
  async function savePost(input: NewsPostSaveInput): Promise<NewsPostItem | null> {
    const { existing, fields, cover, photos } = input
    isSaving.value = true
    let uploadedCover: string | null = null
    try {
      if (cover.action === 'replace') uploadedCover = await newsManagerService.uploadPhoto(cover.upload.file)

      const coverColumns =
        cover.action === 'replace'
          ? { cover_path: uploadedCover, cover_width: cover.upload.width, cover_height: cover.upload.height }
          : cover.action === 'remove'
            ? { cover_path: null, cover_width: null, cover_height: null }
            : {
                cover_path: existing?.cover_path ?? null,
                cover_width: existing?.cover_width ?? null,
                cover_height: existing?.cover_height ?? null,
              }
      const payload: NewsPostInsert = { ...fields, ...coverColumns }
      const saved = existing
        ? await newsManagerService.updatePost(existing.id, payload)
        : await newsManagerService.createPost(payload)
      uploadedCover = null

      // Photos removed in the form go first, then new ones are added after the kept ones
      const keptIds = new Set(photos.flatMap((item) => (item.kind === 'saved' ? [item.photo.id] : [])))
      const removed = (existing?.photos ?? []).filter((photo) => !keptIds.has(photo.id))
      await newsManagerService.deletePhotos(removed.map((photo) => photo.id))
      await removeImagesQuietly(removed.map((photo) => photo.image_path))

      // New photos go after the kept ones, numbered on from the highest kept position
      let nextOrder = Math.max(-1, ...photos.flatMap((item) => (item.kind === 'saved' ? [item.photo.sort_order] : []))) + 1
      const failed: string[] = []
      for (const item of photos) {
        if (item.kind === 'saved') continue
        const sortOrder = nextOrder++
        let path: string | null = null
        try {
          path = await newsManagerService.uploadPhoto(item.upload.file)
          await newsManagerService.addPhoto({
            post_id: saved.id,
            image_path: path,
            width: item.upload.width,
            height: item.upload.height,
            sort_order: sortOrder,
          })
        } catch (error) {
          console.error(error)
          // The row was not created, so the uploaded file is an orphan
          await removeImagesQuietly([path])
          failed.push(item.upload.file.name)
        }
      }

      // The old cover is no longer used once the post points elsewhere
      if (existing && cover.action !== 'keep') await removeImagesQuietly([existing.cover_path])

      posts.value = existing
        ? posts.value.map((post) => (post.id === saved.id ? saved : post))
        : [saved, ...posts.value]
      publicNewsStore.reset()
      toastAlert.success(existing ? 'Post saved' : 'Post added', saved.title)
      if (failed.length) toastAlert.error('Some photos were not added', failed.join(', '))
      return saved
    } catch (error: any) {
      // The post was not saved, so a cover uploaded for it is an orphan
      await removeImagesQuietly([uploadedCover])
      toastAlert.error('Error', error.message)
      return null
    } finally {
      isSaving.value = false
    }
  }

  /** Deletes the posts in one request, then their cover and body photo files */
  async function removePosts(targets: NewsPostItem[]): Promise<void> {
    const ids = targets.map((post) => post.id)
    // Read the photo paths first: the rows go with the posts
    const photoPaths = await newsManagerService.fetchPhotoPaths(ids).catch((error) => {
      console.error(error)
      return [] as string[]
    })
    await newsManagerService.deletePosts(ids)
    await removeImagesQuietly([...targets.map((post) => post.cover_path), ...photoPaths])
    posts.value = posts.value.filter((post) => !ids.includes(post.id))
    publicNewsStore.reset()
  }

  async function deletePost(): Promise<boolean> {
    const post = postToDelete.value
    if (!post) return false
    isDeleting.value = true
    try {
      await removePosts([post])
      postToDelete.value = null
      toastAlert.success('Post deleted', `${post.title} is no longer shown on the public pages.`)
      return true
    } catch (error: any) {
      toastAlert.error('Error', error.message)
      return false
    } finally {
      isDeleting.value = false
    }
  }

  async function deletePosts(ids: string[]): Promise<boolean> {
    const targets = posts.value.filter((post) => ids.includes(post.id))
    if (!targets.length) return false
    isBulkDeleting.value = true
    try {
      await removePosts(targets)
      toastAlert.success('Posts deleted', `${targets.length} post${targets.length === 1 ? '' : 's'} deleted.`)
      return true
    } catch (error: any) {
      toastAlert.error('Error', error.message)
      return false
    } finally {
      isBulkDeleting.value = false
    }
  }

  // ─── UI Actions ───
  function requestDelete(post: NewsPostItem) {
    postToDelete.value = post
  }

  function cancelDelete() {
    if (isDeleting.value) return
    postToDelete.value = null
  }

  return {
    posts,
    isLoading,
    errorMessage,
    isSaving,
    isDeleting,
    isBulkDeleting,
    postToDelete,
    fetchPosts,
    fetchPost,
    savePost,
    deletePost,
    deletePosts,
    requestDelete,
    cancelDelete,
  }
})
