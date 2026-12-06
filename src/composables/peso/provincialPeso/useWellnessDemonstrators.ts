import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { watchDebounced } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { Pencil, Trash2 } from '@lucide/vue'
import type { SwipeAction } from '@/components/SwipeRow.vue'
import type { SwipeCard } from '@/types/common/swipeCard'
import { useWellnessStore } from '@/stores/peso/provincialPeso/wellnessStore'
import { formatRegistryName, getRegistryPhone } from '@/helpers/peso/provincialPeso/jobFairHelper'
import type { JobFairRegistryApplicant } from '@/types/peso/provincialPeso/jobFair'
import {
  WELLNESS_CATEGORY_BADGE,
  emptyWellnessDemonstratorForm,
  toWellnessDemonstratorForm,
  validateWellnessDemonstratorForm,
  type WellnessDemonstratorFormErrors,
} from '@/helpers/peso/provincialPeso/wellnessHelper'
import {
  WELLNESS_CATEGORIES,
  type WellnessDemonstrator,
  type WellnessDemonstratorFilters,
  type WellnessDemonstratorFormValues,
} from '@/types/peso/provincialPeso/wellness'
import type { SearchSelectValue } from '@/types/common/searchSelect'

const APPLICANT_SEARCH_MIN_LENGTH = 2

/**
 * The demonstrators PESO picks from when adding a wellness service: each with one category. A demonstrator is
 * an applicant in the Entry of Applicants (they submit an NSRP), picked here and given a category.
 */
