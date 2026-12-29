import { ref } from 'vue'
import { defineStore } from 'pinia'
import { recruitmentActivityService } from '@/services/peso/provincialPeso/recruitmentActivityService'
import { useToastAlert } from '@/composables/common/useToastAlert'
import type {
  RecruitmentActivityFormPayload,
  RecruitmentActivityListItem,
  RecruitmentActivityPageQuery,
  RecruitmentActivityUpdate,
} from '@/types/peso/provincialPeso/recruitmentActivity'

export const useRecruitmentActivityStore = defineStore('pesoRecruitmentActivity', () => {
  const toastAlert = useToastAlert()

  // ─── State ───
  /** The page on screen; total (matching the filters) and count (all of them) come from the database */
  const activities = ref<RecruitmentActivityListItem[]>([])
  const activitiesTotal = ref(0)
  const activitiesCount = ref(0)
  const isLoading = ref(false)
  const isSubmitting = ref(false)
  const isDeleting = ref(false)
  const errorMessage = ref<string | null>(null)

  // ─── UI Flags ───
  const isFormDialogOpen = ref(false)
  const editingActivity = ref<RecruitmentActivityListItem | null>(null)
  const activityToDelete = ref<RecruitmentActivityListItem | null>(null)

  // ─── Actions ───
  let lastQuery: RecruitmentActivityPageQuery = {
    search: '',
    type: '',
    status: '',
    sort: 'start_date',
    desc: true,
    pageIndex: 0,
    pageSize: 10,
  }
  let fetchSequence = 0

  /** One page of activities (the last query again when none is given) */
  async function fetchActivities(query: RecruitmentActivityPageQuery = lastQuery): Promise<void> {
    lastQuery = { ...query }
    const sequence = ++fetchSequence
    isLoading.value = true
    errorMessage.value = null
    try {
      const page = await recruitmentActivityService.fetchActivityPage(lastQuery)
      if (sequence !== fetchSequence) return
      activities.value = page.rows
      activitiesTotal.value = page.total
      activitiesCount.value = page.all
    } catch (error: any) {
      if (sequence !== fetchSequence) return
      errorMessage.value = error.message
      toastAlert.error('Error', error.message)
    } finally {
      if (sequence === fetchSequence) isLoading.value = false
    }
  }

  /** Returns the new activity's id so the page can open it. */
  async function createActivity(payload: RecruitmentActivityFormPayload): Promise<string | null> {
    isSubmitting.value = true
    try {
      const created = await recruitmentActivityService.createActivity(payload)
      void fetchActivities()
      isFormDialogOpen.value = false
      toastAlert.success('Activity created', `${created.type} for ${created.agency_name} has been created.`)
      return created.id
    } catch (error: any) {
      toastAlert.error('Error', error.message)
      return null
    } finally {
      isSubmitting.value = false
    }
  }

  async function updateActivity(activityId: string, payload: RecruitmentActivityUpdate): Promise<boolean> {
    isSubmitting.value = true
    try {
      await recruitmentActivityService.updateActivity(activityId, payload)
      const updated = await recruitmentActivityService.fetchListItem(activityId)
      void fetchActivities()
      isFormDialogOpen.value = false
      editingActivity.value = null
      toastAlert.success('Activity updated', `${updated.type} for ${updated.agency_name} has been updated.`)
      return true
    } catch (error: any) {
      toastAlert.error('Error', error.message)
      return false
    } finally {
      isSubmitting.value = false
    }
  }

  async function deleteActivity(): Promise<boolean> {
    const target = activityToDelete.value
    if (!target) return false

    isDeleting.value = true
    try {
      await recruitmentActivityService.deleteActivity(target.id)
      void fetchActivities()
      activityToDelete.value = null
      toastAlert.success('Activity deleted', `${target.type} for ${target.agency_name} has been deleted.`)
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
    editingActivity.value = null
    isFormDialogOpen.value = true
  }

  function openEditDialog(row: RecruitmentActivityListItem) {
    editingActivity.value = row
    isFormDialogOpen.value = true
  }

  function closeFormDialog() {
    isFormDialogOpen.value = false
    editingActivity.value = null
  }

  function requestDelete(row: RecruitmentActivityListItem) {
    activityToDelete.value = row
  }

  function cancelDelete() {
    if (isDeleting.value) return
    activityToDelete.value = null
  }

  return {
    activities,
    activitiesTotal,
    activitiesCount,
    isLoading,
    isSubmitting,
    isDeleting,
    errorMessage,
    isFormDialogOpen,
    editingActivity,
    activityToDelete,
    fetchActivities,
    createActivity,
    updateActivity,
    deleteActivity,
    openAddDialog,
    openEditDialog,
    closeFormDialog,
    requestDelete,
    cancelDelete,
  }
})
