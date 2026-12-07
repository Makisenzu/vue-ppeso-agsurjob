import { computed, reactive, ref, watch, type Ref } from 'vue'
import { storeToRefs } from 'pinia'
import { Pencil, Trash2 } from '@lucide/vue'
import type { SwipeAction } from '@/components/SwipeRow.vue'
import type { SwipeCard } from '@/types/common/swipeCard'
import { useWellnessStore } from '@/stores/peso/provincialPeso/wellnessStore'
import { useReferenceLists } from '@/composables/common/useReferenceLists'
import { getBarangays, getCities, getProvinces, getRegionCities, getRegions } from '@/helpers/common/psgcHelpers'
import { normalizePsgcName } from '@/helpers/peso/provincialPeso/spesHelper'
import { todayIsoDate } from '@/helpers/common/signupHelper'
import { DISABILITY_OPTIONS } from '@/helpers/applicant/applicantCompletionHelper'
import {
  emptyWellnessBeneficiaryForm,
  sortWellnessCategories,
  toWellnessBeneficiaryForm,
  validateWellnessBeneficiaryForm,
  wellnessBeneficiaryAddress,
  wellnessBeneficiaryAge,
  wellnessBeneficiaryName,
  type WellnessBeneficiaryFormErrors,
} from '@/helpers/peso/provincialPeso/wellnessHelper'
import {
  WELLNESS_CIVIL_STATUSES,
  WELLNESS_SEXES,
  type WellnessBeneficiary,
  type WellnessBeneficiaryFormValues,
  type WellnessCategory,
} from '@/types/peso/provincialPeso/wellness'
import type { SearchSelectValue } from '@/types/common/searchSelect'

interface PsgcPlace {
  code: string
  name: string
}

/** New records start in the province PESO serves */
const DEFAULT_REGION = /caraga/i
const DEFAULT_PROVINCE = /agusan del sur/i

const byName = (list: PsgcPlace[], name: string) => {
  const key = normalizePsgcName(name)
  return key ? list.find((place) => normalizePsgcName(place.name) === key) : undefined
}
const toOptions = (list: PsgcPlace[]) =>
  [...list].sort((a, b) => a.name.localeCompare(b.name)).map((place) => ({ value: String(place.code), label: place.name }))

