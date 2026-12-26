import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useForm } from 'vee-validate'
import { toTypedSchema } from '@vee-validate/zod'
import * as z from 'zod'
import { useToastAlert } from '@/composables/common/useToastAlert'
import { usePesoScope } from '@/composables/peso/usePesoScope'
import {
  EMPTY_ESTABLISHMENT_FORM_VALUES,
  TIN_FORMAT_MESSAGE,
  TIN_PATTERN,
  establishmentFormShape,
  toEstablishmentFormFields,
  toEstablishmentFormValues,
} from '@/helpers/common/establishmentHelper'
import { getRegisteredCompanyRoutes } from '@/helpers/peso/provincialPeso/registeredCompanyHelper'
import { establishmentService } from '@/services/common/establishmentService'
import { useAuthStore } from '@/stores/common/auth'
import type { EstablishmentFormFields, EstablishmentFormValues } from '@/types/common/establishment'
import type { EstablishmentMatch } from '@/types/peso/companyLink'

// Staff may save an incomplete Form 2, but the name and the town are what a company is listed and matched by
const schema = toTypedSchema(
  z.object({
    ...establishmentFormShape,
    businessName: z.string().trim().min(1, 'Business name is required.'),
    cityMunicipality: z.string().trim().min(1, 'City / Municipality is required.'),
    tin: z
      .string()
      .trim()
      .refine((value) => value === '' || TIN_PATTERN.test(value), TIN_FORMAT_MESSAGE)
      .optional(),
  }),
)

const messageOf = (error: unknown, fallback: string) => (error instanceof Error && error.message) || fallback

/**
 * Add / Edit Company page (NSRP Form 2). A company that is already registered is not added twice: a Municipal
 * PESO puts the existing record in its list instead (migration 184).
 */
export function useCompanyForm() {
  const route = useRoute()
  const router = useRouter()
  const toastAlert = useToastAlert()
  const authStore = useAuthStore()
  const { municipality } = usePesoScope()

  const routes = computed(() => getRegisteredCompanyRoutes(authStore.userRole))
  const listRoute = computed(() => ({ name: routes.value.list }))
  const establishmentId = computed(() => String(route.params.establishmentId ?? '') || null)
  const isEditMode = computed(() => !!establishmentId.value)

  const isLoading = ref(false)
  const loadError = ref<string | null>(null)
  const isSubmitting = ref(false)
  const companyName = ref('')
  /** Registered companies that look like the one typed in; answered before anything is saved */
  const matches = ref<EstablishmentMatch[]>([])

  const { handleSubmit, resetForm, values } = useForm<EstablishmentFormValues>({
    validationSchema: schema,
    initialValues: EMPTY_ESTABLISHMENT_FORM_VALUES,
  })

  let request = 0
  async function load() {
    const current = ++request
    const id = establishmentId.value
    loadError.value = null
    matches.value = []
    companyName.value = ''
    if (!id) {
      resetForm({ values: { ...EMPTY_ESTABLISHMENT_FORM_VALUES, cityMunicipality: municipality.value } })
      return
    }
    isLoading.value = true
    try {
      const row = await establishmentService.fetchEstablishmentById(id)
      if (current !== request) return
      companyName.value = row.business_name
      resetForm({ values: toEstablishmentFormValues(row) })
    } catch (error: unknown) {
      if (current === request) loadError.value = messageOf(error, 'Failed to load the company.')
    } finally {
      if (current === request) isLoading.value = false
    }
  }
  watch(establishmentId, load, { immediate: true })

  // The matches answer for the name, TIN and town they were found with
  watch(
    () => [values.businessName, values.tin, values.cityMunicipality],
    () => (matches.value = []),
  )

  async function run(action: () => Promise<void>) {
    isSubmitting.value = true
    try {
      await action()
    } catch (error: unknown) {
      toastAlert.error('Not saved', messageOf(error, 'The company could not be saved.'))
    } finally {
      isSubmitting.value = false
    }
  }

  async function createCompany(form: EstablishmentFormFields) {
    await establishmentService.createEstablishment(form)
    toastAlert.success('Company added', form.business_name)
    await router.push(listRoute.value)
  }

  const submit = handleSubmit((formValues) =>
    run(async () => {
      const form = toEstablishmentFormFields(formValues)
      if (establishmentId.value) {
        await establishmentService.updateEstablishment(establishmentId.value, form)
        toastAlert.success('Company saved', form.business_name)
        await router.push(listRoute.value)
        return
      }
      const found = await establishmentService.findMatches(form)
      if (found.length > 0) {
        matches.value = found
        window.scrollTo({ top: 0, behavior: 'smooth' })
        return
      }
      await createCompany(form)
    }),
  )

  /** The same TIN in another town only is a branch: it may be added as its own company */
  const canAddAnyway = computed(() => matches.value.length > 0 && matches.value.every((row) => !row.same_town))
  const addAnyway = handleSubmit((formValues) => run(() => createCompany(toEstablishmentFormFields(formValues))))

  const addToList = (match: EstablishmentMatch) =>
    run(async () => {
      await establishmentService.shareMatch(match.id, toEstablishmentFormFields(values))
      toastAlert.success('Company added', match.business_name)
      await router.push(listRoute.value)
    })
  const openMatch = (match: EstablishmentMatch) =>
    void router.push({ name: routes.value.edit, params: { establishmentId: match.id } })

  return {
    listRoute,
    isEditMode,
    isLoading,
    loadError,
    isSubmitting,
    companyName,
    submit,
    cancel: () => void router.push(listRoute.value),
    // Already registered
    matches,
    canAddAnyway,
    addAnyway,
    addToList,
    openMatch,
    describeMatch: (match: EstablishmentMatch) =>
      [match.trade_name, match.city_municipality, match.province].filter(Boolean).join(' · '),
  }
}
