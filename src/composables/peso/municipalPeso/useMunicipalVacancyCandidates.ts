import { computed, ref, watch, type Ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Eye } from '@lucide/vue'
import type { SwipeAction } from '@/components/SwipeRow.vue'
import type { SwipeCard } from '@/types/common/swipeCard'
import { municipalVacancyService } from '@/services/peso/municipalPeso/municipalVacancyService'
import { useMunicipalVacancyStore } from '@/stores/peso/municipalPeso/municipalVacancyStore'
import {
  FIT_BAND_BADGE_CLASS,
  FIT_BAND_LABEL,
  formatFitShort,
  toFitCriterionViews,
  toFitGaps,
} from '@/helpers/common/jobVacancyFitHelper'
import type { MunicipalVacancyCandidate } from '@/types/peso/municipalPeso/vacancy'

const BAND_OPTIONS = [
  { value: 'ALL', label: 'All Fits' },
  { value: 'strong', label: 'Strong fit' },
  { value: 'partial', label: 'Partial fit' },
  { value: 'low', label: 'Low fit' },
]

/**
 * A vacancy's page → the town's jobseekers who fit it: each NSRP record scored against the vacancy's
 * requirements (migration 154), best first, counted the way the Vacancies list counts supply.
 */
export function useMunicipalVacancyCandidates(vacancyId: Ref<string | null | undefined>) {
  const route = useRoute()
  const router = useRouter()
  const { filters } = useMunicipalVacancyStore()

  const candidates = ref<MunicipalVacancyCandidate[]>([])
  const isLoading = ref(false)
  const loadError = ref('')
  const search = ref('')
  const band = ref('ALL')

  async function load(id: string | null | undefined) {
    candidates.value = []
    loadError.value = ''
    if (!id) return
    isLoading.value = true
    try {
      const rows = await municipalVacancyService.fetchCandidates(id, filters.supply)
      // Ignore a late answer after the user moved to another vacancy
      if (vacancyId.value === id) candidates.value = rows
    } catch (error: unknown) {
      loadError.value = error instanceof Error ? error.message : 'Failed to load the matching jobseekers.'
    } finally {
      isLoading.value = false
    }
  }

  watch(vacancyId, load, { immediate: true })

  const rows = computed(() => {
    const q = search.value.trim().toLowerCase()
    return candidates.value.filter((row) => {
      if (band.value !== 'ALL' && row.band !== band.value) return false
      if (!q) return true
      return [row.full_name, row.barangay ?? '', row.employment_status ?? ''].join(' ').toLowerCase().includes(q)
    })
  })
  const hasFilters = computed(() => search.value.trim() !== '' || band.value !== 'ALL')
  function clearFilters() {
    search.value = ''
    band.value = 'ALL'
  }

  const bandLabel = (row: MunicipalVacancyCandidate) => (row.band ? FIT_BAND_LABEL[row.band] : '—')
  const bandClass = (row: MunicipalVacancyCandidate) => (row.band ? FIT_BAND_BADGE_CLASS[row.band] : '')
  const metText = (row: MunicipalVacancyCandidate) => formatFitShort(row.met_count, row.required_count) ?? '—'
  /** Every requirement with its status, for the Requirements Met popover (as GIP's score breakdown) */
  const criteriaFor = (row: MunicipalVacancyCandidate) => toFitCriterionViews(row.fit)
  const criteriaAriaLabel = (row: MunicipalVacancyCandidate) => `View requirements met by ${row.full_name}`
  /** Requirements not or only partly met, by name ("Education, Skills") */
  const gapsText = (row: MunicipalVacancyCandidate) =>
    toFitGaps(toFitCriterionViews(row.fit))
      .map((gap) => gap.label)
      .join(', ') || 'None'

  /** The jobseeker's NSRP record, view only: editing stays in the Applicant Registry */
  function viewCandidate(row: MunicipalVacancyCandidate) {
    router.push({
      name: 'municipal-peso-vacancy-jobseeker',
      params: { source: route.params.source, id: route.params.id, applicantId: row.applicant_id },
    })
  }

  const getCard = (row: MunicipalVacancyCandidate): SwipeCard => ({
    title: row.full_name,
    subtitle: [`${row.score}% match`, bandLabel(row), row.barangay].filter(Boolean).join(' · '),
  })
  const getSwipeActions = (row: MunicipalVacancyCandidate): SwipeAction[] => [
    { id: 'view', label: 'View', icon: Eye, onSelect: () => viewCandidate(row) },
  ]

  return {
    rows,
    total: computed(() => candidates.value.length),
    isLoading,
    loadError,
    search,
    band,
    bandOptions: BAND_OPTIONS,
    hasFilters,
    clearFilters,
    bandLabel,
    bandClass,
    metText,
    criteriaFor,
    criteriaAriaLabel,
    gapsText,
    viewCandidate,
    getCard,
    getSwipeActions,
  }
}
