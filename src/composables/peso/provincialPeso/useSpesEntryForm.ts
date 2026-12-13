import { computed, onMounted, ref, watch } from 'vue'
import { useDebounceFn } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { useRoute, useRouter } from 'vue-router'
import { useSpesStore } from '@/stores/peso/provincialPeso/spesStore'
import { useSpesFormSteps } from '@/composables/common/useSpesFormSteps'
import {
  buildSpesFormPayload,
  createEmptySpesFormValues,
  toSpesFormValues,
} from '@/helpers/common/spesFormHelper'
import { SPES_CIVIL_STATUS_OPTIONS, SPES_SEX_OPTIONS } from '@/types/common/spesForm'
import type { SpesFormRow, SpesLinkableJobseeker } from '@/types/peso/provincialPeso/spes'
import { usePesoScope } from '@/composables/peso/usePesoScope'

const formatJobseekerName = (jobseeker: SpesLinkableJobseeker) =>
  [jobseeker.surname, [jobseeker.first_name, jobseeker.middle_name].filter(Boolean).join(' ')].filter(Boolean).join(', ')

export function useSpesEntryForm() {
  const { pesoRoute } = usePesoScope()
  const route = useRoute()
  const router = useRouter()
  const store = useSpesStore()
  const { jobseekers, isLoadingJobseekers, isLoadingForms, isSubmitting, formAttachments } = storeToRefs(store)
  const { fetchJobseekers, fetchJobseekerByProfileId, fetchSpesFormById, fetchFormAttachments, createSpesForm, updateSpesForm } = store

  // Attachments are optional for PESO staff encoding a form
  const form = useSpesFormSteps()

  const formId = computed(() => (typeof route.params.id === 'string' ? route.params.id : null))
  const isEditMode = computed(() => formId.value !== null)
  const editingForm = ref<SpesFormRow | null>(null)
  const loadError = ref<string | null>(null)

  /** PESO review status of the applicant being edited. */
  const applicantStatus = computed(() => (editingForm.value ? editingForm.value.status || 'Pending' : null))

  // ─── Linked jobseeker account ───
  const selectedJobseeker = ref<SpesLinkableJobseeker | null>(null)
  const jobseekerSearch = ref('')
  const jobseekerError = ref<string | null>(null)

  // The database returns the matches (at most 50; staff narrow it down by typing)
  const filteredJobseekers = computed(() => jobseekers.value)

  const searchJobseekers = useDebounceFn((text: string) => fetchJobseekers(text.trim()), 300)
  watch(jobseekerSearch, (text) => {
    void searchJobseekers(text)
  })

  /** Fills personal fields that are still blank from the selected jobseeker's record. */
  const selectJobseeker = (jobseeker: SpesLinkableJobseeker | null) => {
    selectedJobseeker.value = jobseeker
    jobseekerError.value = null
    if (!jobseeker) return

    const { values, setFieldValue } = form
    const fillIfBlank = (
      field: 'surname' | 'first_name' | 'middle_name' | 'date_of_birth' | 'contact_number' | 'email_address',
      value: string | null | undefined
    ) => {
      if (!values[field] && value) setFieldValue(field, value)
    }
    fillIfBlank('surname', jobseeker.surname)
    fillIfBlank('first_name', jobseeker.first_name)
    fillIfBlank('middle_name', jobseeker.middle_name)
    fillIfBlank('date_of_birth', jobseeker.date_of_birth)
    fillIfBlank('contact_number', jobseeker.contact_numbers?.[0])
    fillIfBlank('email_address', jobseeker.email)

    const sex = SPES_SEX_OPTIONS.find((o) => o.toLowerCase() === (jobseeker.sex ?? '').toLowerCase())
    if (!values.sex && sex) setFieldValue('sex', sex)
    const civilStatus = SPES_CIVIL_STATUS_OPTIONS.find(
      (o) => o.toLowerCase() === (jobseeker.civil_status ?? '').toLowerCase()
    )
    if (!values.civil_status && civilStatus) setFieldValue('civil_status', civilStatus)
  }

  // ─── Load ───
  const loadEntry = async () => {
    loadError.value = null
    const jobseekersLoaded = fetchJobseekers()

    if (!formId.value) {
      form.loadValues(createEmptySpesFormValues())
      form.loadAttachments({})
      await jobseekersLoaded
      return
    }

    const [row] = await Promise.all([
      fetchSpesFormById(formId.value),
      jobseekersLoaded,
      fetchFormAttachments(formId.value),
    ])
    if (!row) {
      loadError.value = 'This SPES form could not be loaded. It may have been deleted.'
      return
    }
    editingForm.value = row
    form.loadValues(toSpesFormValues(row))
    form.loadAttachments(formAttachments.value)
    selectedJobseeker.value =
      jobseekers.value.find((j) => j.profile_id === row.profile_id) ?? (await fetchJobseekerByProfileId(row.profile_id))
  }

  onMounted(() => {
    void loadEntry()
  })

  // ─── Submit ───
  const backToList = () => router.push({ name: pesoRoute('provincial-peso-spes-applicants') })

  const submitEntry = form.createSubmitHandler(async (formValues) => {
    const payload = buildSpesFormPayload(formValues)

    if (editingForm.value) {
      const profileId = selectedJobseeker.value?.profile_id ?? editingForm.value.profile_id
      const saved = await updateSpesForm(
        editingForm.value.id,
        { ...payload, profile_id: profileId },
        form.pendingAttachments.value
      )
      if (saved) await backToList()
      return
    }

    if (!selectedJobseeker.value) {
      jobseekerError.value = 'Select the jobseeker account this SPES form belongs to.'
      form.currentStep.value = 1
      return
    }
    const created = await createSpesForm(
      { ...payload, profile_id: selectedJobseeker.value.profile_id },
      form.pendingAttachments.value
    )
    if (created) await backToList()
  })

  return {
    form,
    isEditMode,
    isLoading: computed(() => isLoadingForms.value),
    isSubmitting,
    loadError,
    applicantStatus,
    // jobseeker link
    selectedJobseeker,
    jobseekerSearch,
    jobseekerError,
    filteredJobseekers,
    isLoadingJobseekers,
    formatJobseekerName,
    selectJobseeker,
    // actions
    backToList,
    submitEntry,
  }
}
