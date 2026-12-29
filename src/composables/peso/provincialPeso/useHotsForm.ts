import { computed, ref, shallowRef, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute, useRouter } from 'vue-router'
import { useForm } from 'vee-validate'
import { toTypedSchema } from '@vee-validate/zod'
import { watchDebounced } from '@vueuse/core'
import { format } from 'date-fns'
import { isFutureDay } from '@/helpers/common/dateRuleHelper'
import * as z from 'zod'
import { useHotsStore } from '@/stores/peso/provincialPeso/hotsStore'
import {
  formatRegistryName,
  getRegistryPhone,
  getVacancySlotsLeft,
  jobFairSectionRoute,
} from '@/helpers/peso/provincialPeso/jobFairHelper'
import type { HotsInsert, JobFairRegistryApplicant, HotsWithDetails } from '@/types/peso/provincialPeso/jobFair'
import { usePesoScope } from '@/composables/peso/usePesoScope'

export const HOTS_APPLICANT_SOURCES = ['registry', 'walk-in'] as const
export type HotsApplicantSource = (typeof HOTS_APPLICANT_SOURCES)[number]

const REGISTRY_SEARCH_MIN_LENGTH = 2

/** Who was hired, typed in for a walk-in (not in the registry) */
const WALK_IN_FIELDS = [
  { name: 'firstName', label: 'First Name', placeholder: 'Juan' },
  { name: 'middleName', label: 'Middle Name', placeholder: 'Optional' },
  { name: 'lastName', label: 'Last Name', placeholder: 'Dela Cruz' },
  { name: 'contactPhone', label: 'Contact Number', placeholder: '09XX XXX XXXX', type: 'tel' },
  { name: 'email', label: 'Email Address', placeholder: 'Optional', type: 'email' },
] as const

const hotsSchema = toTypedSchema(
  z
    .object({
      participantId: z.string({ required_error: 'Select the hiring employer.' }).min(1, 'Select the hiring employer.'),
      jobFairVacancyId: z.string({ required_error: 'Select the vacancy filled.' }).min(1, 'Select the vacancy filled.'),
      applicantSource: z.enum(HOTS_APPLICANT_SOURCES),
      applicantId: z.string().optional(),
      firstName: z.string().trim().optional(),
      middleName: z.string().trim().optional(),
      lastName: z.string().trim().optional(),
      contactPhone: z.string().trim().optional(),
      email: z.union([z.literal(''), z.string().trim().email('Enter a valid email address.')]).optional(),
      hiredDate: z
        .string()
        .min(1, 'Hired date is required.')
        .refine((value) => !isFutureDay(value), 'Hired date cannot be in the future.'),
      remarks: z.string().trim().optional(),
    })
    .superRefine((values, ctx) => {
      if (values.applicantSource === 'registry') {
        if (!values.applicantId) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['applicantId'], message: 'Select an applicant from the registry.' })
        }
        return
      }
      // Walk-ins are not in the registry, so PESO enters who was hired
      if (!values.firstName) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['firstName'], message: 'First name is required.' })
      if (!values.lastName) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['lastName'], message: 'Last name is required.' })
      if (!values.contactPhone) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['contactPhone'], message: 'Contact number is required.' })
      }
    })
)

type HotsFormValues = {
  participantId: string
  jobFairVacancyId: string
  applicantSource: HotsApplicantSource
  applicantId: string | undefined
  firstName: string
  middleName: string
  lastName: string
  contactPhone: string
  email: string
  hiredDate: string
  remarks: string
}

const today = () => format(new Date(), 'yyyy-MM-dd')

const initialValues = (): HotsFormValues => ({
  participantId: '',
  jobFairVacancyId: '',
  applicantSource: 'registry',
  applicantId: undefined,
  firstName: '',
  middleName: '',
  lastName: '',
  contactPhone: '',
  email: '',
  hiredDate: today(),
  remarks: '',
})

