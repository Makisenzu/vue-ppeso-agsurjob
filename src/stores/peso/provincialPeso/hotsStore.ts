import { ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { hotsService } from '@/services/peso/provincialPeso/hotsService'
import { jobFairService } from '@/services/peso/provincialPeso/jobFairService'
import { useToastAlert } from '@/composables/common/useToastAlert'
import { useJobFairAttendeeStore } from '@/stores/peso/provincialPeso/jobFairAttendeeStore'
import type {
  HotsInsert,
  JobFairRegistryApplicant,
  HotsUpdate,
  HotsVacancyOption,
  HotsWithDetails,
  JobFairHirePageQuery,
} from '@/types/peso/provincialPeso/jobFair'

export const useHotsStore = defineStore('pesoHots', () => {
  const toastAlert = useToastAlert()
  const attendeeStore = useJobFairAttendeeStore()

  // ─── State ───
  const jobFairId = ref<string | null>(null)
  /** The page on screen; total (matching the filters) and count (every hire) come from the database */
  const hires = ref<HotsWithDetails[]>([])
  const hiresTotal = ref(0)
  const hiresCount = ref(0)
  /** Employers that have hires, for the filter */
  const hireEmployers = ref<string[]>([])
  const vacancyOptions = ref<HotsVacancyOption[]>([])
  const isLoading = ref(false)
  const errorMessage = ref<string | null>(null)
  const isSubmitting = ref(false)
  const isDeleting = ref(false)

  // ─── UI Flags ───
  /** Rows awaiting delete confirmation: one from a row action, or the bulk selection. */
  const hiresToDelete = shallowRef<HotsWithDetails[]>([])

  // ─── Actions ───
  function openJobFair(fairId: string) {
    if (jobFairId.value === fairId) return
    jobFairId.value = fairId
    hires.value = []
    hiresTotal.value = 0
    hiresCount.value = 0
    hireEmployers.value = []
    vacancyOptions.value = []
  }

  let lastQuery: JobFairHirePageQuery = { search: '', employer: '', pageIndex: 0, pageSize: 10 }
  let fetchSequence = 0

  /** One page of a job fair's hires (the last query again when none is given) */
  async function loadHots(fairId: string, query: JobFairHirePageQuery = lastQuery): Promise<void> {
    lastQuery = { ...query }
    const sequence = ++fetchSequence
    isLoading.value = true
    errorMessage.value = null
    openJobFair(fairId)
    try {
      const page = await hotsService.fetchHirePage(fairId, lastQuery)
      if (sequence !== fetchSequence) return
      hires.value = page.rows
      hiresTotal.value = page.total
      hiresCount.value = page.all
      hireEmployers.value = page.employers
    } catch (error: any) {
      if (sequence !== fetchSequence) return
      errorMessage.value = error.message
      toastAlert.error('Error', error.message)
    } finally {
      if (sequence === fetchSequence) isLoading.value = false
    }
  }

  /** The job fair's vacancies with their hire counts ("slots left") */
  async function loadVacancyOptions(fairId: string): Promise<void> {
    openJobFair(fairId)
    try {
      const options = await hotsService.fetchVacancyOptions(fairId)
      if (jobFairId.value === fairId) vacancyOptions.value = options
    } catch (error: any) {
      toastAlert.error('Error', error.message)
    }
  }

  /** The hire opened for editing; null when it isn't one of this job fair's */
  async function fetchHire(fairId: string, hireId: string): Promise<HotsWithDetails | null> {
    try {
      return await hotsService.fetchHire(fairId, hireId)
    } catch (error: any) {
      toastAlert.error('Error', error.message)
      return null
    }
  }

  /** Vacancy options carry a hire count; refetch them so "slots left" stays accurate. */
  async function refreshVacancyOptions(): Promise<void> {
    if (!jobFairId.value) return
    try {
      vacancyOptions.value = await hotsService.fetchVacancyOptions(jobFairId.value)
    } catch {
      // Non-critical: the trigger still enforces vacancy_count on save
    }
  }

  async function createHire(payload: HotsInsert): Promise<boolean> {
    isSubmitting.value = true
    try {
      const created = await hotsService.createHots(payload)
      toastAlert.success(
        'Hire recorded',
        `${created.applicant_first_name} ${created.applicant_last_name} was hired as ${created.job_vacancies?.position_title ?? 'the vacancy'}.`
      )
      // A registry hire is marked Attended by trg_hots_mark_job_fair_attendance
      if (payload.applicant_id) attendeeStore.reloadAttendees()
      void refreshVacancyOptions()
      return true
    } catch (error: any) {
      toastAlert.error('Error', error.message)
      return false
    } finally {
      isSubmitting.value = false
    }
  }

  async function updateHire(hotsId: string, payload: HotsUpdate): Promise<boolean> {
    isSubmitting.value = true
    try {
      const updated = await hotsService.updateHots(hotsId, payload)
      toastAlert.success('Hire updated', `${updated.applicant_first_name} ${updated.applicant_last_name}'s record has been updated.`)
      // A registry hire is marked Attended by trg_hots_mark_job_fair_attendance
      if (payload.applicant_id) attendeeStore.reloadAttendees()
      void refreshVacancyOptions()
      return true
    } catch (error: any) {
      toastAlert.error('Error', error.message)
      return false
    } finally {
      isSubmitting.value = false
    }
  }

  /** Deletes the pending hires and returns the ids actually deleted. */
  async function deleteHires(): Promise<string[]> {
    const targets = hiresToDelete.value
    if (targets.length === 0) return []

    isDeleting.value = true
    try {
      const deletedIds = new Set(await hotsService.deleteHots(targets.map((row) => row.id)))
      if (jobFairId.value) void loadHots(jobFairId.value)
      hiresToDelete.value = []

      if (targets.length === 1 && deletedIds.size === 1) {
        const target = targets[0]!
        toastAlert.success('Hire deleted', `${target.applicant_first_name} ${target.applicant_last_name}'s record has been removed.`)
      } else if (deletedIds.size > 0) {
        toastAlert.success('Hires deleted', `${deletedIds.size} hire record(s) removed.`)
      }
      const skipped = targets.length - deletedIds.size
      if (skipped > 0) toastAlert.error(`${skipped} hire(s) not deleted`, 'Refresh the list and try again.')
      if (deletedIds.size > 0) void refreshVacancyOptions()
      return [...deletedIds]
    } catch (error: any) {
      toastAlert.error('Error', error.message)
      return []
    } finally {
      isDeleting.value = false
    }
  }

  /** Registry lookup for the hire form; errors are surfaced as a toast and yield no results. */
  async function searchRegistryApplicants(term: string): Promise<JobFairRegistryApplicant[]> {
    try {
      return await jobFairService.searchRegistryApplicants(term)
    } catch (error: any) {
      toastAlert.error('Error', error.message)
      return []
    }
  }

  // ─── UI Actions ───
  function requestDelete(rows: HotsWithDetails[]) {
    hiresToDelete.value = rows
  }

  function cancelDelete() {
    if (isDeleting.value) return
    hiresToDelete.value = []
  }

  return {
    jobFairId,
    hires,
    hiresTotal,
    hiresCount,
    hireEmployers,
    vacancyOptions,
    isLoading,
    errorMessage,
    isSubmitting,
    isDeleting,
    hiresToDelete,
    loadHots,
    loadVacancyOptions,
    fetchHire,
    createHire,
    updateHire,
    deleteHires,
    searchRegistryApplicants,
    requestDelete,
    cancelDelete,
  }
})
