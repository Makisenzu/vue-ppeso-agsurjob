import { computed, onMounted, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'
import { Eye } from '@lucide/vue'
import type { SwipeAction } from '@/components/SwipeRow.vue'
import type { SwipeCard } from '@/types/common/swipeCard'
import { usePesoScope } from '@/composables/peso/usePesoScope'
import { DEFAULT_VACANCY_FILTERS, useMunicipalVacancyStore } from '@/stores/peso/municipalPeso/municipalVacancyStore'
import {
  COVERAGE_BADGE_CLASSES,
  COVERAGE_LABELS,
  VACANCY_SOURCE_LABELS,
  VACANCY_SOURCE_OPTIONS,
  VACANCY_STATUS_OPTIONS,
  VACANCY_SUPPLY_OPTIONS,
  vacancyCoverage,
} from '@/helpers/peso/municipalPeso/municipalVacancyHelper'
import { formatDisplayDateInWords } from '@/helpers/common/dateFormatHelper'
import type { MunicipalVacancyRow } from '@/types/peso/municipalPeso/vacancy'

const DEFAULT_FILTERS = DEFAULT_VACANCY_FILTERS
const PAGE_SIZE = 10

/**
 * Municipal PESO → Vacancies (view only): company openings, job fair vacancies and recruitment activity job orders across the province, each
 * against how many of the town's own jobseekers have its required skills, so the office sees which demand,
 * at home or in other towns, it can supply.
 */
export function useMunicipalVacancies() {
  const router = useRouter()
  const { municipality } = usePesoScope()
  const store = useMunicipalVacancyStore()
  const { rows: allRows, isLoading, loadError, page } = storeToRefs(store)
  const { filters, load } = store

  // Supply is counted in the database; the rest filters the loaded list
  watch(() => filters.supply, load)
  onMounted(load)

  const rows = computed(() => {
    const q = filters.search.trim().toLowerCase()
    return allRows.value.filter((row) => {
      if (filters.source !== 'ALL' && row.source !== filters.source) return false
      if (filters.status === 'OPEN' && !row.is_open) return false
      if (filters.status === 'CLOSED' && row.is_open) return false
      if (filters.town === 'MINE' && !row.is_my_town) return false
      if (filters.town !== 'ALL' && filters.town !== 'MINE' && row.place !== filters.town) return false
      if (!q) return true
      return [row.position_title, row.employer_name, row.job_fair_title ?? '', ...row.required_skills]
        .join(' ')
        .toLowerCase()
        .includes(q)
    })
  })

  // ─── Pages of 10 ───
  const pageCount = computed(() => Math.max(Math.ceil(rows.value.length / PAGE_SIZE), 1))
  const pagedRows = computed(() => rows.value.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE))
  const canPreviousPage = computed(() => page.value > 1)
  const canNextPage = computed(() => page.value < pageCount.value)
  const previousPage = () => {
    if (canPreviousPage.value) page.value -= 1
  }
  const nextPage = () => {
    if (canNextPage.value) page.value += 1
  }
  const setPage = (value: number) => {
    page.value = Math.min(Math.max(value, 1), pageCount.value)
  }
  /** Up to 5 page numbers around the current one, as the Applicant Registry shows them */
  const visiblePages = computed<number[]>(() => {
    const windowSize = Math.min(5, pageCount.value)
    const start = Math.min(Math.max(1, page.value - 2), pageCount.value - windowSize + 1)
    return Array.from({ length: windowSize }, (_, i) => start + i)
  })
  const firstShown = computed(() => (rows.value.length === 0 ? 0 : (page.value - 1) * PAGE_SIZE + 1))
  const lastShown = computed(() => Math.min(page.value * PAGE_SIZE, rows.value.length))
  // A new search or filter starts on page 1; a shorter list never leaves the page past its end
  watch(() => [filters.search, filters.source, filters.status, filters.town, filters.supply], () => (page.value = 1))
  watch(pageCount, (count) => {
    if (page.value > count) page.value = count
  })

  const hasFilters = computed(
    () =>
      filters.search.trim() !== '' ||
      filters.source !== DEFAULT_FILTERS.source ||
      filters.status !== DEFAULT_FILTERS.status ||
      filters.town !== DEFAULT_FILTERS.town ||
      filters.supply !== DEFAULT_FILTERS.supply,
  )
  function clearFilters() {
    Object.assign(filters, DEFAULT_FILTERS)
  }

  // Employer towns in the list; the town's own first as "My town"
  const townOptions = computed(() => {
    const towns = [...new Set(allRows.value.map((row) => row.place).filter((place) => place && place !== 'Unspecified'))]
    towns.sort((a, b) => a.localeCompare(b))
    return [
      { value: 'ALL', label: 'All Towns' },
      { value: 'MINE', label: `My Town${municipality.value ? ` (${municipality.value})` : ''}` },
      ...towns.map((town) => ({ value: town, label: town })),
    ]
  })

  // ─── Summary of the rows shown ───
  const summary = computed(() => {
    const list = rows.value
    return {
      vacancies: list.length,
      slots: list.reduce((sum, row) => sum + row.slots, 0),
      covered: list.filter((row) => vacancyCoverage(row) === 'covered').length,
      short: list.filter((row) => ['short', 'none'].includes(vacancyCoverage(row))).length,
    }
  })

  const subtitle = computed(
    () =>
      `Company openings, job fair vacancies and recruitment activity job orders across the province, against the skills of ${municipality.value || 'your town'}'s own jobseekers.`,
  )

  const coverageLabel = (row: MunicipalVacancyRow) => COVERAGE_LABELS[vacancyCoverage(row)]
  const coverageClass = (row: MunicipalVacancyRow) => COVERAGE_BADGE_CLASSES[vacancyCoverage(row)]
  const sourceLabel = (row: MunicipalVacancyRow) => VACANCY_SOURCE_LABELS[row.source]

  /** Company opening: its validity; job fair vacancy: the fair's name and date; job order: the activity's */
  function sourceDetail(row: MunicipalVacancyRow): string {
    if (row.source === 'recruitment_activity') {
      return [row.activity_type, row.activity_town ?? 'PPESO', row.activity_date ? formatDisplayDateInWords(row.activity_date) : '']
        .filter(Boolean)
        .join(' · ')
    }
    if (row.source === 'job_fair') {
      return [
        row.job_fair_title,
        row.job_fair_town ?? 'PPESO',
        row.job_fair_date ? formatDisplayDateInWords(row.job_fair_date) : '',
      ]
        .filter(Boolean)
        .join(' · ')
    }
    return row.valid_until ? `Until ${formatDisplayDateInWords(row.valid_until)}` : 'No end date'
  }

  function supplyText(row: MunicipalVacancyRow): string {
    if (row.ready === null) return '—'
    return row.ready.toLocaleString()
  }

  /** The vacancy's own page (DESIGN.md 5.1: a page, not a modal) */
  function viewVacancy(row: MunicipalVacancyRow) {
    const [source, id] = row.row_id.split(':')
    router.push({ name: 'municipal-peso-vacancy', params: { source, id } })
  }

  const getSwipeActions = (row: MunicipalVacancyRow): SwipeAction[] => [
    { id: 'view', label: 'View', icon: Eye, onSelect: () => viewVacancy(row) },
  ]

  const getCard = (row: MunicipalVacancyRow): SwipeCard => ({
    title: row.position_title,
    subtitle: [row.employer_name, `${row.slots} slot${row.slots === 1 ? '' : 's'}`, coverageLabel(row)].join(' · '),
  })

  return {
    rows,
    pagedRows,
    pageCount,
    canPreviousPage,
    canNextPage,
    previousPage,
    nextPage,
    setPage,
    page,
    visiblePages,
    firstShown,
    lastShown,
    isLoading,
    loadError,
    load,
    filters,
    hasFilters,
    clearFilters,
    summary,
    subtitle,
    sourceOptions: VACANCY_SOURCE_OPTIONS,
    statusOptions: VACANCY_STATUS_OPTIONS,
    townOptions,
    supplyOptions: VACANCY_SUPPLY_OPTIONS,
    coverageLabel,
    coverageClass,
    sourceLabel,
    sourceDetail,
    supplyText,
    getCard,
    getSwipeActions,
    viewVacancy,
  }
}
