import { computed, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute, useRouter } from 'vue-router'
import { useForm } from 'vee-validate'
import { toTypedSchema } from '@vee-validate/zod'
import { useDebounceFn } from '@vueuse/core'
import * as z from 'zod'
import { useJobFairParticipantStore } from '@/stores/peso/provincialPeso/jobFairParticipantStore'
import { establishmentService } from '@/services/common/establishmentService'
import { useToastAlert } from '@/composables/common/useToastAlert'
import { jobFairSectionRoute } from '@/helpers/peso/provincialPeso/jobFairHelper'
import type { EstablishmentFormFields, EstablishmentSearchResult } from '@/types/common/establishment'
import {
  EMPLOYER_CATEGORIES,
  PARTICIPANT_STATUSES,
  PRIVATE_EMPLOYER_TYPES,
  PUBLIC_EMPLOYER_TYPES,
  TOTAL_WORKFORCE_OPTIONS,
  type JobFairParticipantFormPayload,
} from '@/types/peso/provincialPeso/jobFair'
import { usePesoScope } from '@/composables/peso/usePesoScope'

const optionalText = z.string().trim().optional()

const participantSchema = toTypedSchema(
  z.object({
    businessName: z.string().trim().min(1, 'Business name is required.'),
    tradeName: optionalText,
    acronym: optionalText,
    employerCategory: z.enum(EMPLOYER_CATEGORIES),
    publicEmployerType: z.enum(PUBLIC_EMPLOYER_TYPES).optional(),
    privateEmployerType: z.enum(PRIVATE_EMPLOYER_TYPES).optional(),
    industryLine: optionalText,
    totalWorkforce: z.enum(TOTAL_WORKFORCE_OPTIONS).optional(),
    tin: optionalText,
    ownerPresidentName: optionalText,
    contactPersonName: optionalText,
    contactPersonPosition: optionalText,
    emailAddress: z.union([z.literal(''), z.string().trim().email('Enter a valid email address.')]).optional(),
    mobileNumber: optionalText,
    telephoneNumber: optionalText,
    faxNumber: optionalText,
    street: optionalText,
    barangay: optionalText,
    cityMunicipality: optionalText,
    province: optionalText,
    isMainOffice: z.boolean(),
    status: z.string().optional(),
  })
)

type ParticipantFormValues = {
  businessName: string
  tradeName: string
  acronym: string
  employerCategory: (typeof EMPLOYER_CATEGORIES)[number]
  publicEmployerType: (typeof PUBLIC_EMPLOYER_TYPES)[number] | undefined
  privateEmployerType: (typeof PRIVATE_EMPLOYER_TYPES)[number] | undefined
  industryLine: string
  totalWorkforce: (typeof TOTAL_WORKFORCE_OPTIONS)[number] | undefined
  tin: string
  ownerPresidentName: string
  contactPersonName: string
  contactPersonPosition: string
  emailAddress: string
  mobileNumber: string
  telephoneNumber: string
  faxNumber: string
  street: string
  barangay: string
  cityMunicipality: string
  province: string
  isMainOffice: boolean
  status: string | undefined
}

const INITIAL_VALUES: ParticipantFormValues = {
  businessName: '',
  tradeName: '',
  acronym: '',
  employerCategory: 'Private',
  publicEmployerType: undefined,
  privateEmployerType: undefined,
  industryLine: '',
  totalWorkforce: undefined,
  tin: '',
  ownerPresidentName: '',
  contactPersonName: '',
  contactPersonPosition: '',
  emailAddress: '',
  mobileNumber: '',
  telephoneNumber: '',
  faxNumber: '',
  street: '',
  barangay: '',
  cityMunicipality: '',
  province: 'Agusan del Sur',
  isMainOffice: true,
  status: 'Registered',
}

const ESTABLISHMENT_SEARCH_MIN_LENGTH = 2

function toFormValues(row: EstablishmentFormFields, status: string | null): ParticipantFormValues {
  return {
    businessName: row.business_name,
    tradeName: row.trade_name ?? '',
    acronym: row.acronym ?? '',
    employerCategory: row.employer_category,
    publicEmployerType: row.public_employer_type ?? undefined,
    privateEmployerType: row.private_employer_type ?? undefined,
    industryLine: row.industry_line ?? '',
    totalWorkforce: row.total_workforce ?? undefined,
    tin: row.tin ?? '',
    ownerPresidentName: row.owner_president_name ?? '',
    contactPersonName: row.contact_person_name ?? '',
    contactPersonPosition: row.contact_person_position ?? '',
    emailAddress: row.email_address ?? '',
    mobileNumber: row.mobile_number ?? '',
    telephoneNumber: row.telephone_number ?? '',
    faxNumber: row.fax_number ?? '',
    street: row.street ?? '',
    barangay: row.barangay ?? '',
    cityMunicipality: row.city_municipality ?? '',
    province: row.province ?? '',
    isMainOffice: row.is_main_office ?? true,
    status: status ?? undefined,
  }
}

const orNull = (value?: string | null) => (value && value.trim() ? value.trim() : null)

/**
 * Add / Edit Employer page (routes provincial-peso-job-fair-employer-new / -edit). The employer
 * comes from the route, so the page also works after a reload; saving returns to the Employers tab.
 */
