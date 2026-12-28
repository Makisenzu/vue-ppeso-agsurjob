import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { watchDebounced } from '@vueuse/core'
import { Eye, Trash2 } from '@lucide/vue'
import type { SwipeAction } from '@/components/SwipeRow.vue'
import type { SwipeCard } from '@/types/common/swipeCard'
import type { SearchSelectOption } from '@/types/common/searchSelect'
import { useToastAlert } from '@/composables/common/useToastAlert'
import { useApplicantEntryStore } from '@/stores/peso/provincialPeso/applicantEntryStore'
import {
  ENTRY_SOURCE_LABELS,
  exportApplicantsToCsv,
  formatDateDisplay,
  getInitials,
} from '@/helpers/peso/provincialPeso/applicantEntryHelper'
import type {
  ApplicantEntryRecord,
  ApplicantEntrySource,
  ApplicantStatsSummary,
} from '@/types/peso/provincialPeso/applicantEntry'
import { usePesoScope } from '@/composables/peso/usePesoScope'
import { isSamePlace, normalizePlace } from '@/helpers/peso/pesoScopeHelper'

export function useApplicantEntry() {
  const router = useRouter()
  const store = useApplicantEntryStore()
  const toastAlert = useToastAlert()
  const { pesoRoute, isProvincial, isMunicipal, municipality } = usePesoScope()

  // Provincial PESO deletes any record; a Municipal PESO only the ones its office entered (migration 179)
  const myOfficeKey = computed(() => normalizePlace(municipality.value))
  const canDelete = computed(() => isProvincial.value || myOfficeKey.value !== '')
  const canDeleteApplicant = (applicant: ApplicantEntryRecord) =>
    isProvincial.value || (myOfficeKey.value !== '' && applicant.enteredByOffice === myOfficeKey.value)

  // A Municipal PESO sees the barangay, with the town only for a jobseeker from another one (171)
  const placeLabel = computed(() => (isMunicipal.value ? 'Barangay' : 'Municipality'))
  const getApplicantPlace = ({ address }: ApplicantEntryRecord): string => {
    if (!isMunicipal.value) return address.municipality
    return isSamePlace(address.municipality, municipality.value)
      ? address.barangay
      : `${address.barangay}, ${address.municipality}`
  }

  const {
    applicants,
    isLoading,
    isSubmitting,
    selectedApplicant,
    isAddApplicantOpen,
    searchQuery,
    selectedGenderFilter,
    selectedEmploymentStatusFilter,
    selectedProgramFilter,
    selectedMunicipalityFilter,
    selectedEnteredByFilter,
    currentPage,
    pageSize,
  } = storeToRefs(store)

  const {
    fetchApplicants,
    closeDetails,
    closeAddApplicant,
    createApplicant,
    resetFilters,
    deleteApplicant,
    bulkDeleteApplicants,
  } = store

  const openDetails = (applicant: ApplicantEntryRecord) => {
    store.openDetails(applicant)
    router.push({
      name: pesoRoute('provincial-peso-entry-details'),
      params: { id: applicant.id },
    })
  }

  const openAddApplicant = () => {
    store.openAddApplicant()
    router.push({ name: pesoRoute('provincial-peso-entry-new') })
  }

  // Jobseekers without an account register through the office's links (migration 170)
  const openRegistrationLinks = () => {
    router.push({ name: pesoRoute('provincial-peso-entry-links') })
  }


  // ─── Server-Side Filtering & Pagination ───
  // Filters run in Postgres; `applicants` only ever holds the current page.
  const filteredCount = computed<number>(() => store.filteredCount)
  const availableMunicipalities = computed<string[]>(() => store.municipalities)

  // ─── Filter dropdown options (SearchSelect) ───
  const municipalityFilterOptions = computed<SearchSelectOption[]>(() => [
    { value: 'ALL', label: 'All Municipalities' },
    ...availableMunicipalities.value.map((muni) => ({ value: muni, label: muni })),
  ])

  const programFilterOptions: SearchSelectOption[] = [
    { value: 'ALL', label: 'All Programs' },
    { value: 'SPES', label: 'SPES (Student Emp.)' },
    { value: 'GIP', label: 'GIP (Govt Internship)' },
    { value: 'TUPAD', label: 'TUPAD (Emergency Emp.)' },
    { value: 'JobStart', label: 'JobStart' },
    { value: 'DILEEP', label: 'DILEEP' },
    { value: 'TESDA', label: 'TESDA Training' },
    { value: 'Others', label: 'Others' },
    { value: 'NONE', label: 'No Program Assigned' },
  ]

  const totalPages = computed<number>(() => {
    const count = Math.ceil(filteredCount.value / pageSize.value)
    return count > 0 ? count : 1
  })

  const paginatedApplicants = computed<ApplicantEntryRecord[]>(() => applicants.value)

  // Up to 5 page buttons centred on the current page
  const visiblePages = computed<number[]>(() => {
    const windowSize = Math.min(5, totalPages.value)
    const start = Math.min(Math.max(1, currentPage.value - 2), totalPages.value - windowSize + 1)
    return Array.from({ length: windowSize }, (_, i) => start + i)
  })

  const refetchFromFirstPage = () => {
    if (currentPage.value !== 1) {
      currentPage.value = 1 // page watcher fetches
    } else {
      fetchApplicants()
    }
  }

  watchDebounced(searchQuery, refetchFromFirstPage, { debounce: 350 })
  watch(
    [
      selectedGenderFilter,
      selectedEmploymentStatusFilter,
      selectedProgramFilter,
      selectedMunicipalityFilter,
      selectedEnteredByFilter,
    ],
    refetchFromFirstPage
  )
  watch([currentPage, pageSize], () => fetchApplicants())

  // Clamp the page if deletes shrank the result set
  watch(totalPages, (pages) => {
    if (currentPage.value > pages) {
      currentPage.value = pages
    }
  })

  // ─── Stats Summary ───
  const statsSummary = computed<ApplicantStatsSummary>(() => store.stats)

  // ─── Entered By (migration 147) ───
  // The signed-in office's own entries come first; a municipal office sees its own as "My Entries".

  const entrySourceOptions = computed(() => {
    const counts: Record<ApplicantEntrySource, number> = {
      provincial_peso: statsSummary.value.byProvincialPeso,
      municipal_peso: statsSummary.value.byMunicipalPeso,
      applicant: statsSummary.value.byApplicant,
    }
    const order: ApplicantEntrySource[] = isMunicipal.value
      ? ['municipal_peso', 'provincial_peso', 'applicant']
      : ['provincial_peso', 'municipal_peso', 'applicant']
    return order.map((value) => ({
      value,
      label: isMunicipal.value && value === 'municipal_peso' ? 'My Entries' : ENTRY_SOURCE_LABELS[value],
      count: counts[value],
    }))
  })

  const entrySourceLabel = (source: ApplicantEntrySource): string => ENTRY_SOURCE_LABELS[source]

  // ─── Programs & Categories (table cell, plain text) ───
  const PROGRAM_COLUMN_KEYS: { key: string; label: string }[] = [
    { key: 'GIP', label: 'GIP' },
    { key: 'TUPAD', label: 'TUPAD' },
    { key: 'SPES', label: 'SPES' },
    { key: 'JOBSTART', label: 'JobStart' },
    { key: 'DILEEP', label: 'DILEEP' },
    { key: 'TESDA', label: 'TESDA' },
    { key: 'OTHERS', label: 'Others' },
  ]

  const getProgramCategoriesText = (applicant: ApplicantEntryRecord): string => {
    const programs = PROGRAM_COLUMN_KEYS
      .filter(({ key }) => applicant.referredPrograms.some((p) => p.toUpperCase().includes(key)))
      .map(({ label }) => label)
    const categories = [
      applicant.is4psBeneficiary && '4Ps',
      applicant.hasDisability && 'PWD',
      (applicant.isOfw || applicant.isFormerOfw) && 'OFW',
    ].filter((c): c is string => Boolean(c))
    const items = [...programs, ...categories]
    return items.length > 0 ? items.join(', ') : 'General'
  }

  const toggleEnteredByFilter = (source: ApplicantEntrySource) => {
    selectedEnteredByFilter.value = selectedEnteredByFilter.value === source ? 'ALL' : source
  }

  // ─── Actions ───
  const refreshApplicants = () => {
    fetchApplicants(true)
  }

  const isExporting = ref(false)

  const exportCsv = async () => {
    const filterDesc = selectedProgramFilter.value !== 'ALL' ? selectedProgramFilter.value : selectedEmploymentStatusFilter.value
    isExporting.value = true
    try {
      exportApplicantsToCsv(await store.fetchAllFilteredApplicants(), filterDesc)
    } catch (error: any) {
      console.error('[useApplicantEntry] CSV export failed:', error)
      toastAlert.error('Export Failed', error.message || 'Unable to export applicant records.')
    } finally {
      isExporting.value = false
    }
  }

  const toggleProgramFilter = (prog: string) => {
    selectedProgramFilter.value = selectedProgramFilter.value === prog ? 'ALL' : prog
  }

  const clearSearch = () => {
    searchQuery.value = ''
  }

  const setPage = (page: number) => {
    if (page >= 1 && page <= totalPages.value) {
      currentPage.value = page
    }
  }

  const prevPage = () => {
    if (currentPage.value > 1) {
      currentPage.value--
    }
  }

  const nextPage = () => {
    if (currentPage.value < totalPages.value) {
      currentPage.value++
    }
  }

  // ─── Single Delete Dialog ───
  const applicantToDelete = ref<ApplicantEntryRecord | null>(null)
  const isDeleteDialogOpen = ref(false)
  const isDeleting = ref(false)

  const promptDeleteApplicant = (applicant: ApplicantEntryRecord) => {
    applicantToDelete.value = applicant
    isDeleteDialogOpen.value = true
  }

  const cancelDeleteApplicant = () => {
    isDeleteDialogOpen.value = false
    applicantToDelete.value = null
  }

  const confirmDeleteApplicant = async () => {
    if (!applicantToDelete.value) return
    isDeleting.value = true
    try {
      const deletedId = applicantToDelete.value.id
      const deleted = await deleteApplicant(deletedId)
      if (deleted) {
        selectedApplicantIds.value = selectedApplicantIds.value.filter((id) => id !== deletedId)
        isDeleteDialogOpen.value = false
        applicantToDelete.value = null
      }
    } finally {
      isDeleting.value = false
    }
  }

  // ─── Multi-Select & Bulk Delete ───
  const selectedApplicantIds = ref<string[]>([])
  const isBulkDeleteDialogOpen = ref(false)
  const isBulkDeleting = ref(false)

  // Selection is for bulk delete, so only the rows this account may delete can be selected
  const selectableApplicants = computed(() => paginatedApplicants.value.filter(canDeleteApplicant))

  const isAllSelected = computed(() => {
    if (selectableApplicants.value.length === 0) return false
    return selectableApplicants.value.every((a) => selectedApplicantIds.value.includes(a.id))
  })

  const isIndeterminate = computed(() => {
    if (isAllSelected.value) return false
    return selectableApplicants.value.some((a) => selectedApplicantIds.value.includes(a.id))
  })

  const toggleSelectAll = (checked?: boolean | 'indeterminate') => {
    const pageIds = selectableApplicants.value.map((a) => a.id)
    if (pageIds.length === 0) return

    const shouldSelect = typeof checked === 'boolean' ? checked : !isAllSelected.value
    if (shouldSelect) {
      selectedApplicantIds.value = Array.from(new Set([...selectedApplicantIds.value, ...pageIds]))
    } else {
      selectedApplicantIds.value = selectedApplicantIds.value.filter((id) => !pageIds.includes(id))
    }
  }

  const toggleSelectApplicant = (id: string, checked?: boolean | 'indeterminate') => {
    const shouldAdd = typeof checked === 'boolean' ? checked : !selectedApplicantIds.value.includes(id)
    if (shouldAdd) {
      const applicant = paginatedApplicants.value.find((a) => a.id === id)
      if (!applicant || !canDeleteApplicant(applicant)) return
      if (!selectedApplicantIds.value.includes(id)) {
        selectedApplicantIds.value = [...selectedApplicantIds.value, id]
      }
    } else {
      selectedApplicantIds.value = selectedApplicantIds.value.filter((i) => i !== id)
    }
  }

  const clearSelection = () => {
    selectedApplicantIds.value = []
  }

  const handleBulkDelete = async () => {
    if (selectedApplicantIds.value.length === 0) return
    isBulkDeleting.value = true
    try {
      const result = await bulkDeleteApplicants([...selectedApplicantIds.value])
      // Keep failed rows selected so the user can see which ones were skipped
      const deleted = new Set(result.deletedIds)
      selectedApplicantIds.value = selectedApplicantIds.value.filter((id) => !deleted.has(id))
      if (result.errors.length === 0) {
        isBulkDeleteDialogOpen.value = false
      }
    } finally {
      isBulkDeleting.value = false
    }
  }

  onMounted(() => {
    // A Municipal PESO has no Municipality filter, so one left by an earlier sign-in must not stay applied
    if (isMunicipal.value) selectedMunicipalityFilter.value = 'ALL'
    // Filters and current page live in the store, so returning to the page shows the same view
    store.fetchApplicantsIfStale()
  })

  // ─── Mobile Card View (DESIGN.md 13.2) ───
  const getApplicantCard = (applicant: ApplicantEntryRecord): SwipeCard => ({
    title: applicant.fullName,
    subtitle: [
      getApplicantPlace(applicant),
      applicant.sex,
      applicant.employmentStatus,
      entrySourceLabel(applicant.enteredBy),
    ].filter(Boolean).join(' · '),
  })

  /** Delete first (outer edge). Neither collapses the card: delete is confirmed, details is not destructive. */
  const getApplicantSwipeActions = (applicant: ApplicantEntryRecord): SwipeAction[] => [
    ...(canDeleteApplicant(applicant)
      ? [{ id: 'delete', label: 'Delete', icon: Trash2, dismiss: false, onSelect: () => promptDeleteApplicant(applicant) }]
      : []),
    { id: 'view', label: 'Details', icon: Eye, dismiss: false, onSelect: () => openDetails(applicant) },
  ]

  return {
    openRegistrationLinks,
    // Municipal PESO: the jobseekers it serves (the database scopes the rows, 171), no deletes
    canDelete,
    canDeleteApplicant,
    isMunicipal,
    placeLabel,
    getApplicantPlace,
    municipality,
    getApplicantCard,
    getApplicantSwipeActions,
    applicants,
    filteredCount,
    paginatedApplicants,
    visiblePages,
    availableMunicipalities,
    municipalityFilterOptions,
    programFilterOptions,
    totalPages,
    statsSummary,
    selectedApplicant,
    isAddApplicantOpen,
    isLoading,
    isSubmitting,
    searchQuery,
    selectedGenderFilter,
    selectedEmploymentStatusFilter,
    selectedProgramFilter,
    selectedMunicipalityFilter,
    selectedEnteredByFilter,
    entrySourceOptions,
    entrySourceLabel,
    getProgramCategoriesText,
    toggleEnteredByFilter,
    currentPage,
    pageSize,
    openDetails,
    closeDetails,
    openAddApplicant,
    closeAddApplicant,
    createApplicant,
    resetFilters,
    refreshApplicants,
    exportCsv,
    isExporting,
    toggleProgramFilter,
    clearSearch,
    setPage,
    prevPage,
    nextPage,
    getInitials,
    formatDateDisplay,

    // Single Delete
    applicantToDelete,
    isDeleteDialogOpen,
    isDeleting,
    promptDeleteApplicant,
    cancelDeleteApplicant,
    confirmDeleteApplicant,

    // Multi-Select & Bulk Delete
    selectedApplicantIds,
    isAllSelected,
    isIndeterminate,
    toggleSelectAll,
    toggleSelectApplicant,
    clearSelection,
    isBulkDeleteDialogOpen,
    isBulkDeleting,
    handleBulkDelete,
  }
}

