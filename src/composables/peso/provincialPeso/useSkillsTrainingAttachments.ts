import { computed, ref, watch, type MaybeRefOrGetter, toValue } from 'vue'
import { skillsTrainingAttachmentService } from '@/services/peso/provincialPeso/skillsTrainingAttachmentService'
import { useToastAlert } from '@/composables/common/useToastAlert'
import { formatFileSize, validateUploadFile } from '@/helpers/common/uploadHelpers'
import { errorMessageOf } from '@/helpers/peso/provincialPeso/skillsTrainingHelper'
import {
  SKILLS_TRAINING_ATTACHMENT_ACCEPT,
  SKILLS_TRAINING_ATTACHMENT_MAX_FILES,
  SKILLS_TRAINING_ATTACHMENT_MAX_SIZE_MB,
  SKILLS_TRAINING_ATTACHMENT_MIME_TYPES,
  type SkillsTrainingAttachmentRow,
} from '@/types/peso/provincialPeso/skillsTraining'

export interface SavedTrainingAttachment extends SkillsTrainingAttachmentRow {
  /** Signed link (private bucket); '' until it is made */
  url: string
  isImage: boolean
  sizeLabel: string
}

/** Throws with the reason when a file is the wrong type or too big */
export function validateTrainingAttachment(file: File) {
  validateUploadFile(file, {
    allowedMimeTypes: SKILLS_TRAINING_ATTACHMENT_MIME_TYPES,
    maxSizeMB: SKILLS_TRAINING_ATTACHMENT_MAX_SIZE_MB,
  })
}

/** Rows with their signed links, made in one request */
async function withUrls(rows: SkillsTrainingAttachmentRow[]): Promise<SavedTrainingAttachment[]> {
  const urls = await skillsTrainingAttachmentService.signedUrls(rows.map((row) => row.path)).catch(() => ({}) as Record<string, string>)
  return rows.map((row) => ({
    ...row,
    url: urls[row.path] ?? '',
    isImage: (row.mime_type ?? '').startsWith('image/'),
    sizeLabel: row.size != null ? formatFileSize(row.size) : '',
  }))
}

/**
 * The saved attachments of an existing training (the Edit Training sheet). Every action is saved right away,
 * like job fair attachments; there is no separate save step.
 */
