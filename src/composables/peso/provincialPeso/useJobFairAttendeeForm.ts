import { computed, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute, useRouter } from 'vue-router'
import { useForm } from 'vee-validate'
import { toTypedSchema } from '@vee-validate/zod'
import { watchDebounced } from '@vueuse/core'
import * as z from 'zod'
import { useJobFairAttendeeStore } from '@/stores/peso/provincialPeso/jobFairAttendeeStore'
import { formatRegistryName, getRegistryPhone, jobFairSectionRoute } from '@/helpers/peso/provincialPeso/jobFairHelper'
import {
  JOB_FAIR_APPLICANT_STATUSES,
  type JobFairApplicantStatus,
  type JobFairRegistryApplicant,
} from '@/types/peso/provincialPeso/jobFair'
import { usePesoScope } from '@/composables/peso/usePesoScope'

const REGISTRY_SEARCH_MIN_LENGTH = 2

const attendeeSchema = toTypedSchema(
  z.object({
    applicantId: z.string({ required_error: 'Select an applicant from the registry.' }).min(1, 'Select an applicant from the registry.'),
    status: z.enum(JOB_FAIR_APPLICANT_STATUSES),
    remarks: z.string().trim().optional(),
  })
)

type AttendeeFormValues = {
  applicantId: string
  status: JobFairApplicantStatus
  remarks: string
}

const initialValues = (): AttendeeFormValues => ({ applicantId: '', status: 'Attended', remarks: '' })

/**
 * Add / Edit Attendee page (routes provincial-peso-job-fair-attendee-new / -edit). The attendee
 * comes from the route, so the page also works after a reload; saving returns to the Attendees tab.
 */
export function useJobFairAttendeeForm() {
  const { pesoRoute } = usePesoScope()
  const route = useRoute()
  const router = useRouter()
  const store = useJobFairAttendeeStore()
  const { jobFairId: loadedJobFairId, attendees, isLoading, isSubmitting } = storeToRefs(store)
  const { loadAttendees, createAttendee, updateAttendee, searchRegistryApplicants } = store

  const jobFairId = computed(() => String(route.params.jobFairId ?? ''))
  const attendeeId = computed(() => (route.params.attendeeId ? String(route.params.attendeeId) : null))
  const backTo = computed(() => jobFairSectionRoute(jobFairId.value, 'attendees', pesoRoute))

  const { handleSubmit, resetForm, setFieldValue } = useForm({
    validationSchema: attendeeSchema,
    initialValues: initialValues(),
  })

  const isEditMode = computed(() => attendeeId.value !== null)
  const editingAttendee = computed(() =>
    attendeeId.value ? (attendees.value.find((row) => row.id === attendeeId.value) ?? null) : null
  )
  const isNotFound = computed(() => isEditMode.value && !isLoading.value && !editingAttendee.value)

  // ─── Registry Applicant ───
  const selectedApplicant = ref<JobFairRegistryApplicant | null>(null)
  const registrySearchTerm = ref('')
  const registryResults = ref<JobFairRegistryApplicant[]>([])
  const isSearchingRegistry = ref(false)

  /** Applicants already listed for this job fair — shown but not selectable. */
  const listedApplicantIds = computed(() => new Set(attendees.value.map((row) => row.applicant_id)))

  watchDebounced(
    registrySearchTerm,
    async (term) => {
      if (term.trim().length < REGISTRY_SEARCH_MIN_LENGTH) {
        registryResults.value = []
        return
      }
      isSearchingRegistry.value = true
      try {
        registryResults.value = await searchRegistryApplicants(term)
      } finally {
        isSearchingRegistry.value = false
      }
    },
    { debounce: 300 }
  )

  function selectApplicant(applicant: JobFairRegistryApplicant | null) {
    selectedApplicant.value = applicant
    setFieldValue('applicantId', applicant?.id ?? '')
  }

  /** The Combobox emits its value untyped */
  const pickApplicant = (value: unknown) => selectApplicant((value as JobFairRegistryApplicant | null) ?? null)

  /** Loads this job fair's attendees when they are not in the store yet (reload, shared link) */
  async function ensureAttendees() {
    if (!jobFairId.value) return
    if (loadedJobFairId.value !== jobFairId.value || (attendeeId.value && !editingAttendee.value)) {
      await loadAttendees(jobFairId.value)
    }
  }

  // Fill the form from the attendee in the route (or blank values) once it is available
  watch([jobFairId, attendeeId], () => void ensureAttendees(), { immediate: true })
  watch(() => editingAttendee.value?.id, () => fillForm(), { immediate: true })

  function fillForm() {
    const row = editingAttendee.value
    resetForm({
      values: row
        ? { applicantId: row.applicant_id, status: row.status as JobFairApplicantStatus, remarks: row.remarks ?? '' }
        : initialValues(),
    })
    selectedApplicant.value = row?.applicant ?? null
    registrySearchTerm.value = ''
    registryResults.value = []
  }

  const cancel = () => router.push(backTo.value)

  const submitAttendee = handleSubmit(async (formValues) => {
    if (!jobFairId.value) return
    const remarks = formValues.remarks?.trim() || null

    const saved = editingAttendee.value
      ? // The applicant is fixed once listed; only attendance details change
        await updateAttendee(editingAttendee.value.id, { status: formValues.status, remarks })
      : await createAttendee({
          job_fair_id: jobFairId.value,
          applicant_id: formValues.applicantId,
          status: formValues.status,
          remarks,
        })
    if (saved) await router.push(backTo.value)
  })

  return {
    backTo,
    isLoading,
    isNotFound,
    isSubmitting,
    isEditMode,
    selectedApplicant,
    registrySearchTerm,
    registryResults,
    isSearchingRegistry,
    listedApplicantIds,
    registrySearchMinLength: REGISTRY_SEARCH_MIN_LENGTH,
    statusOptions: JOB_FAIR_APPLICANT_STATUSES,
    pickApplicant,
    formatRegistryName,
    getRegistryPhone,
    cancel,
    submitAttendee,
  }
}
