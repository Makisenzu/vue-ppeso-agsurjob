import { computed, effectScope, reactive, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useWellnessStore } from '@/stores/peso/provincialPeso/wellnessStore'
import { LANDING_MUNICIPALITIES } from '@/types/common/siteContent'
import { getBarangays, getCities, getProvinces, getRegions } from '@/helpers/common/psgcHelpers'
import { normalizePsgcName } from '@/helpers/peso/provincialPeso/spesHelper'
import {
  sortWellnessCategories,
  emptyWellnessServiceForm,
  toWellnessServiceForm,
  validateWellnessServiceForm,
  type WellnessServiceFormErrors,
} from '@/helpers/peso/provincialPeso/wellnessHelper'
import {
  WELLNESS_CATEGORIES,
  type WellnessCategory,
  type WellnessService,
  type WellnessServiceFormValues,
} from '@/types/peso/provincialPeso/wellness'
import type { SearchSelectValue } from '@/types/common/searchSelect'
import type { MapCoordinates } from '@/helpers/common/mapboxHelpers'
import { useTownScope } from '@/composables/peso/useTownScope'

interface PsgcPlace {
  code: string
  name: string
}

/** Agusan del Sur's towns from PSGC (Caraga → Agusan del Sur), loaded once */
let agusanTowns: Promise<PsgcPlace[]> | null = null
function loadAgusanTowns(): Promise<PsgcPlace[]> {
  agusanTowns ??= (async () => {
    const caraga = ((await getRegions()) as PsgcPlace[]).find((region) => /caraga/i.test(region.name))
    if (!caraga) throw new Error('Caraga not found in PSGC')
    const province = ((await getProvinces(String(caraga.code))) as PsgcPlace[]).find((p) => /agusan del sur/i.test(p.name))
    if (!province) throw new Error('Agusan del Sur not found in PSGC')
    return (await getCities(String(province.code))) as PsgcPlace[]
  })().catch((error) => {
    agusanTowns = null
    throw error
  })
  return agusanTowns
}