export function useSkillsTrainingAttachments(trainingId: MaybeRefOrGetter<string | null | undefined>) {
  const toastAlert = useToastAlert()

  const attachments = ref<SavedTrainingAttachment[]>([])
  const isLoading = ref(false)
  const isUploading = ref(false)
  /** Ids of attachments with a delete / replace in flight */
  const busyIds = ref<Set<string>>(new Set())
  const attachmentError = ref<string | null>(null)
  const attachmentToDelete = ref<SavedTrainingAttachment | null>(null)

  const remainingSlots = computed(() => Math.max(SKILLS_TRAINING_ATTACHMENT_MAX_FILES - attachments.value.length, 0))

  const setBusy = (id: string, busy: boolean) => {
    const next = new Set(busyIds.value)
    if (busy) next.add(id)
    else next.delete(id)
    busyIds.value = next
  }

  async function loadAttachments() {
    const id = toValue(trainingId)
    attachmentError.value = null
    if (!id) {
      attachments.value = []
      return
    }
    isLoading.value = true
    try {
      attachments.value = await withUrls(await skillsTrainingAttachmentService.fetchAttachments(id))
    } catch (error) {
      attachmentError.value = errorMessageOf(error, 'Could not load the attachments.')
    } finally {
      isLoading.value = false
    }
  }

  watch(() => toValue(trainingId), loadAttachments, { immediate: true })

  async function addAttachments(files: FileList | File[] | null) {
    const id = toValue(trainingId)
    attachmentError.value = null
    if (!id || !files) return

    const accepted: File[] = []
    const rejected: string[] = []
    for (const file of Array.from(files)) {
      if (accepted.length >= remainingSlots.value) {
        rejected.push(`You can attach up to ${SKILLS_TRAINING_ATTACHMENT_MAX_FILES} files.`)
        break
      }
      try {
        validateTrainingAttachment(file)
        accepted.push(file)
      } catch (error) {
        rejected.push(`${file.name}: ${errorMessageOf(error, 'Not allowed.')}`)
      }
    }
    if (rejected.length) attachmentError.value = rejected.join(' ')
    if (!accepted.length) return

    isUploading.value = true
    try {
      const { uploaded, failed } = await skillsTrainingAttachmentService.uploadAttachments(id, accepted)
      attachments.value = [...attachments.value, ...(await withUrls(uploaded))]
      if (uploaded.length) toastAlert.success('Attachments Uploaded', `${uploaded.length} file(s) added.`)
      if (failed.length) {
        toastAlert.error('Some Attachments Were Not Uploaded', failed.map((f) => `${f.name}: ${f.reason}`).join(' • '))
      }
    } finally {
      isUploading.value = false
    }
  }

  async function replaceAttachment(attachment: SavedTrainingAttachment, file: File | null | undefined) {
    attachmentError.value = null
    if (!file) return
    try {
      validateTrainingAttachment(file)
    } catch (error) {
      attachmentError.value = `${file.name}: ${errorMessageOf(error, 'Not allowed.')}`
      return
    }

    setBusy(attachment.id, true)
    try {
      const [updated] = await withUrls([await skillsTrainingAttachmentService.replaceAttachment(attachment, file)])
      attachments.value = attachments.value.map((a) => (a.id === updated!.id ? updated! : a))
      toastAlert.success('Attachment Replaced', `${attachment.filename} was replaced with ${file.name}.`)
    } catch (error) {
      toastAlert.error('Replace Failed', errorMessageOf(error, 'Could not replace the attachment.'))
    } finally {
      setBusy(attachment.id, false)
    }
  }

  function requestDeleteAttachment(attachment: SavedTrainingAttachment) {
    attachmentToDelete.value = attachment
  }

  function cancelDeleteAttachment() {
    const target = attachmentToDelete.value
    if (target && busyIds.value.has(target.id)) return
    attachmentToDelete.value = null
  }

  async function confirmDeleteAttachment() {
    const target = attachmentToDelete.value
    if (!target) return
    setBusy(target.id, true)
    try {
      await skillsTrainingAttachmentService.deleteAttachment(target)
      attachments.value = attachments.value.filter((a) => a.id !== target.id)
      attachmentToDelete.value = null
      toastAlert.success('Attachment Deleted', `${target.filename} has been removed.`)
    } catch (error) {
      toastAlert.error('Delete Failed', errorMessageOf(error, 'Could not delete the attachment.'))
    } finally {
      setBusy(target.id, false)
    }
  }

  return {
    attachments,
    isLoading,
    isUploading,
    busyIds,
    attachmentError,
    attachmentToDelete,
    remainingSlots,
    attachmentAccept: SKILLS_TRAINING_ATTACHMENT_ACCEPT,
    attachmentMaxSizeMB: SKILLS_TRAINING_ATTACHMENT_MAX_SIZE_MB,
    attachmentMaxFiles: SKILLS_TRAINING_ATTACHMENT_MAX_FILES,
    loadAttachments,
    addAttachments,
    replaceAttachment,
    requestDeleteAttachment,
    cancelDeleteAttachment,
    confirmDeleteAttachment,
  }
}

/**
 * The training page's read-only Attachments section: pictures as thumbnails (opened in a preview), PDFs as
 * files. Reloads when the Edit sheet closes, since files are added / replaced / deleted there.
 */
export function useSkillsTrainingAttachmentGallery(
  trainingId: MaybeRefOrGetter<string | null | undefined>,
  isEditing: MaybeRefOrGetter<boolean>,
) {
  const { attachments, isLoading, attachmentError, loadAttachments } = useSkillsTrainingAttachments(trainingId)

  watch(
    () => toValue(isEditing),
    (editing, wasEditing) => {
      if (wasEditing && !editing) void loadAttachments()
    },
  )

  const images = computed(() => attachments.value.filter((a) => a.isImage && a.url))
  const files = computed(() => attachments.value.filter((a) => !(a.isImage && a.url)))

  // ─── Picture preview ───
  const previewIndex = ref<number | null>(null)
  const preview = computed(() => (previewIndex.value === null ? null : (images.value[previewIndex.value] ?? null)))
  const isPreviewOpen = computed({
    get: () => preview.value !== null,
    set: (open) => {
      if (!open) previewIndex.value = null
    },
  })
  const openPreview = (index: number) => {
    previewIndex.value = index
  }
  const showPrevious = () => {
    if (previewIndex.value !== null && images.value.length) previewIndex.value = (previewIndex.value - 1 + images.value.length) % images.value.length
  }
  const showNext = () => {
    if (previewIndex.value !== null && images.value.length) previewIndex.value = (previewIndex.value + 1) % images.value.length
  }
  const previewLabel = computed(() => (previewIndex.value === null ? '' : `${previewIndex.value + 1} of ${images.value.length}`))

  return {
    attachments,
    images,
    files,
    isLoading,
    attachmentError,
    preview,
    previewLabel,
    isPreviewOpen,
    openPreview,
    showPrevious,
    showNext,
  }
}
