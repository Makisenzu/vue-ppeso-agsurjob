import { computed, ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { SPES_APPOINTEE_LIMIT, spesService } from '@/services/peso/provincialPeso/spesService'
import { spesAttachmentService } from '@/services/common/spesAttachmentService'
import { spesCompletionReportService } from '@/services/common/spesCompletionReportService'
import { useAuthStore } from '@/stores/common/auth'
import { useToastAlert } from '@/composables/common/useToastAlert'
import {
  buildSpesDrawRemark,
  formatSpesFormName,
  getSpesAppointmentTiming,
  getSpesBeneficiaryType,
  groupSpesDrawPool,
  hasAllSpesCompletionReports,
} from '@/helpers/peso/provincialPeso/spesHelper'
import type {
  SpesAppointee,
  SpesAppointmentDetails,
  SpesAppointmentEntry,
  SpesAppointmentPageQuery,
  SpesAppointmentSummary,
  SpesAppointmentUpdate,
  SpesBeneficiary,
  SpesConcludeStatus,
  SpesFormInsert,
  SpesFormPageQuery,
  SpesFormReview,
  SpesFormRow,
  SpesFormUpdate,
  SpesLinkableJobseeker,
} from '@/types/peso/provincialPeso/spes'
import {
  SPES_COMPLETION_REPORTS,
  type SpesCompletionReportMap,
  type SpesCompletionReportType,
  type SpesDocumentAttachmentMap,
  type SpesDocumentKey,
  type SpesPendingAttachmentMap,
} from '@/types/common/spesForm'

export const useSpesStore = defineStore('pesoSpes', () => {
  const toastAlert = useToastAlert()
  const authStore = useAuthStore()

  // ─── State ───
  /** SPES applicants (`applicants.spes_form`): the page of the Applicants table on screen (migration 165) */
  const spesForms = ref<SpesFormRow[]>([])
  /** Forms matching the Applicants table's filters */
  const spesFormsTotal = ref(0)
  /** Every SPES form / the Pending ones, for the beneficiaries page summary */
  const spesFormCounts = ref<{ total: number; pending: number }>({ total: 0, pending: 0 })
  /** Municipalities on the forms, for the Applicants table filter */
  const spesFormMunicipalities = ref<string[]>([])
  /** Appoint picker, matching its search: approved applicants not yet enrolled… */
  const enrollableApplicants = shallowRef<SpesFormRow[]>([])
  /** …and former beneficiaries not yet appointed for the selected year — they can become SPES again */
  const reappointableBeneficiaries = shallowRef<SpesBeneficiary[]>([])
  /** The picker lists only the first ones; the rest are found by searching */
  const hasMoreAppointees = ref(false)
  /** Every Pending form: the randomizer's pool */
  const pendingForms = ref<SpesFormRow[]>([])
  /** The page of the selected year's appointments on screen, with their beneficiary (migration 204) */
  const yearAppointments = shallowRef<SpesAppointmentEntry[]>([])
  /** Appointments matching the table's filters */
  const yearAppointmentsTotal = ref(0)
  const appointmentSummary = ref<SpesAppointmentSummary>({
    appointed: 0,
    active: 0,
    completed: 0,
    returning: 0,
    expired: 0,
    expiringSoon: 0,
    years: [],
  })
  /** SPES year shown on the dashboard — each year is its own batch of appointments. */
  const selectedYear = ref(new Date().getFullYear())
  const jobseekers = ref<SpesLinkableJobseeker[]>([])

  const isLoadingForms = ref(false)
  const isLoadingBeneficiaries = ref(false)
  const isLoadingJobseekers = ref(false)
  const isSubmitting = ref(false)
  const isDeleting = ref(false)
  const formsError = ref<string | null>(null)
  /** Requirement attachments of the form being reviewed / edited. */
  const formAttachments = ref<SpesDocumentAttachmentMap>({})
  const attachmentsFormId = ref<string | null>(null)
  const isLoadingAttachments = ref(false)
  const beneficiariesError = ref<string | null>(null)
  /** Requirements with a file attached, per Pending form — decides who enters the randomizer draw. */
  const attachedDocKeysByForm = ref<Record<string, SpesDocumentKey[]>>({})
  const isLoadingDrawPool = ref(false)
  /** DTR / Accomplishment Report per appointment id. */
  const completionReports = ref<Record<string, SpesCompletionReportMap>>({})
  const isLoadingReports = ref(false)
  /** Report currently uploading or being removed. */
  const busyReportType = ref<SpesCompletionReportType | null>(null)

  // ─── UI Flags: SPES Applicants ───
  const viewingForm = ref<SpesFormRow | null>(null)
  const reviewingForm = ref<SpesFormRow | null>(null)
  const spesFormToDelete = ref<SpesFormRow | null>(null)

  // ─── UI Flags: SPES Appointments ───
  const isAppointmentFormOpen = ref(false)
  const editingAppointment = ref<SpesAppointmentEntry | null>(null)
  /** Appointee chosen before the form opens (re-appointing from the history dialog). */
  const presetAppointee = ref<SpesAppointee | null>(null)
  /** SPES form of the preset appointee: their name and home address */
  const presetForm = shallowRef<SpesFormRow | null>(null)
  const concludingAppointment = ref<SpesAppointmentEntry | null>(null)
  const appointmentToDelete = ref<SpesAppointmentEntry | null>(null)
  const historyBeneficiary = shallowRef<SpesBeneficiary | null>(null)
  const reportsAppointmentId = ref<string | null>(null)

  // ─── UI Flags: Randomizer ───
  const isDrawOpen = ref(false)
  /** Drawn applicants still waiting for their appointment, in draw order (the first is in the open form). */
  const drawAppointQueue = ref<string[]>([])
  const drawAppointTotal = ref(0)

  // ─── Getters ───
  /** Years that have appointments, plus the current and selected year, newest first. */
  const availableYears = computed(() =>
    [...new Set([new Date().getFullYear(), selectedYear.value, ...appointmentSummary.value.years])].sort((a, b) => b - a)
  )

  /** Pending applicants with their required documents attached (by student category), grouped by municipality. */
  const drawPool = computed(() => groupSpesDrawPool(pendingForms.value, attachedDocKeysByForm.value))

  /** Appointment whose completion reports dialog is open. */
  const reportsAppointment = computed(
    () => yearAppointments.value.find((entry) => entry.id === reportsAppointmentId.value) ?? null
  )

  /** Replaces a form everywhere it is shown (applicant list and joined beneficiary rows). */
  function syncForm(updated: SpesFormRow) {
    spesForms.value = spesForms.value.map((form) => (form.id === updated.id ? updated : form))
    pendingForms.value = pendingForms.value.map((form) => (form.id === updated.id ? updated : form))
    yearAppointments.value = yearAppointments.value.map((entry) =>
      entry.beneficiary.application_id === updated.id
        ? { ...entry, beneficiary: { ...entry.beneficiary, spes_form: updated } }
        : entry
    )
  }

  // ─── Actions: Fetch ───
  let lastFormQuery: SpesFormPageQuery = {
    search: '',
    status: '',
    municipality: '',
    sort: 'created_at',
    desc: true,
    pageIndex: 0,
    pageSize: 10,
  }
  // Incremented per fetch so a slow response for an old page/filter can't overwrite a newer one
  let formFetchSequence = 0

  /** One page of the Applicants table (the last query again when none is given) */
  async function fetchSpesForms(query: SpesFormPageQuery = lastFormQuery): Promise<void> {
    lastFormQuery = { ...query }
    const sequence = ++formFetchSequence
    isLoadingForms.value = true
    formsError.value = null
    try {
      const page = await spesService.fetchSpesFormPage(lastFormQuery)
      if (sequence !== formFetchSequence) return
      spesForms.value = page.rows
      spesFormsTotal.value = page.total
    } catch (error: any) {
      if (sequence !== formFetchSequence) return
      formsError.value = error.message
      toastAlert.error('Error', error.message)
    } finally {
      if (sequence === formFetchSequence) isLoadingForms.value = false
    }
  }

  async function fetchSpesFormMunicipalities(): Promise<void> {
    try {
      spesFormMunicipalities.value = await spesService.fetchSpesFormMunicipalities()
    } catch (error: any) {
      console.warn('[spesStore] Failed to load SPES municipalities:', error)
    }
  }

  async function fetchSpesFormCounts(): Promise<void> {
    try {
      spesFormCounts.value = await spesService.fetchSpesFormCounts()
    } catch (error: any) {
      toastAlert.error('Error', error.message)
    }
  }

  let appointeeSequence = 0

  /** The appoint picker's choices matching the search box (the first ones when empty) */
  async function fetchAppointees(search = ''): Promise<void> {
    const sequence = ++appointeeSequence
    try {
      const [forms, beneficiaries] = await Promise.all([
        spesService.searchEnrollableForms(search),
        spesService.searchReappointable(selectedYear.value, search),
      ])
      if (sequence !== appointeeSequence) return
      enrollableApplicants.value = forms
      reappointableBeneficiaries.value = beneficiaries
      if (!search.trim()) {
        hasMoreAppointees.value = forms.length >= SPES_APPOINTEE_LIMIT || beneficiaries.length >= SPES_APPOINTEE_LIMIT
      }
    } catch (error: any) {
      if (sequence === appointeeSequence) toastAlert.error('Error', error.message)
    }
  }

  let lastAppointmentQuery: Omit<SpesAppointmentPageQuery, 'year'> = {
    search: '',
    status: '',
    sort: 'name',
    desc: false,
    pageIndex: 0,
    pageSize: 10,
  }
  let appointmentSequence = 0
  let summarySequence = 0

  /** One page of the selected year's appointments (the last query again when none is given) */
  async function fetchAppointmentPage(query = lastAppointmentQuery): Promise<void> {
    lastAppointmentQuery = { ...query }
    const sequence = ++appointmentSequence
    isLoadingBeneficiaries.value = true
    beneficiariesError.value = null
    try {
      const page = await spesService.fetchAppointmentPage({ ...lastAppointmentQuery, year: selectedYear.value })
      if (sequence !== appointmentSequence) return
      yearAppointments.value = page.rows.map(({ appointment, beneficiary, availmentNumber }) => ({
        ...appointment,
        ...getSpesAppointmentTiming(appointment),
        beneficiary,
        availmentNumber,
      }))
      yearAppointmentsTotal.value = page.total
    } catch (error: any) {
      if (sequence !== appointmentSequence) return
      beneficiariesError.value = error.message
      toastAlert.error('Error', error.message)
    } finally {
      if (sequence === appointmentSequence) isLoadingBeneficiaries.value = false
    }
  }

  async function fetchAppointmentSummary(): Promise<void> {
    const sequence = ++summarySequence
    try {
      const summary = await spesService.fetchAppointmentSummary(selectedYear.value)
      if (sequence === summarySequence) appointmentSummary.value = summary
    } catch (error: any) {
      if (sequence === summarySequence) toastAlert.error('Error', error.message)
    }
  }

  /** The table, the counts and the appoint picker, after an appointment changed */
  const refreshAppointments = () => Promise.all([fetchAppointmentPage(), fetchAppointmentSummary(), fetchAppointees()])

  // Incremented per search so a slow answer for older text can't replace a newer one
  let jobseekerSearchSequence = 0

  /** The jobseeker accounts matching the search box (the first ones when empty), read from the database */
  async function fetchJobseekers(search = ''): Promise<void> {
    const sequence = ++jobseekerSearchSequence
    // Only the first load blocks the picker; searches update the list in place
    if (!search) isLoadingJobseekers.value = true
    try {
      const rows = await spesService.fetchLinkableJobseekers(search)
      if (sequence === jobseekerSearchSequence) jobseekers.value = rows
    } catch (error: any) {
      toastAlert.error('Error', error.message)
    } finally {
      if (!search) isLoadingJobseekers.value = false
    }
  }

  /** The jobseeker account a form belongs to; null when it has none or could not be read */
  async function fetchJobseekerByProfileId(profileId: string | null): Promise<SpesLinkableJobseeker | null> {
    if (!profileId) return null
    try {
      return await spesService.fetchLinkableJobseekerByProfileId(profileId)
    } catch (error: any) {
      toastAlert.error('Error', error.message)
      return null
    }
  }

  /** Loads one form for the entry page; null when it could not be loaded. */
  async function fetchSpesFormById(formId: string): Promise<SpesFormRow | null> {
    isLoadingForms.value = true
    try {
      return await spesService.fetchSpesFormById(formId)
    } catch (error: any) {
      toastAlert.error('Error', error.message)
      return null
    } finally {
      isLoadingForms.value = false
    }
  }

  async function fetchFormAttachments(formId: string): Promise<void> {
    attachmentsFormId.value = formId
    formAttachments.value = {}
    isLoadingAttachments.value = true
    try {
      const attachments = await spesAttachmentService.fetchAttachments(formId)
      // Ignore a slower response for a form that is no longer open
      if (attachmentsFormId.value === formId) formAttachments.value = attachments
    } catch (error: any) {
      toastAlert.error('Error', error.message)
    } finally {
      if (attachmentsFormId.value === formId) isLoadingAttachments.value = false
    }
  }

  /**
   * Uploads the picked files and drops attachments of unchecked requirements. Attachments are
   * optional for PESO, so a failure is reported without undoing the saved form.
   */
  async function syncFormAttachments(form: SpesFormRow, pendingAttachments: SpesPendingAttachmentMap) {
    try {
      const uploaderId = authStore.user?.id
      if (!uploaderId) throw new Error('Your session has expired. Sign in again to upload attachments.')
      const checked: Partial<Record<SpesDocumentKey, boolean>> = form
      await spesAttachmentService.syncAttachments({
        formId: form.id,
        profileId: form.profile_id,
        uploaderId,
        checked,
        pending: pendingAttachments,
      })
    } catch (error: any) {
      toastAlert.error('Attachments not saved', `The SPES form was saved, but its attachments were not: ${error.message}`)
    }
  }

  // ─── Actions: Randomizer draw ───

  /** Reloads the applicants and which documents each Pending one has attached. */
  async function fetchDrawPool(): Promise<void> {
    isLoadingDrawPool.value = true
    try {
      pendingForms.value = await spesService.fetchPendingForms()
      const pendingIds = pendingForms.value.map((form) => form.id)
      attachedDocKeysByForm.value = await spesAttachmentService.fetchAttachedKeysByForm(pendingIds)
    } catch (error: any) {
      toastAlert.error('Error', error.message)
    } finally {
      isLoadingDrawPool.value = false
    }
  }

  /**
   * Approves the drawn applicants (the others stay Pending), then closes the draw and opens the
   * appointment form for each of them in draw order.
   */
  async function approveDrawWinners(formIds: string[], municipality: string): Promise<boolean> {
    if (!formIds.length) return false
    isSubmitting.value = true
    try {
      const approved = await spesService.approveDrawnForms(formIds, buildSpesDrawRemark(municipality))
      approved.forEach(syncForm)
      const skipped = formIds.length - approved.length
      toastAlert.success(
        'Applicants selected',
        `${approved.length} applicant(s) from ${municipality} are approved. Fill in their appointments next.` +
          (skipped ? ` ${skipped} were already reviewed and were left unchanged.` : '')
      )
      startDrawAppointments(formIds, approved)
      return true
    } catch (error: any) {
      toastAlert.error('Error', error.message)
      return false
    } finally {
      isSubmitting.value = false
    }
  }

  // ─── Actions: Completion reports (DTR / Accomplishment Report) ───

  async function fetchCompletionReports(appointmentIds: string[]): Promise<void> {
    if (!appointmentIds.length) return
    isLoadingReports.value = true
    try {
      const reports = await spesCompletionReportService.fetchReports(appointmentIds)
      const next = { ...completionReports.value }
      for (const id of appointmentIds) next[id] = reports[id] ?? {}
      completionReports.value = next
    } catch (error: any) {
      toastAlert.error('Error', error.message)
    } finally {
      isLoadingReports.value = false
    }
  }

  async function uploadCompletionReport(type: SpesCompletionReportType, file: File): Promise<boolean> {
    const target = reportsAppointment.value
    const uploaderId = authStore.user?.id
    if (!target) return false
    if (!uploaderId) {
      toastAlert.error('Session expired', 'Sign in again to upload the report.')
      return false
    }

    busyReportType.value = type
    try {
      await spesCompletionReportService.uploadReport({ appointmentId: target.id, type, file, uploaderId })
      await fetchCompletionReports([target.id])
      const label = SPES_COMPLETION_REPORTS.find((report) => report.key === type)?.label ?? 'Report'
      toastAlert.success('Report uploaded', `${label} saved for ${formatSpesFormName(target.beneficiary.spes_form)}.`)
      return true
    } catch (error: any) {
      toastAlert.error('Error', error.message)
      return false
    } finally {
      busyReportType.value = null
    }
  }

  async function removeCompletionReport(type: SpesCompletionReportType): Promise<boolean> {
    const target = reportsAppointment.value
    const report = target ? completionReports.value[target.id]?.[type] : undefined
    if (!target || !report) return false

    busyReportType.value = type
    try {
      await spesCompletionReportService.removeReport(report.id, report.path)
      await fetchCompletionReports([target.id])
      toastAlert.success('Report removed', 'Upload a new PDF before marking the appointment as Completed.')
      return true
    } catch (error: any) {
      toastAlert.error('Error', error.message)
      return false
    } finally {
      busyReportType.value = null
    }
  }

  // ─── Actions: SPES Applicants (applicants.spes_form) ───
  async function createSpesForm(payload: SpesFormInsert, pendingAttachments: SpesPendingAttachmentMap = {}): Promise<boolean> {
    isSubmitting.value = true
    try {
      const created = await spesService.createSpesForm(payload)
      spesForms.value = [created, ...spesForms.value]
      await syncFormAttachments(created, pendingAttachments)
      toastAlert.success('Applicant added', `${formatSpesFormName(created)} has been added as a SPES applicant.`)
      return true
    } catch (error: any) {
      toastAlert.error('Error', error.message)
      return false
    } finally {
      isSubmitting.value = false
    }
  }

  async function updateSpesForm(
    formId: string,
    payload: SpesFormUpdate,
    pendingAttachments: SpesPendingAttachmentMap = {}
  ): Promise<boolean> {
    isSubmitting.value = true
    try {
      const updated = await spesService.updateSpesForm(formId, payload)
      syncForm(updated)
      await syncFormAttachments(updated, pendingAttachments)
      toastAlert.success('SPES form updated', `${formatSpesFormName(updated)}'s SPES form has been updated.`)
      return true
    } catch (error: any) {
      toastAlert.error('Error', error.message)
      return false
    } finally {
      isSubmitting.value = false
    }
  }

  async function reviewSpesForm(review: SpesFormReview): Promise<boolean> {
    const target = reviewingForm.value
    if (!target) return false

    isSubmitting.value = true
    try {
      const updated = await spesService.reviewSpesForm(target.id, review)
      syncForm(updated)
      reviewingForm.value = null
      toastAlert.success('Applicant updated', `${formatSpesFormName(updated)} is now ${updated.status}.`)
      return true
    } catch (error: any) {
      toastAlert.error('Error', error.message)
      return false
    } finally {
      isSubmitting.value = false
    }
  }

  async function deleteSpesForm(): Promise<boolean> {
    const target = spesFormToDelete.value
    if (!target) return false

    isDeleting.value = true
    try {
      // Collect the attachment paths first: the requirement / media rows cascade with the form
      const filePaths = await spesAttachmentService.fetchFilePaths(target.id)
      await spesService.deleteSpesForm(target.id)
      await spesAttachmentService.removeFiles(filePaths)
      // The beneficiary record is cascade-deleted with the form
      spesForms.value = spesForms.value.filter((form) => form.id !== target.id)
      // Pull the next form up into the page
      void fetchSpesForms()
      spesFormToDelete.value = null
      toastAlert.success('Applicant deleted', `${formatSpesFormName(target)}'s SPES application has been deleted.`)
      return true
    } catch (error: any) {
      toastAlert.error('Error', error.message)
      return false
    } finally {
      isDeleting.value = false
    }
  }

  // ─── Actions: SPES Appointments ───

  /**
   * Appoints someone for a SPES year: an approved applicant is enrolled as a beneficiary first,
   * a former beneficiary just gets a new appointment for the year.
   */
  async function appointSpes(appointee: SpesAppointee, details: SpesAppointmentDetails): Promise<boolean> {
    isSubmitting.value = true
    try {
      const decidedBy = authStore.user?.id ?? null
      let updated: SpesBeneficiary
      if (appointee.kind === 'applicant') {
        const form =
          enrollableApplicants.value.find((f) => f.id === appointee.formId) ??
          (await spesService.fetchSpesFormById(appointee.formId))
        updated = await spesService.enrollBeneficiary(appointee.formId, getSpesBeneficiaryType(form), details, decidedBy)
      } else {
        await spesService.createAppointment(appointee.spesId, details, decidedBy)
        updated = await spesService.fetchBeneficiaryById(appointee.spesId)
      }
      void refreshAppointments()
      toastAlert.success(
        'SPES appointment saved',
        `${formatSpesFormName(updated.spes_form)} has been appointed for SPES ${details.spes_year}.`
      )
      if (!(await openNextDrawAppointment())) closeAppointmentDialog(true)
      return true
    } catch (error: any) {
      toastAlert.error('Error', error.message)
      return false
    } finally {
      isSubmitting.value = false
    }
  }

  async function updateAppointment(payload: SpesAppointmentUpdate): Promise<boolean> {
    const target = editingAppointment.value
    if (!target) return false

    isSubmitting.value = true
    try {
      await spesService.updateAppointment(target.id, payload)
      const updated = await spesService.fetchBeneficiaryById(target.spes_id)
      void refreshAppointments()
      closeAppointmentDialog(true)
      toastAlert.success('Appointment updated', `${formatSpesFormName(updated.spes_form)}'s SPES appointment has been updated.`)
      return true
    } catch (error: any) {
      toastAlert.error('Error', error.message)
      return false
    } finally {
      isSubmitting.value = false
    }
  }

  async function concludeAppointment(status: SpesConcludeStatus, notes: string | null): Promise<boolean> {
    const target = concludingAppointment.value
    if (!target) return false
    // Also enforced by the trg_spes_appointment_guard_completion trigger (migration 016)
    if (status === 'Completed' && !hasAllSpesCompletionReports(completionReports.value[target.id])) {
      toastAlert.error(
        'Reports required',
        'Upload the DTR and Accomplishment Report (PDF) before marking this appointment as Completed.'
      )
      return false
    }

    isSubmitting.value = true
    try {
      await spesService.concludeAppointment(target.id, status, notes, authStore.user?.id ?? null)
      const updated = await spesService.fetchBeneficiaryById(target.spes_id)
      void refreshAppointments()
      concludingAppointment.value = null
      toastAlert.success(
        'Appointment concluded',
        `${formatSpesFormName(updated.spes_form)}'s SPES ${target.spes_year} appointment is now ${status}.`
      )
      return true
    } catch (error: any) {
      toastAlert.error('Error', error.message)
      return false
    } finally {
      isSubmitting.value = false
    }
  }

  /**
   * Removes an appointment. When it was the beneficiary's only one, the beneficiary record goes
   * too, so the approved applicant can be enrolled again from scratch.
   */
  async function deleteAppointment(): Promise<boolean> {
    const target = appointmentToDelete.value
    if (!target) return false

    isDeleting.value = true
    try {
      // Collect the report paths first: the report rows cascade with the appointment
      const reportPaths = await spesCompletionReportService.fetchFilePaths([target.id])
      await spesService.deleteAppointment(target.id)
      await spesCompletionReportService.removeFiles(reportPaths)
      const name = formatSpesFormName(target.beneficiary.spes_form)
      if (target.beneficiary.appointments.length <= 1) {
        await spesService.deleteSpes(target.spes_id)
      }
      void refreshAppointments()
      appointmentToDelete.value = null
      toastAlert.success('Appointment removed', `${name} has been removed from SPES ${target.spes_year}.`)
      return true
    } catch (error: any) {
      toastAlert.error('Error', error.message)
      return false
    } finally {
      isDeleting.value = false
    }
  }

  // ─── UI Actions: SPES Applicants ───
  function openApplicantDetails(row: SpesFormRow) {
    viewingForm.value = row
  }

  function closeApplicantDetails() {
    viewingForm.value = null
  }

  function openReviewDialog(row: SpesFormRow) {
    reviewingForm.value = row
    void fetchFormAttachments(row.id)
  }

  function closeReviewDialog() {
    if (isSubmitting.value) return
    reviewingForm.value = null
  }

  function requestDeleteSpesForm(row: SpesFormRow) {
    spesFormToDelete.value = row
  }

  function cancelDeleteSpesForm() {
    if (isDeleting.value) return
    spesFormToDelete.value = null
  }

  // ─── UI Actions: SPES Appointments ───
  function setSelectedYear(year: number) {
    if (year === selectedYear.value) return
    selectedYear.value = year
    // Never show one year's rows under another
    yearAppointments.value = []
    yearAppointmentsTotal.value = 0
  }

  function openAppointDialog(appointee: SpesAppointee | null = null, form: SpesFormRow | null = null) {
    editingAppointment.value = null
    presetAppointee.value = appointee
    presetForm.value = form
    isAppointmentFormOpen.value = true
  }

  function openEditAppointmentDialog(entry: SpesAppointmentEntry) {
    presetAppointee.value = null
    presetForm.value = null
    editingAppointment.value = entry
    isAppointmentFormOpen.value = true
  }

  function closeAppointmentDialog(force = false) {
    if (isSubmitting.value && !force) return
    // Closing the form stops the draw queue; the rest stay Approved and can be appointed later
    drawAppointQueue.value = []
    drawAppointTotal.value = 0
    isAppointmentFormOpen.value = false
    editingAppointment.value = null
    presetAppointee.value = null
    presetForm.value = null
  }

  function openConcludeDialog(entry: SpesAppointmentEntry) {
    concludingAppointment.value = entry
    // Completed needs both reports, so make sure they are current
    void fetchCompletionReports([entry.id])
  }

  function closeConcludeDialog() {
    if (isSubmitting.value) return
    concludingAppointment.value = null
  }

  function requestDeleteAppointment(entry: SpesAppointmentEntry) {
    appointmentToDelete.value = entry
  }

  function cancelDeleteAppointment() {
    if (isDeleting.value) return
    appointmentToDelete.value = null
  }

  function openReportsDialog(entry: SpesAppointmentEntry) {
    reportsAppointmentId.value = entry.id
    void fetchCompletionReports([entry.id])
  }

  function closeReportsDialog() {
    if (busyReportType.value) return
    reportsAppointmentId.value = null
  }

  // ─── UI Actions: Randomizer ───
  function openDrawDialog() {
    isDrawOpen.value = true
    void fetchDrawPool()
  }

  function closeDrawDialog() {
    if (isSubmitting.value) return
    isDrawOpen.value = false
  }

  /** Closes the draw and appoints the just-approved applicants one after another, in draw order. */
  function startDrawAppointments(formIds: string[], approved: SpesFormRow[]) {
    const queue = formIds.flatMap((id) => approved.find((form) => form.id === id) ?? [])
    if (!queue.length) return
    isDrawOpen.value = false
    drawAppointQueue.value = queue.map((form) => form.id)
    drawAppointTotal.value = queue.length
    openAppointDialog({ kind: 'applicant', formId: queue[0]!.id }, queue[0])
  }

  /** Moves the open form on to the next drawn applicant; false when the queue is done. */
  async function openNextDrawAppointment(): Promise<boolean> {
    const waiting = drawAppointQueue.value.slice(1)
    if (!waiting.length) return false
    // Skip anyone enrolled in the meantime
    const enrollable = new Map((await spesService.fetchEnrollableByIds(waiting)).map((form) => [form.id, form]))
    const next = waiting.filter((id) => enrollable.has(id))
    if (!next.length) return false
    drawAppointQueue.value = next
    editingAppointment.value = null
    presetAppointee.value = { kind: 'applicant', formId: next[0]! }
    presetForm.value = enrollable.get(next[0]!) ?? null
    return true
  }

  function openHistoryDialog(beneficiary: SpesBeneficiary) {
    historyBeneficiary.value = beneficiary
  }

  function closeHistoryDialog() {
    historyBeneficiary.value = null
  }

  return {
    spesForms,
    spesFormsTotal,
    spesFormCounts,
    spesFormMunicipalities,
    fetchSpesFormMunicipalities,
    fetchSpesFormCounts,
    fetchAppointees,
    hasMoreAppointees,
    presetForm,
    yearAppointmentsTotal,
    appointmentSummary,
    fetchAppointmentPage,
    fetchAppointmentSummary,
    jobseekers,
    fetchJobseekerByProfileId,
    isLoadingForms,
    isLoadingBeneficiaries,
    isLoadingJobseekers,
    isSubmitting,
    isDeleting,
    formsError,
    beneficiariesError,
    formAttachments,
    isLoadingAttachments,
    viewingForm,
    reviewingForm,
    spesFormToDelete,
    selectedYear,
    isAppointmentFormOpen,
    editingAppointment,
    presetAppointee,
    concludingAppointment,
    appointmentToDelete,
    historyBeneficiary,
    availableYears,
    yearAppointments,
    reappointableBeneficiaries,
    enrollableApplicants,
    drawPool,
    isLoadingDrawPool,
    isDrawOpen,
    drawAppointQueue,
    drawAppointTotal,
    completionReports,
    isLoadingReports,
    busyReportType,
    reportsAppointment,
    fetchDrawPool,
    approveDrawWinners,
    fetchCompletionReports,
    uploadCompletionReport,
    removeCompletionReport,
    openReportsDialog,
    closeReportsDialog,
    openDrawDialog,
    closeDrawDialog,
    fetchSpesForms,
    fetchJobseekers,
    fetchSpesFormById,
    fetchFormAttachments,
    createSpesForm,
    updateSpesForm,
    reviewSpesForm,
    deleteSpesForm,
    appointSpes,
    updateAppointment,
    concludeAppointment,
    deleteAppointment,
    openApplicantDetails,
    closeApplicantDetails,
    openReviewDialog,
    closeReviewDialog,
    requestDeleteSpesForm,
    cancelDeleteSpesForm,
    setSelectedYear,
    openAppointDialog,
    openEditAppointmentDialog,
    closeAppointmentDialog,
    openConcludeDialog,
    closeConcludeDialog,
    requestDeleteAppointment,
    cancelDeleteAppointment,
    openHistoryDialog,
    closeHistoryDialog,
  }
})
