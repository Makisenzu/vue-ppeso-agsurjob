import { ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { jobFairApplicantService } from '@/services/peso/provincialPeso/jobFairApplicantService'
import { jobFairService } from '@/services/peso/provincialPeso/jobFairService'
import { useToastAlert } from '@/composables/common/useToastAlert'
import { formatRegistryName } from '@/helpers/peso/provincialPeso/jobFairHelper'
import type {
  JobFairApplicantInsert,
  JobFairApplicantStatus,
  JobFairApplicantUpdate,
  JobFairAttendee,
  JobFairAttendeePageQuery,
  JobFairRegistryApplicant,
} from '@/types/peso/provincialPeso/jobFair'

const attendeeName = (row: JobFairAttendee) => (row.applicant ? formatRegistryName(row.applicant) : 'The applicant')

export const useJobFairAttendeeStore = defineStore('pesoJobFairAttendee', () => {
  const toastAlert = useToastAlert()

  // ─── State ───
  const jobFairId = ref<string | null>(null)
  /** The page on screen; total (matching the filters) and count (everyone listed) come from the database */
  const attendees = ref<JobFairAttendee[]>([])
  const attendeesTotal = ref(0)
  const attendeesCount = ref(0)
  const isLoading = ref(false)
  const errorMessage = ref<string | null>(null)
  const isSubmitting = ref(false)
  const isDeleting = ref(false)
  /** Row whose status is being toggled from the table. */
  const updatingStatusId = ref<string | null>(null)

  // ─── UI Flags ───
  /** Rows awaiting delete confirmation: one from a row action, or the bulk selection. */
  const attendeesToDelete = shallowRef<JobFairAttendee[]>([])

  // ─── Actions ───
  let lastQuery: JobFairAttendeePageQuery = { search: '', status: '', pageIndex: 0, pageSize: 10 }
  let fetchSequence = 0

  /** One page of a job fair's attendees (the last query again when none is given) */
  async function loadAttendees(fairId: string, query: JobFairAttendeePageQuery = lastQuery): Promise<void> {
    lastQuery = { ...query }
    const sequence = ++fetchSequence
    isLoading.value = true
    errorMessage.value = null
    if (jobFairId.value !== fairId) {
      jobFairId.value = fairId
      attendees.value = []
      attendeesTotal.value = 0
      attendeesCount.value = 0
    }
    try {
      const page = await jobFairApplicantService.fetchAttendeePage(fairId, lastQuery)
      if (sequence !== fetchSequence) return
      attendees.value = page.rows
      attendeesTotal.value = page.total
      attendeesCount.value = page.all
    } catch (error: any) {
      if (sequence !== fetchSequence) return
      errorMessage.value = error.message
      toastAlert.error('Error', error.message)
    } finally {
      if (sequence === fetchSequence) isLoading.value = false
    }
  }

  /** Reloads the current job fair's attendees, e.g. after a hire marked someone Attended. */
  function reloadAttendees(): void {
    if (jobFairId.value) void loadAttendees(jobFairId.value)
  }

  /** The attendee opened for editing; null when it isn't on this job fair's list */
  async function fetchAttendee(fairId: string, attendeeId: string): Promise<JobFairAttendee | null> {
    try {
      return await jobFairApplicantService.fetchAttendee(fairId, attendeeId)
    } catch (error: any) {
      toastAlert.error('Error', error.message)
      return null
    }
  }

  /** Of these applicants, the ones already listed. A failed check marks none: saving refuses a second entry anyway */
  async function fetchListedApplicantIds(fairId: string, applicantIds: string[]): Promise<Set<string>> {
    try {
      return await jobFairApplicantService.fetchListedApplicantIds(fairId, applicantIds)
    } catch (error) {
      console.error('Checking the listed attendees failed:', error)
      return new Set()
    }
  }

  async function createAttendee(payload: JobFairApplicantInsert): Promise<boolean> {
    isSubmitting.value = true
    try {
      const created = await jobFairApplicantService.createAttendee(payload)
      toastAlert.success('Attendee added', `${attendeeName(created)} was added as ${created.status}.`)
      return true
    } catch (error: any) {
      toastAlert.error('Error', error.message)
      return false
    } finally {
      isSubmitting.value = false
    }
  }

  async function updateAttendee(attendeeId: string, payload: JobFairApplicantUpdate): Promise<boolean> {
    isSubmitting.value = true
    try {
      const updated = await jobFairApplicantService.updateAttendee(attendeeId, payload)
      toastAlert.success('Attendee updated', `${attendeeName(updated)}'s record has been updated.`)
      return true
    } catch (error: any) {
      toastAlert.error('Error', error.message)
      return false
    } finally {
      isSubmitting.value = false
    }
  }

  async function setAttendeeStatus(row: JobFairAttendee, status: JobFairApplicantStatus): Promise<void> {
    updatingStatusId.value = row.id
    try {
      const updated = await jobFairApplicantService.updateAttendee(row.id, { status })
      attendees.value = attendees.value.map((item) => (item.id === updated.id ? updated : item))
      reloadAttendees()
      toastAlert.success('Attendance updated', `${attendeeName(updated)} is now marked ${status}.`)
    } catch (error: any) {
      toastAlert.error('Error', error.message)
    } finally {
      updatingStatusId.value = null
    }
  }

  /** Removes the pending attendees and returns the ids actually deleted. */
  async function deleteAttendees(): Promise<string[]> {
    const targets = attendeesToDelete.value
    if (targets.length === 0) return []

    isDeleting.value = true
    try {
      const deletedIds = new Set(await jobFairApplicantService.deleteAttendees(targets.map((row) => row.id)))
      reloadAttendees()
      attendeesToDelete.value = []

      if (targets.length === 1 && deletedIds.size === 1) {
        toastAlert.success('Attendee removed', `${attendeeName(targets[0]!)} has been removed from this job fair.`)
      } else if (deletedIds.size > 0) {
        toastAlert.success('Attendees removed', `${deletedIds.size} attendee(s) removed from this job fair.`)
      }
      const skipped = targets.length - deletedIds.size
      if (skipped > 0) toastAlert.error(`${skipped} attendee(s) not removed`, 'Refresh the list and try again.')
      return [...deletedIds]
    } catch (error: any) {
      toastAlert.error('Error', error.message)
      return []
    } finally {
      isDeleting.value = false
    }
  }

  /** Registry lookup for the attendee form; errors are surfaced as a toast and yield no results. */
  async function searchRegistryApplicants(term: string): Promise<JobFairRegistryApplicant[]> {
    try {
      return await jobFairService.searchRegistryApplicants(term)
    } catch (error: any) {
      toastAlert.error('Error', error.message)
      return []
    }
  }

  // ─── UI Actions ───
  function requestDelete(rows: JobFairAttendee[]) {
    attendeesToDelete.value = rows
  }

  function cancelDelete() {
    if (isDeleting.value) return
    attendeesToDelete.value = []
  }

  return {
    jobFairId,
    attendees,
    attendeesTotal,
    attendeesCount,
    isLoading,
    errorMessage,
    isSubmitting,
    isDeleting,
    updatingStatusId,
    attendeesToDelete,
    loadAttendees,
    reloadAttendees,
    fetchAttendee,
    fetchListedApplicantIds,
    createAttendee,
    updateAttendee,
    setAttendeeStatus,
    deleteAttendees,
    searchRegistryApplicants,
    requestDelete,
    cancelDelete,
  }
})