function toFormValues(row: HotsWithDetails): HotsFormValues {
  return {
    participantId: row.participant_id,
    jobFairVacancyId: row.job_fair_vacancy_id,
    applicantSource: row.applicant_id ? 'registry' : 'walk-in',
    applicantId: row.applicant_id ?? undefined,
    firstName: row.applicant_first_name,
    middleName: row.applicant_middle_name ?? '',
    lastName: row.applicant_last_name,
    contactPhone: row.applicant_contact_phone,
    email: row.applicant_email ?? '',
    hiredDate: row.hired_date.slice(0, 10),
    remarks: row.remarks ?? '',
  }
}

/** The registry details already copied onto a saved hire, so editing shows them without a lookup. */
function toRegistryApplicant(row: HotsWithDetails): JobFairRegistryApplicant | null {
  if (!row.applicant_id) return null
  return {
    id: row.applicant_id,
    profile_id: row.applicant_profile_id,
    first_name: row.applicant_first_name,
    middle_name: row.applicant_middle_name,
    surname: row.applicant_last_name,
    suffix: null,
    sex: null,
    email: row.applicant_email,
    contact_numbers: [row.applicant_contact_phone],
  }
}

const orNull = (value?: string | null) => (value && value.trim() ? value.trim() : null)

/**
 * Record / Edit Hire page (routes provincial-peso-job-fair-hire-new / -edit). The hire comes from
 * the route, so the page also works after a reload; saving returns to the Hired on the Spot tab.
 */
