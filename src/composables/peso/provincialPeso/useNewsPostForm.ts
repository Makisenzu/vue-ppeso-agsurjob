import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useForm } from 'vee-validate'
import { toTypedSchema } from '@vee-validate/zod'
import { format } from 'date-fns'
import * as z from 'zod'
import { useNewsManagerStore, type NewsPhotoUpload } from '@/stores/peso/provincialPeso/newsManagerStore'
import { assertNewsPhoto, readImageSize } from '@/helpers/peso/provincialPeso/siteContentManagerHelper'
import { fromNewsDateInput, toNewsDateInput } from '@/helpers/common/newsHelper'
import {
  NEWS_LIMITS,
  SITE_CONTENT_IMAGE_MAX_MB,
  type NewsPhotoItem,
  type NewsPostItem,
  type NewsPostStatus,
} from '@/types/common/siteContent'

const STATUS_OPTIONS = [
  { value: 'draft', label: 'Draft (hidden)' },
  { value: 'published', label: 'Published' },
]

const postSchema = toTypedSchema(
  z
    .object({
      title: z.string().trim().min(1, 'Title is required.').max(NEWS_LIMITS.title, `Up to ${NEWS_LIMITS.title} characters.`),
      summary: z.string().trim().max(NEWS_LIMITS.summary, `Up to ${NEWS_LIMITS.summary} characters.`).optional(),
      body: z.string().trim().min(1, 'Write the article.').max(NEWS_LIMITS.body, `Up to ${NEWS_LIMITS.body} characters.`),
      status: z.enum(['draft', 'published']),
      publishDate: z.string().optional(),
    })
    .refine((values) => values.status === 'draft' || !!values.publishDate, {
      message: 'Pick the publish date.',
      path: ['publishDate'],
    }),
)

type PostFormValues = { title: string; summary: string; body: string; status: NewsPostStatus; publishDate: string }

/** A body photo in the form: one already saved, or a new pick with its preview */
type PhotoEntry =
  | { key: string; kind: 'saved'; photo: NewsPhotoItem; previewUrl: string }
  | { key: string; kind: 'new'; upload: NewsPhotoUpload; previewUrl: string }

const today = () => format(new Date(), 'yyyy-MM-dd')

const toFormValues = (post: NewsPostItem | null): PostFormValues => ({
  title: post?.title ?? '',
  summary: post?.summary ?? '',
  body: post?.body ?? '',
  status: post?.status ?? 'draft',
  publishDate: post ? toNewsDateInput(post.published_at) || today() : today(),
})

/**
 * Add / Edit News Post page (routes provincial-peso-news-post-new / -edit, DESIGN.md 5.1: a page, not a
 * modal). The post comes from the route, so the page also works after a reload; saving returns to
 * Site Contents → News & Updates.
 */
