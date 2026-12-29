import { ref } from 'vue'
import { defineStore } from 'pinia'
import { jobFairService } from '@/services/peso/provincialPeso/jobFairService'
import { useToastAlert } from '@/composables/common/useToastAlert'
import type { JobFairInsert, JobFairPageQuery, JobFairUpdate, JobFairWithCounts } from '@/types/peso/provincialPeso/jobFair'

export const useJobFairStore = defineStore('pesoJobFair', () => {
  const toastAlert = useToastAlert()

  // ─── State ───
  /** The page on screen; total (matching the filters) and count (all of them) come from the database */
  const jobFairs = ref<JobFairWithCounts[]>([])
  const jobFairsTotal = ref(0)
  const jobFairsCount = ref(0)
  const isLoading = ref(false)
  const isSubmitting = ref(false)
  const isDeleting = ref(false)
  const errorMessage = ref<string | null>(null)

  // ─── UI Flags ───
  const isFormDialogOpen = ref(false)
  const editingJobFair = ref<JobFairWithCounts | null>(null)
  const jobFairToDelete = ref<JobFairWithCounts | null>(null)

  // ─── Actions ───
  let lastQuery: JobFairPageQuery = { search: '', status: '', ownTown: false, pageIndex: 0, pageSize: 10 }
  let fetchSequence = 0

  /** One page of job fairs (the last query again when none is given) */
  async function fetchJobFairs(query: JobFairPageQuery = lastQuery): Promise<void> {
    lastQuery = { ...query }
    const sequence = ++fetchSequence
    isLoading.value = true
    errorMessage.value = null
    try {
      const page = await jobFairService.fetchJobFairPage(lastQuery)
      if (sequence !== fetchSequence) return
      jobFairs.value = page.rows
      jobFairsTotal.value = page.total
      jobFairsCount.value = page.all
    } catch (error: any) {
      if (sequence !== fetchSequence) return
      errorMessage.value = error.message
      toastAlert.error('Error', error.message)
    } finally {
      if (sequence === fetchSequence) isLoading.value = false
    }
  }

  async function createJobFair(payload: JobFairInsert, attachments: File[] = []): Promise<boolean> {
    isSubmitting.value = true
    try {
      const created = await jobFairService.createJobFair(payload)
      void fetchJobFairs()

      // The job fair is already saved, so a failed upload is reported but not treated as a failed create.
      const { failed } = attachments.length
        ? await jobFairService.uploadAttachments(created.id, attachments)
        : { failed: [] }

      isFormDialogOpen.value = false
      toastAlert.success('Job fair added', `${created.title} has been created.`)
      if (failed.length) {
        console.error('Job fair attachment upload failed:', failed)
        toastAlert.error(
          'Some attachments were not uploaded',
          failed.map((f) => `${f.name}: ${f.reason}`).join(' • ')
        )
      }
      return true
    } catch (error: any) {
      toastAlert.error('Error', error.message)
      return false
    } finally {
      isSubmitting.value = false
    }
  }

  async function updateJobFair(jobFairId: string, payload: JobFairUpdate): Promise<boolean> {
    isSubmitting.value = true
    try {
      const updated = await jobFairService.updateJobFair(jobFairId, payload)
      void fetchJobFairs()
      isFormDialogOpen.value = false
      editingJobFair.value = null
      toastAlert.success('Job fair updated', `${updated.title} has been updated.`)
      return true
    } catch (error: any) {
      toastAlert.error('Error', error.message)
      return false
    } finally {
      isSubmitting.value = false
    }
  }

  async function deleteJobFair(): Promise<boolean> {
    const target = jobFairToDelete.value
    if (!target) return false

    isDeleting.value = true
    try {
      // Read the file paths first: the attachment rows are cascade-deleted with the job fair.
      const attachments = await jobFairService.fetchAttachments(target.id)
      await jobFairService.deleteJobFair(target.id)
      void fetchJobFairs()
      // Best effort: the job fair is gone either way, so a storage hiccup shouldn't surface as a failed delete.
      await jobFairService.removeAttachmentFiles(attachments.map((a) => a.path)).catch(() => {})
      jobFairToDelete.value = null
      toastAlert.success('Job fair deleted', `${target.title} has been deleted.`)
      return true
    } catch (error: any) {
      toastAlert.error('Error', error.message)
      return false
    } finally {
      isDeleting.value = false
    }
  }

  // ─── UI Actions ───
  function openAddDialog() {
    editingJobFair.value = null
    isFormDialogOpen.value = true
  }

  function openEditDialog(row: JobFairWithCounts) {
    editingJobFair.value = row
    isFormDialogOpen.value = true
  }

  function closeFormDialog() {
    isFormDialogOpen.value = false
    editingJobFair.value = null
  }

  function requestDelete(row: JobFairWithCounts) {
    jobFairToDelete.value = row
  }

  function cancelDelete() {
    if (isDeleting.value) return
    jobFairToDelete.value = null
  }

  return {
    jobFairs,
    jobFairsTotal,
    jobFairsCount,
    isLoading,
    isSubmitting,
    isDeleting,
    errorMessage,
    isFormDialogOpen,
    editingJobFair,
    jobFairToDelete,
    fetchJobFairs,
    createJobFair,
    updateJobFair,
    deleteJobFair,
    openAddDialog,
    openEditDialog,
    closeFormDialog,
    requestDelete,
    cancelDelete,
  }
})