function createWellnessServiceForm() {
  const { townName, townOptions } = useTownScope()
  const store = useWellnessStore()
  const { demonstrators, isSavingService } = storeToRefs(store)

  const form = reactive({
    open: false,
    id: null as string | null,
    values: emptyWellnessServiceForm(),
    errors: {} as WellnessServiceFormErrors,
  })

  /** A blank form; a Municipal PESO's starts on its own town */
  const townWellnessForm = () => ({ ...emptyWellnessServiceForm(), ...(townName.value ? { municipality: townName.value } : {}) })

  const title = computed(() => (form.id ? 'Edit Wellness Service' : 'Add Wellness Service'))

  function open(id: string | null, values: WellnessServiceFormValues) {
    if (demonstrators.value.length === 0) void store.loadDemonstrators()
    Object.assign(form, { open: true, id, values, errors: {} })
  }

  /** A blank form for the Add Wellness Service page (no Sheet opens) */
  function startCreate() {
    if (demonstrators.value.length === 0) void store.loadDemonstrators()
    Object.assign(form, { open: false, id: null, values: townWellnessForm(), errors: {} })
  }

  const openCreate = () => open(null, townWellnessForm())
  const openEdit = (service: WellnessService) => open(service.id, toWellnessServiceForm(service))

  const clearError = (key: keyof WellnessServiceFormValues) => {
    if (form.errors[key]) form.errors = { ...form.errors, [key]: undefined }
  }

  // ─── Categories: one or more; unticking one drops its demonstrators ───
  const categoryOptions = WELLNESS_CATEGORIES

  const isCategoryPicked = (category: WellnessCategory) => form.values.categories.includes(category)

  function toggleCategory(category: WellnessCategory, picked: boolean) {
    const next = picked
      ? sortWellnessCategories([...form.values.categories, category])
      : form.values.categories.filter((value) => value !== category)
    form.values.categories = next
    if (!picked) {
      form.values.demonstratorIds = form.values.demonstratorIds.filter((id) => {
        const found = demonstrators.value.find((demonstrator) => demonstrator.id === id)
        return !found || next.includes(found.category)
      })
    }
    clearError('categories')
  }

  // ─── Demonstrators: of the service's categories, added one at a time ───
  const selectedDemonstrators = computed(() =>
    form.values.demonstratorIds.map((id) => {
      const found = demonstrators.value.find((demonstrator) => demonstrator.id === id)
      return { id, name: found?.full_name ?? 'Demonstrator', category: found?.category ?? null, isActive: found?.is_active ?? true }
    }),
  )

  // Active demonstrators of a picked category not picked yet, by category then name
  const demonstratorOptions = computed(() =>
    demonstrators.value
      .filter(
        (demonstrator) =>
          demonstrator.is_active &&
          form.values.categories.includes(demonstrator.category) &&
          !form.values.demonstratorIds.includes(demonstrator.id),
      )
      .sort(
        (a, b) =>
          WELLNESS_CATEGORIES.indexOf(a.category) - WELLNESS_CATEGORIES.indexOf(b.category) || a.full_name.localeCompare(b.full_name),
      )
      .map((demonstrator) => ({
        value: demonstrator.id,
        label: demonstrator.full_name,
        description: [demonstrator.category, demonstrator.contact_number].filter(Boolean).join(' · '),
      })),
  )

  const demonstratorPlaceholder = computed(() => {
    if (form.values.categories.length === 0) return 'Pick the categories first'
    return demonstratorOptions.value.length ? 'Add a demonstrator' : 'No more demonstrators of these categories'
  })

  /** The picker never keeps a value: choosing a demonstrator adds them to the list */
  const demonstratorPickerModel = computed<SearchSelectValue | null>({
    get: () => null,
    set: (value) => {
      if (typeof value !== 'string' || form.values.demonstratorIds.includes(value)) return
      form.values.demonstratorIds = [...form.values.demonstratorIds, value]
      clearError('demonstratorIds')
    },
  })

  function removeDemonstrator(id: string) {
    form.values.demonstratorIds = form.values.demonstratorIds.filter((demonstratorId) => demonstratorId !== id)
  }

  // ─── Location: municipality → barangay (PSGC) → purok, and a pin on the map ───
  // A Municipal PESO's services are in its own town
  const municipalityOptions = computed(() =>
    townOptions(LANDING_MUNICIPALITIES.map((municipality) => ({ value: municipality.name, label: municipality.name }))),
  )

  /** Picking another town clears the barangay */
  const municipalityModel = computed<SearchSelectValue | null>({
    get: () => form.values.municipality || null,
    set: (value) => {
      const municipality = value == null ? '' : String(value)
      if (municipality === form.values.municipality) return
      Object.assign(form.values, { municipality, barangay: '', barangayCode: '' })
      clearError('municipality')
    },
  })

  const barangays = ref<PsgcPlace[]>([])
  const isLoadingBarangays = ref(false)
  const barangayError = ref<string | null>(null)
  let barangayRequest = 0

  // The town's barangays, whenever the town changes (also when a service opens for editing)
  watch(
    () => form.values.municipality,
    async (municipality) => {
      const current = ++barangayRequest
      barangays.value = []
      barangayError.value = null
      if (!municipality) return
      isLoadingBarangays.value = true
      try {
        const key = normalizePsgcName(municipality)
        const town = (await loadAgusanTowns()).find((place) => normalizePsgcName(place.name) === key)
        const list = town ? ((await getBarangays(String(town.code))) as PsgcPlace[]) : []
        if (current !== barangayRequest) return
        barangays.value = [...list].sort((a, b) => a.name.localeCompare(b.name))
        if (!town) barangayError.value = `Could not find ${municipality}'s barangays in PSGC.`
      } catch {
        if (current === barangayRequest) barangayError.value = 'Could not load the barangays from PSGC. Check your connection and try again.'
      } finally {
        if (current === barangayRequest) isLoadingBarangays.value = false
      }
    },
  )

  const barangayOptions = computed(() => barangays.value.map((place) => ({ value: String(place.code), label: place.name })))

  const barangayPlaceholder = computed(() => {
    if (!form.values.municipality) return 'Pick the municipality first'
    return isLoadingBarangays.value ? 'Loading barangays...' : 'Select barangay'
  })

  /** By PSGC code; a saved barangay not matched yet still shows its name */
  const barangayModel = computed<SearchSelectValue | null>({
    get: () => {
      if (form.values.barangayCode && barangays.value.some((place) => String(place.code) === form.values.barangayCode)) {
        return form.values.barangayCode
      }
      const key = normalizePsgcName(form.values.barangay)
      const match = key ? barangays.value.find((place) => normalizePsgcName(place.name) === key) : undefined
      return match ? String(match.code) : null
    },
    set: (value) => {
      const place = barangays.value.find((item) => String(item.code) === String(value))
      Object.assign(form.values, { barangay: place?.name ?? '', barangayCode: place ? String(place.code) : '' })
      clearError('barangay')
    },
  })

  /** What "Find on map" looks up */
  const locationQuery = computed(() =>
    [form.values.purok, form.values.barangay, form.values.municipality, 'Agusan del Sur'].filter((part) => part.trim()).join(', '),
  )

  function setLocation(coordinates: MapCoordinates | null) {
    form.values.latitude = coordinates?.latitude ?? null
    form.values.longitude = coordinates?.longitude ?? null
  }

  async function submit(onSaved?: (id: string, created: boolean) => void) {
    form.errors = validateWellnessServiceForm(form.values)
    if (Object.keys(form.errors).length > 0) return
    const created = form.id === null
    const id = await store.saveService(form.id, form.values)
    if (!id) return
    form.open = false
    onSaved?.(id, created)
  }

  return {
    form,
    title,
    isSaving: isSavingService,
    categoryOptions,
    isCategoryPicked,
    toggleCategory,
    selectedDemonstrators,
    demonstratorOptions,
    demonstratorPlaceholder,
    demonstratorPickerModel,
    removeDemonstrator,
    municipalityOptions,
    municipalityModel,
    barangayOptions,
    barangayModel,
    barangayPlaceholder,
    isLoadingBarangays,
    barangayError,
    locationQuery,
    setLocation,
    clearError,
    startCreate,
    openCreate,
    openEdit,
    submit,
  }
}

let shared: ReturnType<typeof createWellnessServiceForm> | null = null

/**
 * The Add / Edit Wellness Service form. One form is shared by the Add page or the Edit Sheet (Save) and the
 * fields component inside it (WellnessServiceFormFields), so both see the same values.
 */
export function useWellnessServiceForm() {
  if (!shared) shared = effectScope(true).run(createWellnessServiceForm)!
  return shared
}