export function useHotsForm() {
  const { pesoRoute } = usePesoScope()
  const route = useRoute()
  const router = useRouter()
  const store = useHotsStore()
  const { vacancyOptions, isSubmitting } = storeToRefs(store)
  const { loadVacancyOptions, fetchHire, createHire, updateHire, searchRegistryApplicants } = store

  const jobFairId = computed(() => String(route.params.jobFairId ?? ''))
  const hireId = computed(() => (route.params.hireId ? String(route.params.hireId) : null))
  const backTo = computed(() => jobFairSectionRoute(jobFairId.value, 'hots', pesoRoute))
  const editingHire = shallowRef<HotsWithDetails | null>(null)
  const isLoading = ref(false)
  const isNotFound = computed(() => hireId.value !== null && !isLoading.value && !editingHire.value)

  const { handleSubmit, resetForm, values, setFieldValue, setFieldError } = useForm({
    validationSchema: hotsSchema,
    initialValues: initialValues(),
  })

  const isEditMode = computed(() => hireId.value !== null)
  const isRegistrySource = computed(() => values.applicantSource === 'registry')

  // ─── Employer → Vacancy ───
  const participantOptions = computed(() => {
    const byId = new Map<string, string>()
    for (const option of vacancyOptions.value) {
      byId.set(option.participant_id, option.job_fair_participants?.business_name ?? 'Unnamed employer')
    }
    // SearchSelect options: value = participant id
    return [...byId].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label))
  })

  const vacancyChoices = computed(() =>
    vacancyOptions.value
      .filter((option) => option.participant_id === values.participantId)
      .map((option) => {
        const slotsLeft = getVacancySlotsLeft(option)
        // The vacancy the hire already fills keeps its own slot when editing
        const isCurrent = editingHire.value?.job_fair_vacancy_id === option.id
        return {
          id: option.id,
          title: option.position_title,
          slotsLabel: slotsLeft === null ? 'No limit' : `${slotsLeft} of ${option.vacancy_count} left`,
          isFull: slotsLeft === 0 && !isCurrent,
        }
      })
  )

  // Vacancy dropdown (SearchSelect): slots left on the second line, full vacancies disabled
  const vacancySelectOptions = computed(() =>
    vacancyChoices.value.map((choice) => ({
      value: choice.id,
      label: choice.title,
      description: choice.isFull ? 'Full' : choice.slotsLabel,
      disabled: choice.isFull,
    }))
  )

  // Switching employer clears a vacancy that belongs to another employer
  watch(
    () => values.participantId,
    () => {
      if (values.jobFairVacancyId && !vacancyChoices.value.some((choice) => choice.id === values.jobFairVacancyId)) {
        setFieldValue('jobFairVacancyId', '')
      }
    }
  )

  // ─── Registry Applicant ───
  const selectedApplicant = ref<JobFairRegistryApplicant | null>(null)
  const registrySearchTerm = ref('')
  const registryResults = ref<JobFairRegistryApplicant[]>([])
  const isSearchingRegistry = ref(false)

  const registryPhone = computed(() => (selectedApplicant.value ? getRegistryPhone(selectedApplicant.value) : ''))
  /** The trigger keeps the entered phone only when the registry has none. */
  const needsManualPhone = computed(() => isRegistrySource.value && !!selectedApplicant.value && !registryPhone.value)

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
    setFieldValue('applicantId', applicant?.id)
  }

  /** The Combobox emits its value untyped */
  const pickApplicant = (value: unknown) => selectApplicant((value as JobFairRegistryApplicant | null) ?? null)

  function setApplicantSource(source: HotsApplicantSource) {
    setFieldValue('applicantSource', source)
    if (source === 'walk-in') selectApplicant(null)
  }

  /** Loads the job fair's vacancies and the hire in the route */
  async function loadForm() {
    const id = hireId.value
    editingHire.value = null
    if (!jobFairId.value) return
    isLoading.value = true
    const [hire] = await Promise.all([
      id ? fetchHire(jobFairId.value, id) : Promise.resolve(null),
      loadVacancyOptions(jobFairId.value),
    ])
    if (hireId.value !== id) return
    // After the vacancies: the form drops a vacancy it can't find among them
    editingHire.value = hire
    isLoading.value = false
  }

  // Fill the form from the hire in the route (or blank values) once it is available
  watch([jobFairId, hireId], () => void loadForm(), { immediate: true })
  watch(() => editingHire.value?.id, () => fillForm(), { immediate: true })

  function fillForm() {
    const row = editingHire.value
    resetForm({ values: row ? toFormValues(row) : initialValues() })
    selectedApplicant.value = row ? toRegistryApplicant(row) : null
    registrySearchTerm.value = ''
    registryResults.value = []
  }

  const cancel = () => router.push(backTo.value)

  const submitHire = handleSubmit(async (formValues) => {
    if (!jobFairId.value) return

    const vacancy = vacancyOptions.value.find((option) => option.id === formValues.jobFairVacancyId)
    if (!vacancy) return

    const applicant = formValues.applicantSource === 'registry' ? selectedApplicant.value : null
    const contactPhone = applicant ? registryPhone.value || orNull(formValues.contactPhone) : orNull(formValues.contactPhone)
    if (!contactPhone) {
      // Only reachable for a registry applicant with no number on file
      setFieldError('contactPhone', 'This applicant has no contact number in the registry. Enter one for this hire.')
      return
    }

    // For registry applicants the trigger overwrites these from applicants.applicants;
    // they are sent so the NOT NULL columns are satisfied either way.
    const payload: HotsInsert = {
      job_fair_id: jobFairId.value,
      participant_id: vacancy.participant_id,
      job_fair_vacancy_id: vacancy.id,
      applicant_id: applicant?.id ?? null,
      applicant_first_name: applicant ? applicant.first_name : (formValues.firstName ?? '').trim(),
      applicant_middle_name: applicant ? applicant.middle_name : orNull(formValues.middleName),
      applicant_last_name: applicant ? applicant.surname : (formValues.lastName ?? '').trim(),
      applicant_contact_phone: contactPhone,
      applicant_email: applicant ? applicant.email : orNull(formValues.email),
      hired_date: formValues.hiredDate,
      remarks: orNull(formValues.remarks),
    }

    const saved = editingHire.value ? await updateHire(editingHire.value.id, payload) : await createHire(payload)
    if (saved) await router.push(backTo.value)
  })

  return {
    // Hired date picker stops at today
    todayMax: today(),
    backTo,
    isLoading,
    isNotFound,
    isSubmitting,
    isEditMode,
    isRegistrySource,
    participantOptions,
    vacancyChoices,
    vacancySelectOptions,
    selectedApplicant,
    registrySearchTerm,
    registryResults,
    isSearchingRegistry,
    registryPhone,
    needsManualPhone,
    registrySearchMinLength: REGISTRY_SEARCH_MIN_LENGTH,
    walkInFields: WALK_IN_FIELDS,
    formatRegistryName,
    getRegistryPhone,
    pickApplicant,
    setApplicantSource,
    cancel,
    submitHire,
  }
}