export function useJobFairParticipantForm() {
  const { pesoRoute } = usePesoScope()
  const route = useRoute()
  const router = useRouter()
  const store = useJobFairParticipantStore()
  const { jobFair, participants, isLoading, isSubmitting } = storeToRefs(store)
  const { loadJobFair, createParticipant, updateParticipant } = store
  const toastAlert = useToastAlert()

  const jobFairId = computed(() => String(route.params.jobFairId ?? ''))
  const participantId = computed(() => (route.params.participantId ? String(route.params.participantId) : null))
  const backTo = computed(() => jobFairSectionRoute(jobFairId.value, 'employers', pesoRoute))
  const editingParticipant = computed(() =>
    participantId.value ? (participants.value.find((row) => row.id === participantId.value) ?? null) : null
  )
  const isNotFound = computed(() => participantId.value !== null && !isLoading.value && !editingParticipant.value)

  const { handleSubmit, resetForm, values } = useForm({
    validationSchema: participantSchema,
    initialValues: INITIAL_VALUES,
  })

  const isEditMode = computed(() => participantId.value !== null)

  // ─── Existing establishment (NSRP Form 2) picker, add mode only ───
  const establishmentQuery = ref('')
  const establishmentResults = ref<EstablishmentSearchResult[]>([])
  const isSearchingEstablishments = ref(false)
  const isLoadingEstablishment = ref(false)
  const selectedEstablishment = ref<EstablishmentSearchResult | null>(null)

  const runEstablishmentSearch = useDebounceFn(async (term: string) => {
    if (term.trim().length < ESTABLISHMENT_SEARCH_MIN_LENGTH) {
      establishmentResults.value = []
      return
    }
    isSearchingEstablishments.value = true
    try {
      const results = await establishmentService.searchEstablishments(term)
      // Ignore results of a query the user has already changed
      if (term === establishmentQuery.value) establishmentResults.value = results
    } catch (error: any) {
      toastAlert.error('Error', error.message)
    } finally {
      isSearchingEstablishments.value = false
    }
  }, 300)

  watch(establishmentQuery, (term) => void runEstablishmentSearch(term))

  /** Fills the form with the picked establishment; saving updates that record instead of creating one. */
  const selectEstablishment = async (result: EstablishmentSearchResult) => {
    isLoadingEstablishment.value = true
    try {
      const establishment = await establishmentService.fetchEstablishmentById(result.id)
      resetForm({ values: toFormValues(establishment, values.status ?? INITIAL_VALUES.status ?? null) })
      selectedEstablishment.value = result
      establishmentQuery.value = ''
      establishmentResults.value = []
    } catch (error: any) {
      toastAlert.error('Error', error.message)
    } finally {
      isLoadingEstablishment.value = false
    }
  }

  /** "TIN 000-000 · Prosperidad · Agusan del Sur" under a search result */
  const describeEstablishment = (result: EstablishmentSearchResult) =>
    [result.tin && `TIN ${result.tin}`, result.city_municipality, result.province].filter(Boolean).join(' · ') || '—'

  const clearSelectedEstablishment = () => {
    selectedEstablishment.value = null
    resetForm({ values: INITIAL_VALUES })
  }

  /** Loads the job fair and its employers when they are not in the store yet (reload, shared link) */
  async function ensureParticipants() {
    if (!jobFairId.value) return
    if (jobFair.value?.id !== jobFairId.value || (participantId.value && !editingParticipant.value)) {
      await loadJobFair(jobFairId.value)
    }
  }

  // Fill the form from the employer in the route (or blank values) once it is available
  watch([jobFairId, participantId], () => void ensureParticipants(), { immediate: true })
  watch(() => editingParticipant.value?.id, () => fillForm(), { immediate: true })

  function fillForm() {
    selectedEstablishment.value = null
    establishmentQuery.value = ''
    establishmentResults.value = []
    const editing = editingParticipant.value
    resetForm({ values: editing ? toFormValues(editing, editing.status) : INITIAL_VALUES })
  }

  const cancel = () => router.push(backTo.value)

  const submitParticipant = handleSubmit(async (formValues) => {
    if (!jobFair.value) return

    const isPublic = formValues.employerCategory === 'Public'
    const establishment: EstablishmentFormFields = {
      business_name: formValues.businessName,
      trade_name: orNull(formValues.tradeName),
      acronym: orNull(formValues.acronym),
      employer_category: formValues.employerCategory,
      // Only the type matching the selected category is kept.
      public_employer_type: isPublic ? (formValues.publicEmployerType ?? null) : null,
      private_employer_type: isPublic ? null : (formValues.privateEmployerType ?? null),
      industry_line: orNull(formValues.industryLine),
      total_workforce: formValues.totalWorkforce ?? null,
      tin: orNull(formValues.tin),
      owner_president_name: orNull(formValues.ownerPresidentName),
      contact_person_name: orNull(formValues.contactPersonName),
      contact_person_position: orNull(formValues.contactPersonPosition),
      email_address: orNull(formValues.emailAddress),
      mobile_number: orNull(formValues.mobileNumber),
      telephone_number: orNull(formValues.telephoneNumber),
      fax_number: orNull(formValues.faxNumber),
      street: orNull(formValues.street),
      barangay: orNull(formValues.barangay),
      city_municipality: orNull(formValues.cityMunicipality),
      province: orNull(formValues.province),
      is_main_office: formValues.isMainOffice,
    }
    const payload: JobFairParticipantFormPayload = { establishment, status: orNull(formValues.status) }

    const saved = editingParticipant.value
      ? await updateParticipant(editingParticipant.value, payload)
      : await createParticipant(jobFair.value.id, payload, selectedEstablishment.value?.id ?? null)
    if (saved) await router.push(backTo.value)
  })

  return {
    backTo,
    isLoading,
    isNotFound,
    isSubmitting,
    isEditMode,
    cancel,
    submitParticipant,
    establishmentQuery,
    establishmentResults,
    isSearchingEstablishments,
    isLoadingEstablishment,
    selectedEstablishment,
    selectEstablishment,
    clearSelectedEstablishment,
    describeEstablishment,
    establishmentSearchMinLength: ESTABLISHMENT_SEARCH_MIN_LENGTH,
    statusOptions: PARTICIPANT_STATUSES,
  }
}