export function useNewsPostForm() {
  const route = useRoute()
  const router = useRouter()
  const store = useNewsManagerStore()
  const { isSaving } = storeToRefs(store)

  const postId = computed(() => (route.params.postId ? String(route.params.postId) : null))
  const isEditMode = computed(() => postId.value !== null)
  const backTo = { name: 'provincial-peso-site-content-section', params: { section: 'news' } }

  const post = ref<NewsPostItem | null>(null)
  const isLoading = ref(false)
  const isNotFound = ref(false)

  const { handleSubmit, resetForm } = useForm({ validationSchema: postSchema, initialValues: toFormValues(null) })

  // ─── Photos ───
  const coverUpload = ref<NewsPhotoUpload | null>(null)
  const coverPreviewUrl = ref<string | null>(null)
  const isCoverRemoved = ref(false)
  const photos = ref<PhotoEntry[]>([])
  const fileErrors = ref<string[]>([])
  // Object URLs of picked files, freed when the page closes
  const objectUrls = new Set<string>()

  const previewOf = (file: File) => {
    const url = URL.createObjectURL(file)
    objectUrls.add(url)
    return url
  }
  const freeUrl = (url: string | null) => {
    if (url && objectUrls.delete(url)) URL.revokeObjectURL(url)
  }

  /** Readable messages for files that can't be used; returns the usable ones */
  function validPhotos(files: File[]): File[] {
    const errors: string[] = []
    const valid = files.filter((file) => {
      try {
        assertNewsPhoto(file)
        return true
      } catch (error: any) {
        errors.push(`${file.name}: ${error.message}`)
        return false
      }
    })
    fileErrors.value = errors
    return valid
  }

  async function selectCover(event: Event) {
    const input = event.target as HTMLInputElement
    const [file] = validPhotos(Array.from(input.files ?? []).slice(0, 1))
    input.value = ''
    if (!file) return
    freeUrl(coverPreviewUrl.value)
    coverUpload.value = { file, ...(await readImageSize(file)) }
    coverPreviewUrl.value = previewOf(file)
    isCoverRemoved.value = false
  }

  function removeCover() {
    freeUrl(coverPreviewUrl.value)
    coverUpload.value = null
    coverPreviewUrl.value = null
    isCoverRemoved.value = true
  }

  const coverUrl = computed(() => coverPreviewUrl.value ?? (isCoverRemoved.value ? null : (post.value?.cover_url ?? null)))

  async function selectPhotos(event: Event) {
    const input = event.target as HTMLInputElement
    const files = Array.from(input.files ?? [])
    input.value = ''
    const room = NEWS_LIMITS.photos - photos.value.length
    const valid = validPhotos(files).slice(0, Math.max(0, room))
    if (files.length > room) {
      fileErrors.value = [...fileErrors.value, `A post holds up to ${NEWS_LIMITS.photos} photos.`]
    }
    const picked = await Promise.all(
      valid.map(async (file, index): Promise<PhotoEntry> => ({
        key: `new-${Date.now()}-${index}`,
        kind: 'new',
        upload: { file, ...(await readImageSize(file)) },
        previewUrl: previewOf(file),
      })),
    )
    photos.value = [...photos.value, ...picked]
  }

  function removePhoto(key: string) {
    const entry = photos.value.find((item) => item.key === key)
    if (entry?.kind === 'new') freeUrl(entry.previewUrl)
    photos.value = photos.value.filter((item) => item.key !== key)
  }

  // ─── Load ───
  function fillForm(loaded: NewsPostItem | null) {
    post.value = loaded
    resetForm({ values: toFormValues(loaded) })
    coverUpload.value = null
    freeUrl(coverPreviewUrl.value)
    coverPreviewUrl.value = null
    isCoverRemoved.value = false
    photos.value = (loaded?.photos ?? []).map((photo) => ({ key: photo.id, kind: 'saved', photo, previewUrl: photo.image_url }))
    fileErrors.value = []
  }

  watch(
    postId,
    async (id) => {
      isNotFound.value = false
      if (!id) return fillForm(null)
      isLoading.value = true
      const loaded = await store.fetchPost(id)
      isLoading.value = false
      if (postId.value !== id) return
      isNotFound.value = loaded === null
      fillForm(loaded)
    },
    { immediate: true },
  )

  onBeforeUnmount(() => {
    objectUrls.forEach((url) => URL.revokeObjectURL(url))
    objectUrls.clear()
  })

  // ─── Save ───
  const cancel = () => router.push(backTo)

  const submitPost = handleSubmit(async (values) => {
    const saved = await store.savePost({
      existing: post.value,
      fields: {
        title: values.title.trim(),
        summary: values.summary?.trim() || null,
        body: values.body.trim(),
        status: values.status,
        // A draft keeps its date, so publishing later reuses it unless changed
        published_at: fromNewsDateInput(values.publishDate),
      },
      cover: coverUpload.value
        ? { action: 'replace', upload: coverUpload.value }
        : isCoverRemoved.value
          ? { action: 'remove' }
          : { action: 'keep' },
      photos: photos.value.map((item) =>
        item.kind === 'saved' ? { kind: 'saved', photo: item.photo } : { kind: 'new', upload: item.upload },
      ),
    })
    if (saved) await router.push(backTo)
  })

  return {
    backTo,
    isEditMode,
    isLoading,
    isNotFound,
    isSaving,
    coverUrl,
    photos,
    fileErrors,
    selectCover,
    removeCover,
    selectPhotos,
    removePhoto,
    cancel,
    submitPost,
    statusOptions: STATUS_OPTIONS,
    limits: NEWS_LIMITS,
    imageAccept: '.jpg,.jpeg,.png,.webp',
    imageMaxMb: SITE_CONTENT_IMAGE_MAX_MB,
    canAddPhotos: computed(() => photos.value.length < NEWS_LIMITS.photos),
  }
}