/** Wellness service page → Availed By: the people who availed it, with Add / Edit (a Sheet) and Delete */
export function useWellnessBeneficiaries(serviceId: Ref<string>, serviceCategories: Ref<WellnessCategory[]>) {
  const store = useWellnessStore()
  const { beneficiaries, isLoadingBeneficiaries, beneficiariesError, isSavingBeneficiary, isDeletingBeneficiary } = storeToRefs(store)
  const { religionOptions, isLoadingReferenceLists } = useReferenceLists()

  watch(serviceId, (id) => id && void store.loadBeneficiaries(id), { immediate: true })

  // ─── List ───
  const search = ref('')
  const rows = computed(() => {
    const query = search.value.trim().toLowerCase()
    if (!query) return beneficiaries.value
    return beneficiaries.value.filter((person) =>
      `${person.first_name} ${person.middle_name ?? ''} ${person.last_name} ${wellnessBeneficiaryAddress(person)}`.toLowerCase().includes(query),
    )
  })

  const name = (person: WellnessBeneficiary) => wellnessBeneficiaryName(person)
  const address = (person: WellnessBeneficiary) => wellnessBeneficiaryAddress(person)
  const age = (person: WellnessBeneficiary) => wellnessBeneficiaryAge(person) ?? '—'
  /** "Massage, Haircut" */
  const availed = (person: WellnessBeneficiary) => sortWellnessCategories(person.categories ?? []).join(', ') || '—'

  // ─── Add / edit ───
  const form = reactive({
    open: false,
    id: null as string | null,
    values: emptyWellnessBeneficiaryForm(),
    errors: {} as WellnessBeneficiaryFormErrors,
  })
  const formTitle = computed(() => (form.id ? 'Edit Record' : 'Add Who Availed'))
  const maxBirthDate = todayIsoDate()

  const clearError = (key: keyof WellnessBeneficiaryFormValues) => {
    if (form.errors[key]) form.errors = { ...form.errors, [key]: undefined }
  }

  // ─── What they availed: one or more of the service's categories ───
  const availedOptions = computed(() => sortWellnessCategories(serviceCategories.value))
  const isAvailed = (category: WellnessCategory) => form.values.categories.includes(category)
  function toggleAvailed(category: WellnessCategory, picked: boolean) {
    form.values.categories = picked
      ? sortWellnessCategories([...form.values.categories, category])
      : form.values.categories.filter((value) => value !== category)
    clearError('categories')
  }

  const sexOptions = WELLNESS_SEXES.map((sex) => ({ value: sex, label: sex }))
  const civilStatusOptions = WELLNESS_CIVIL_STATUSES.map((status) => ({ value: status, label: status }))

  const sexModel = computed<SearchSelectValue | null>({
    get: () => form.values.sex || null,
    set: (value) => {
      form.values.sex = (value ?? '') as WellnessBeneficiaryFormValues['sex']
      clearError('sex')
    },
  })
  const civilStatusModel = computed<SearchSelectValue | null>({
    get: () => form.values.civilStatus || null,
    set: (value) => {
      form.values.civilStatus = (value ?? '') as WellnessBeneficiaryFormValues['civilStatus']
      clearError('civilStatus')
    },
  })

  /** Optional: "None" saves no disability */
  const disabilityOptions = [{ value: 'NONE', label: 'None' }, ...DISABILITY_OPTIONS.map((type) => ({ value: type, label: type }))]
  const disabilityModel = computed<SearchSelectValue | null>({
    get: () => form.values.disability || 'NONE',
    set: (value) => {
      form.values.disability = value == null || value === 'NONE' ? '' : String(value)
    },
  })

  /** The age the birth date gives, shown beside it */
  const formAge = computed(() => {
    const years = wellnessBeneficiaryAge({ birth_date: form.values.birthDate })
    return years === null ? '' : `${years} ${years === 1 ? 'year' : 'years'} old`
  })

  // ─── Address (PSGC): region → province → city / municipality → barangay ───
  const regions = ref<PsgcPlace[]>([])
  const provinces = ref<PsgcPlace[]>([])
  const cities = ref<PsgcPlace[]>([])
  const barangays = ref<PsgcPlace[]>([])
  const codes = reactive({ region: '', province: '', city: '' })
  const isLoadingPlaces = ref(false)
  const addressError = ref<string | null>(null)
  /** The region has no provinces (NCR): its cities hang off the region */
  const regionHasProvinces = computed(() => provinces.value.length > 0)

  const regionOptions = computed(() => toOptions(regions.value))
  const provinceOptions = computed(() => toOptions(provinces.value))
  const cityOptions = computed(() => toOptions(cities.value))
  const barangayOptions = computed(() => toOptions(barangays.value))

  async function withPlaces<T>(load: () => Promise<T>): Promise<T | null> {
    isLoadingPlaces.value = true
    addressError.value = null
    try {
      return await load()
    } catch {
      addressError.value = 'Could not load the places from PSGC. Check your connection and try again.'
      return null
    } finally {
      isLoadingPlaces.value = false
    }
  }

  async function pickRegion(code: string) {
    const region = regions.value.find((place) => String(place.code) === code)
    codes.region = code
    codes.province = ''
    codes.city = ''
    Object.assign(form.values, { region: region?.name ?? '', province: '', cityMunicipality: '', barangay: '', barangayCode: '' })
    provinces.value = []
    cities.value = []
    barangays.value = []
    if (!code) return
    provinces.value = (await withPlaces(() => getProvinces(code))) ?? []
    if (provinces.value.length === 0) cities.value = (await withPlaces(() => getRegionCities(code))) ?? []
  }

  async function pickProvince(code: string) {
    const province = provinces.value.find((place) => String(place.code) === code)
    codes.province = code
    codes.city = ''
    Object.assign(form.values, { province: province?.name ?? '', cityMunicipality: '', barangay: '', barangayCode: '' })
    cities.value = []
    barangays.value = []
    if (code) cities.value = (await withPlaces(() => getCities(code))) ?? []
  }

  async function pickCity(code: string) {
    const city = cities.value.find((place) => String(place.code) === code)
    codes.city = code
    Object.assign(form.values, { cityMunicipality: city?.name ?? '', barangay: '', barangayCode: '' })
    barangays.value = []
    if (code) barangays.value = (await withPlaces(() => getBarangays(code))) ?? []
  }

  function pickBarangay(code: string) {
    const barangay = barangays.value.find((place) => String(place.code) === code)
    Object.assign(form.values, { barangay: barangay?.name ?? '', barangayCode: barangay ? String(barangay.code) : '' })
  }

  const regionModel = computed<SearchSelectValue | null>({
    get: () => codes.region || null,
    set: (value) => {
      void pickRegion(value == null ? '' : String(value))
      clearError('region')
    },
  })
  const provinceModel = computed<SearchSelectValue | null>({
    get: () => codes.province || null,
    set: (value) => void pickProvince(value == null ? '' : String(value)),
  })
  const cityModel = computed<SearchSelectValue | null>({
    get: () => codes.city || null,
    set: (value) => {
      void pickCity(value == null ? '' : String(value))
      clearError('cityMunicipality')
    },
  })
  const barangayModel = computed<SearchSelectValue | null>({
    get: () => form.values.barangayCode || null,
    set: (value) => {
      pickBarangay(value == null ? '' : String(value))
      clearError('barangay')
    },
  })

  /** Selects the saved address again (edit), or Caraga → Agusan del Sur (new) */
  async function restoreAddress(formValues: WellnessBeneficiaryFormValues) {
    // A copy: form.values is this same object, and each pick* below clears the levels under it
    const values = { ...formValues }
    if (regions.value.length === 0) regions.value = (await withPlaces(getRegions)) ?? []
    const isNew = !values.region
    const region = isNew ? regions.value.find((place) => DEFAULT_REGION.test(place.name)) : byName(regions.value, values.region)
    if (!region) return
    await pickRegion(String(region.code))
    const province = isNew ? provinces.value.find((place) => DEFAULT_PROVINCE.test(place.name)) : byName(provinces.value, values.province)
    if (province) await pickProvince(String(province.code))
    if (isNew) return
    const city = byName(cities.value, values.cityMunicipality)
    if (!city) return
    await pickCity(String(city.code))
    const barangay = values.barangayCode
      ? barangays.value.find((place) => String(place.code) === values.barangayCode)
      : byName(barangays.value, values.barangay)
    if (barangay) pickBarangay(String(barangay.code))
  }

  function openForm(id: string | null, values: WellnessBeneficiaryFormValues) {
    Object.assign(form, { open: true, id, values, errors: {} })
    Object.assign(codes, { region: '', province: '', city: '' })
    void restoreAddress(values)
  }
  /** A service with one category starts with it ticked */
  const openCreate = () =>
    openForm(null, { ...emptyWellnessBeneficiaryForm(), categories: availedOptions.value.length === 1 ? [...availedOptions.value] : [] })
  const openEdit = (person: WellnessBeneficiary) => openForm(person.id, toWellnessBeneficiaryForm(person))

  async function submit() {
    form.errors = validateWellnessBeneficiaryForm(form.values)
    if (Object.keys(form.errors).length > 0 || !serviceId.value) return
    if (await store.saveBeneficiary(serviceId.value, form.id, form.values)) form.open = false
  }

  // ─── Delete ───
  const pendingDelete = ref<WellnessBeneficiary | null>(null)
  const isDeleteOpen = computed({
    get: () => pendingDelete.value !== null,
    set: (open: boolean) => {
      if (!open) pendingDelete.value = null
    },
  })
  const requestDelete = (person: WellnessBeneficiary) => {
    pendingDelete.value = person
  }
  async function confirmDelete() {
    if (!pendingDelete.value) return
    await store.deleteBeneficiary(pendingDelete.value)
    pendingDelete.value = null
  }

  // ─── Mobile cards (DESIGN.md §13.2) ───
  const getCard = (person: WellnessBeneficiary): SwipeCard => ({
    title: name(person),
    subtitle: [availed(person), `${age(person)} yrs`, person.sex].join(' · '),
  })
  const getSwipeActions = (person: WellnessBeneficiary): SwipeAction[] => [
    { id: 'delete', label: 'Delete', icon: Trash2, onSelect: () => requestDelete(person), dismiss: true },
    { id: 'edit', label: 'Edit', icon: Pencil, onSelect: () => openEdit(person), dismiss: true },
  ]

  return {
    beneficiaries,
    rows,
    search,
    isLoading: isLoadingBeneficiaries,
    loadError: beneficiariesError,
    name,
    address,
    age,
    availed,
    availedOptions,
    isAvailed,
    toggleAvailed,
    form,
    formTitle,
    formAge,
    maxBirthDate,
    isSaving: isSavingBeneficiary,
    sexOptions,
    sexModel,
    civilStatusOptions,
    civilStatusModel,
    disabilityOptions,
    disabilityModel,
    religionOptions,
    isLoadingReferenceLists,
    regionOptions,
    provinceOptions,
    cityOptions,
    barangayOptions,
    regionModel,
    provinceModel,
    cityModel,
    barangayModel,
    regionHasProvinces,
    isLoadingPlaces,
    addressError,
    codes,
    openCreate,
    openEdit,
    submit,
    pendingDelete,
    isDeleteOpen,
    isDeleting: isDeletingBeneficiary,
    requestDelete,
    confirmDelete,
    getCard,
    getSwipeActions,
  }
}