export function useWellnessDemonstrators() {
  const router = useRouter()
  const store = useWellnessStore()
  const { demonstrators, isLoadingDemonstrators, demonstratorsError, isSavingDemonstrator, isDeletingDemonstrator } = storeToRefs(store)

  onMounted(() => void store.loadDemonstrators())

  // ─── Filters ───
  const filters = reactive<WellnessDemonstratorFilters>({ search: '', category: 'ALL', status: 'ALL' })

  const categoryOptions = WELLNESS_CATEGORIES.map((category) => ({ value: category, label: category }))
  const categoryFilterOptions = [{ value: 'ALL', label: 'All Categories' }, ...categoryOptions]
  const statusFilterOptions = [
    { value: 'ALL', label: 'All Statuses' },
    { value: 'ACTIVE', label: 'Active' },
    { value: 'INACTIVE', label: 'Inactive' },
  ]

  const rows = computed(() => {
    const search = filters.search.trim().toLowerCase()
    return demonstrators.value.filter(
      (demonstrator) =>
        (filters.category === 'ALL' || demonstrator.category === filters.category) &&
        (filters.status === 'ALL' || demonstrator.is_active === (filters.status === 'ACTIVE')) &&
        (!search || `${demonstrator.full_name} ${demonstrator.contact_number ?? ''}`.toLowerCase().includes(search)),
    )
  })

  const hasFilters = computed(() => !!filters.search.trim() || filters.category !== 'ALL' || filters.status !== 'ALL')
  const clearFilters = () => Object.assign(filters, { search: '', category: 'ALL', status: 'ALL' })

  const categoryClass = (demonstrator: WellnessDemonstrator) => WELLNESS_CATEGORY_BADGE[demonstrator.category]

  // ─── Add / edit (a short form, so a Dialog) ───
  const form = reactive({
    open: false,
    id: null as string | null,
    values: emptyWellnessDemonstratorForm(),
    errors: {} as WellnessDemonstratorFormErrors,
    /** Listed on a service: the category can't change (the database refuses it too) */
    lockCategory: false,
    /** Editing one linked to an applicant: the applicant can't change (the database refuses it too) */
    lockApplicant: false,
  })

  // ─── Applicant (Entry of Applicants) ───
  const applicantSearchTerm = ref('')
  const applicantResults = ref<JobFairRegistryApplicant[]>([])
  const isSearchingApplicants = ref(false)
  const selectedApplicant = ref<JobFairRegistryApplicant | null>(null)

  watchDebounced(
    applicantSearchTerm,
    async (term) => {
      if (term.trim().length < APPLICANT_SEARCH_MIN_LENGTH) {
        applicantResults.value = []
        return
      }
      isSearchingApplicants.value = true
      try {
        applicantResults.value = await store.searchApplicants(term)
      } finally {
        isSearchingApplicants.value = false
      }
    },
    { debounce: 300 },
  )

  /** Applicants who already have a demonstrator record (other than the one being edited) */
  const takenApplicantIds = computed(
    () => new Set(demonstrators.value.filter((row) => row.applicant_id && row.id !== form.id).map((row) => row.applicant_id as string)),
  )

  /** The Combobox emits its value untyped */
  function pickApplicant(value: unknown) {
    const applicant = (value as JobFairRegistryApplicant | null) ?? null
    selectedApplicant.value = applicant
    form.values.applicantId = applicant?.id ?? ''
    form.values.applicantName = applicant ? formatRegistryName(applicant) : ''
    if (form.errors.applicantId) form.errors = { ...form.errors, applicantId: undefined }
  }

  const applicantName = (applicant: JobFairRegistryApplicant) => formatRegistryName(applicant)
  const applicantHint = (applicant: JobFairRegistryApplicant) =>
    takenApplicantIds.value.has(applicant.id) ? 'Already a demonstrator' : getRegistryPhone(applicant)

  function resetApplicantSearch(applicant: JobFairRegistryApplicant | null = null) {
    selectedApplicant.value = applicant
    applicantSearchTerm.value = ''
    applicantResults.value = []
  }

  const formTitle = computed(() => (form.id ? 'Edit Demonstrator' : 'Add Demonstrator'))

  function openCreate() {
    resetApplicantSearch()
    Object.assign(form, { open: true, id: null, values: emptyWellnessDemonstratorForm(), errors: {}, lockCategory: false, lockApplicant: false })
  }
  function openEdit(demonstrator: WellnessDemonstrator) {
    resetApplicantSearch()
    Object.assign(form, {
      open: true,
      id: demonstrator.id,
      values: toWellnessDemonstratorForm(demonstrator),
      errors: {},
      lockCategory: demonstrator.service_count > 0,
      // One typed in before demonstrators came from the Entry of Applicants can still be linked
      lockApplicant: demonstrator.applicant_id !== null,
    })
  }

  const categoryModel = computed<SearchSelectValue | null>({
    get: () => form.values.category || null,
    set: (value) => {
      form.values.category = (value ?? '') as WellnessDemonstratorFormValues['category']
      if (form.errors.category) form.errors = { ...form.errors, category: undefined }
    },
  })

  async function submit() {
    form.errors = validateWellnessDemonstratorForm(form.values)
    if (Object.keys(form.errors).length > 0) return
    if (await store.saveDemonstrator(form.id, form.values)) form.open = false
  }

  const toggleActive = (demonstrator: WellnessDemonstrator) => store.setDemonstratorActive(demonstrator, !demonstrator.is_active)

  // ─── Delete: only one never listed on a service; the others are set inactive ───
  const pendingDelete = ref<WellnessDemonstrator | null>(null)
  const isDeleteOpen = computed({
    get: () => pendingDelete.value !== null,
    set: (open: boolean) => {
      if (!open) pendingDelete.value = null
    },
  })
  const requestDelete = (demonstrator: WellnessDemonstrator) => {
    pendingDelete.value = demonstrator
  }
  async function confirmDelete() {
    if (!pendingDelete.value) return
    await store.deleteDemonstrator(pendingDelete.value)
    pendingDelete.value = null
  }

  // ─── Mobile cards (DESIGN.md §13.2) ───
  const getCard = (demonstrator: WellnessDemonstrator): SwipeCard => ({
    title: demonstrator.full_name,
    subtitle: [demonstrator.category, demonstrator.contact_number, demonstrator.is_active ? null : 'Inactive'].filter(Boolean).join(' · '),
  })

  const getSwipeActions = (demonstrator: WellnessDemonstrator): SwipeAction[] => [
    { id: 'delete', label: 'Delete', icon: Trash2, onSelect: () => requestDelete(demonstrator), dismiss: true },
    { id: 'edit', label: 'Edit', icon: Pencil, onSelect: () => openEdit(demonstrator), dismiss: true },
  ]

  function goBack() {
    if (window.history.state?.back) router.back()
    else void router.push({ name: 'provincial-peso-wellness-services' })
  }

  return {
    demonstrators,
    rows,
    isLoading: isLoadingDemonstrators,
    loadError: demonstratorsError,
    reload: () => store.loadDemonstrators(),
    filters,
    categoryOptions,
    categoryFilterOptions,
    statusFilterOptions,
    hasFilters,
    clearFilters,
    categoryClass,
    form,
    formTitle,
    isSaving: isSavingDemonstrator,
    categoryModel,
    applicantSearchTerm,
    applicantResults,
    isSearchingApplicants,
    applicantSearchMinLength: APPLICANT_SEARCH_MIN_LENGTH,
    selectedApplicant,
    takenApplicantIds,
    pickApplicant,
    applicantName,
    applicantHint,
    openCreate,
    openEdit,
    submit,
    toggleActive,
    pendingDelete,
    isDeleteOpen,
    isDeleting: isDeletingDemonstrator,
    requestDelete,
    confirmDelete,
    getCard,
    getSwipeActions,
    goBack,
  }
}
