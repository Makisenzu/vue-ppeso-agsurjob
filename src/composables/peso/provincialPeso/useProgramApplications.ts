import { onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { watchDebounced } from '@vueuse/core'
import { Eye } from '@lucide/vue'
import type { SwipeAction } from '@/components/SwipeRow.vue'
import type { SwipeCard } from '@/types/common/swipeCard'
import { programApplicationService } from '@/services/peso/provincialPeso/programApplicationService'
import { AGSUR_MUNICIPALITIES } from '@/helpers/peso/provincialPeso/excelImportHelper'
import { PROVINCIAL_OFFICE } from '@/helpers/peso/pesoReferralHelper'
import { getGipStatusBadgeClass } from '@/helpers/peso/provincialPeso/gipHelper'
import { getTupadStatusBadgeClass } from '@/helpers/peso/provincialPeso/tupadHelper'
import { getSpesApplicantStatusBadgeClass } from '@/helpers/peso/provincialPeso/spesHelper'
import { formatDisplayDate } from '@/helpers/common/dateFormatHelper'
import type { ProgramApplicationFilters, ProgramApplicationRow } from '@/types/peso/provincialPeso/programApplication'

const PAGE_SIZE = 10

const PROGRAM_FILTER_OPTIONS = [
  { value: 'ALL', label: 'All Programs' },
  { value: 'GIP', label: 'GIP' },
  { value: 'SPES', label: 'SPES' },
  { value: 'TUPAD', label: 'TUPAD' },
]
const OFFICE_FILTER_OPTIONS = [
  { value: 'ALL', label: 'All Offices' },
  { value: 'PROVINCIAL', label: PROVINCIAL_OFFICE },
  ...AGSUR_MUNICIPALITIES.map((town) => ({ value: town, label: `${town} PESO` })),
]
const STATUS_BADGE_CLASS = { GIP: getGipStatusBadgeClass, SPES: getSpesApplicantStatusBadgeClass, TUPAD: getTupadStatusBadgeClass }

/** Provincial PESO: who applied to which program at which office. Each office works on its own in its program pages. */
export function useProgramApplications() {
  const router = useRouter()

  const rows = ref<ProgramApplicationRow[]>([])
  const total = ref(0)
  const page = ref(1)
  const isLoading = ref(false)
  const loadError = ref('')
  const filters = reactive<ProgramApplicationFilters>({ program: 'ALL', office: 'ALL', search: '' })

  let loadId = 0
  async function load() {
    const current = ++loadId
    isLoading.value = true
    loadError.value = ''
    try {
      const result = await programApplicationService.fetchPage(filters, page.value, PAGE_SIZE)
      if (current !== loadId) return
      rows.value = result.rows
      total.value = result.total
    } catch (error: unknown) {
      if (current === loadId) loadError.value = error instanceof Error ? error.message : 'Failed to load the applications.'
    } finally {
      if (current === loadId) isLoading.value = false
    }
  }

  function reloadFromStart() {
    if (page.value === 1) void load()
    else page.value = 1
  }
  watch(page, load)
  watch(() => [filters.program, filters.office], reloadFromStart)
  watchDebounced(() => filters.search, reloadFromStart, { debounce: 300 })
  onMounted(load)

  const getStatusClass = (row: ProgramApplicationRow) => STATUS_BADGE_CLASS[row.program](row.status)

  function viewRecord(row: ProgramApplicationRow) {
    if (row.applicant_id) void router.push({ name: 'provincial-peso-entry-details', params: { id: row.applicant_id } })
  }

  // ─── Mobile cards (DESIGN.md 13.2) ───
  const getCard = (row: ProgramApplicationRow): SwipeCard => ({
    title: row.subject_name,
    subtitle: [row.program, row.status, row.office, formatDisplayDate(row.applied_at)].join(' · '),
  })
  const getSwipeActions = (row: ProgramApplicationRow): SwipeAction[] =>
    row.applicant_id ? [{ id: 'view', label: 'Record', icon: Eye, dismiss: false, onSelect: () => viewRecord(row) }] : []

  return {
    rows,
    total,
    page,
    pageSize: PAGE_SIZE,
    isLoading,
    loadError,
    load,
    filters,
    programOptions: PROGRAM_FILTER_OPTIONS,
    officeOptions: OFFICE_FILTER_OPTIONS,
    getStatusClass,
    viewRecord,
    getCard,
    getSwipeActions,
  }
}
