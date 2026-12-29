import { computed, onMounted, ref, watch } from 'vue'
import { useDebounceFn } from '@vueuse/core'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { Eye, UserPlus } from '@lucide/vue'
import type { SwipeAction } from '@/components/SwipeRow.vue'
import type { SwipeCard } from '@/types/common/swipeCard'
import { useGipStore } from '@/stores/peso/provincialPeso/gipStore'
import { LPII_CONFIG, getInitials } from '@/helpers/peso/provincialPeso/gipHelper'
import type { GipPriorityApplicantRecord } from '@/types/peso/provincialPeso/gip'
import { pageWindow } from '@/composables/common/usePageNumbers'
import { usePesoScope } from '@/composables/peso/usePesoScope'
import { useReferenceListStore } from '@/stores/common/referenceListStore'

export function useGipPriorityApplicants() {
  const { pesoRoute } = usePesoScope()
  const router = useRouter()
  const store = useGipStore()

  // One page of the ranking at a time; the ranking, filters and totals run in the database (migration 164)
  const { priorityApplicants, priorityTotal, prioritySummary, isPriorityLoading } = storeToRefs(store)
  const { fetchPriorityApplicants, exportPriorityCsv } = store

  // Course codes come from the course reference list (bounded, loaded once per session)
  const referenceLists = useReferenceListStore()
  const courseCodes = computed(() => {
    const codes = new Map<string, string>()
    for (const course of referenceLists.courses) {
      if (course.abbreviation?.trim()) codes.set(course.name.trim().toLowerCase(), course.abbreviation.trim())
    }
    return codes
  })
  /** The course's code (e.g. BSIT), or the name as typed when the course has none */
  const getCourseCode = (course: string) => courseCodes.value.get(course.trim().toLowerCase()) ?? course

  // ─── Filter & Pagination State ───
  const searchQuery = ref('')
  const selectedMunicipality = ref('ALL')
  const selectedTier = ref('ALL')
  const currentPage = ref(1)
  const pageSize = ref(10)

  // Municipalities in the ranking (all of it, not just this page)
  const availableMunicipalities = computed(() => prioritySummary.value.municipalities)

  // Summary statistics, counted in the database
  const stats = computed(() => {
    const { total, maxScore, avgScore, highCount } = prioritySummary.value
    return { total, maxScore, avgScore, highCount }
  })

  /** The page on screen (both names the page uses) */
  const filteredPriorityList = computed(() => priorityApplicants.value)
  const paginatedPriorityList = computed(() => priorityApplicants.value)

  const totalPages = computed(() => {
    return Math.ceil(priorityTotal.value / pageSize.value) || 1
  })

  const visiblePages = computed(() => pageWindow(currentPage.value, totalPages.value))

  const currentQuery = () => ({
    search: searchQuery.value.trim(),
    municipality: selectedMunicipality.value !== 'ALL' ? selectedMunicipality.value : '',
    tier: selectedTier.value !== 'ALL' ? selectedTier.value : '',
    pageIndex: currentPage.value - 1,
    pageSize: pageSize.value,
  })

  const loadPage = (forceRefresh = false) => fetchPriorityApplicants(forceRefresh, currentQuery())
  const loadPageDebounced = useDebounceFn(() => loadPage(), 300)

  // A new filter starts again from the first page; typing waits for a pause
  watch([searchQuery, selectedMunicipality, selectedTier], ([search], [previousSearch]) => {
    if (currentPage.value !== 1) {
      currentPage.value = 1
      return // the page watcher loads it
    }
    if (search !== previousSearch) void loadPageDebounced()
    else void loadPage()
  })
  watch([currentPage, pageSize], () => {
    void loadPage()
  })

  // ─── Actions & Navigation ───
  const handleRefresh = async () => {
    await loadPage(true)
  }

  const resetFilters = () => {
    searchQuery.value = ''
    selectedMunicipality.value = 'ALL'
    selectedTier.value = 'ALL'
    currentPage.value = 1
  }

  const goBack = () => {
    router.push({ name: pesoRoute('provincial-peso-gip-applicants') })
  }

  const navigateToProfile = (record: GipPriorityApplicantRecord) => {
    router.push({
      name: pesoRoute('provincial-peso-gip-applicant-details'),
      params: { id: record.applicantId },
    })
  }

  const navigateToDeploy = (record: GipPriorityApplicantRecord) => {
    router.push({
      name: pesoRoute('provincial-peso-gip-add'),
      query: { applicantId: record.applicantId || record.gipApplicantId },
    })
  }

  // Visual helpers
  const getRankBadgeClass = (rank: number) => {
    if (rank <= 3) return 'bg-primary text-primary-foreground border-transparent font-bold'
    return 'bg-muted text-muted-foreground border-border font-semibold'
  }

  const getScoreColorClass = (score: number) => {
    if (score >= 70) return 'text-success font-bold'
    if (score >= 50) return 'text-info font-bold'
    if (score >= 30) return 'text-warning font-medium'
    return 'text-muted-foreground'
  }

  /** Per-criterion points an applicant accumulated toward the 100-point priority score */
  const getScoreBreakdown = (record: GipPriorityApplicantRecord) => [
    { label: 'Student / Fresh Grad', score: record.statusScore, max: 15 },
    { label: 'Academic Awards', score: record.academicScore, max: 15 },
    { label: 'Civil Service / Board', score: record.eligibilityScore, max: 10 },
    { label: 'Certifications / TESDA', score: record.certScore, max: 10 },
    { label: 'Poverty Incidence (LPII)', score: record.povertyScore, max: 25 },
    { label: 'Unemployment Rate (LPII)', score: record.unemploymentScore, max: 25 },
  ]

  onMounted(async () => {
    void referenceLists.loadReferenceLists()
    await loadPage()
  })

  // ─── Mobile Card View (DESIGN.md 13.2) ───
  const getPriorityCard = (record: GipPriorityApplicantRecord): SwipeCard => ({
    title: `#${record.rank} ${record.fullName}`,
    subtitle: [record.municipality, LPII_CONFIG[record.lpiiTag]?.label, `Score ${record.totalPriorityScore}/100`].filter(Boolean).join(' · '),
  })
  /** Deploy is the main action (outer edge); nothing here is destructive, so neither collapses the card */
  const getPrioritySwipeActions = (record: GipPriorityApplicantRecord): SwipeAction[] => [
    { id: 'deploy', label: 'Deploy', icon: UserPlus, dismiss: false, onSelect: () => navigateToDeploy(record) },
    { id: 'profile', label: 'Profile', icon: Eye, dismiss: false, onSelect: () => navigateToProfile(record) },
  ]

  return {
    getPriorityCard,
    getPrioritySwipeActions,
    // State & Data
    priorityApplicants,
    priorityTotal,
    isPriorityLoading,
    filteredPriorityList,
    paginatedPriorityList,
    availableMunicipalities,
    stats,

    // Filters & Pagination
    searchQuery,
    selectedMunicipality,
    selectedTier,
    currentPage,
    pageSize,
    totalPages,
    visiblePages,

    // Actions & Navigation
    handleRefresh,
    resetFilters,
    exportPriorityCsv,
    goBack,
    navigateToProfile,
    navigateToDeploy,

    // Visual Helpers
    getRankBadgeClass,
    getScoreColorClass,
    getScoreBreakdown,
    getCourseCode,
    getInitials,
    LPII_CONFIG,
  }
}
