import { computed, onMounted, reactive, ref, watch } from 'vue'
import { endOfMonth, endOfYear, format, getYear } from 'date-fns'
import { usePesoScope } from '@/composables/peso/usePesoScope'
import { toDisplayableDate } from '@/helpers/common/dateFormatHelper'
import { isOtherTownRow } from '@/helpers/peso/reports/otherTownRows'
import { municipalDashboardService } from '@/services/peso/municipalPeso/municipalDashboardService'
import { pesoReportService } from '@/services/peso/pesoReportService'
import type { ChartConfig } from '@/components/ui/chart'
import type { SearchSelectOption } from '@/types/common/searchSelect'
import type { BarangayRegistrationPoint, RegistrationStatus } from '@/types/peso/municipalPeso/dashboard'

/** The "all" choice of the month and status filters */
const ALL = 'all'
/** Room each barangay needs for its slanted name; a narrower card scrolls sideways */
const POINT_WIDTH = 32

/** Same series colors as the PESO reports: blue and orange, checked for color-blind separation in both modes */
const COLORS = { employed: 'var(--chart-report-a)', unemployed: 'var(--chart-report-b)' } as const

const SERIES: readonly { key: RegistrationStatus; label: string }[] = [
  { key: 'employed', label: 'Employed' },
  { key: 'unemployed', label: 'Unemployed' },
]
const STATUS_OPTIONS: SearchSelectOption[] = [
  { value: ALL, label: 'All statuses' },
  ...SERIES.map(({ key, label }) => ({ value: key, label })),
]

const toPoint = (area: string, employed: number, unemployed: number, registered: number): BarangayRegistrationPoint => ({
  area,
  employed,
  unemployed,
  registered,
  employedText: employed.toLocaleString(),
  unemployedText: unemployed.toLocaleString(),
  registeredText: registered.toLocaleString(),
})

/**
 * Dashboard line graph: jobseekers registered in the picked year or month, per barangay of the town. Counted in the
 * database by the Applicants by Employment Status report (migration 171), so the graph and the report agree.
 */
export function useMunicipalBarangayRegistrations() {
  const { municipality } = usePesoScope()

  const thisYear = getYear(new Date())
  const firstYear = ref(thisYear)
  const filters = reactive<{ year: number; month: number | typeof ALL; status: RegistrationStatus | typeof ALL }>({
    year: thisYear,
    month: ALL,
    status: ALL,
  })

  /** From this year back to the year of the first registration */
  const yearOptions = computed(() => Array.from({ length: thisYear - firstYear.value + 1 }, (_, back) => thisYear - back))
  /** January to December; this year stops at the current month */
  const monthOptions = computed<SearchSelectOption[]>(() => [
    { value: ALL, label: 'All months' },
    ...Array.from({ length: filters.year === thisYear ? new Date().getMonth() + 1 : 12 }, (_, month) => ({
      value: month,
      label: format(new Date(filters.year, month, 1), 'MMMM'),
    })),
  ])

  const points = ref<BarangayRegistrationPoint[]>([])
  const isLoading = ref(true)
  const hasLoaded = ref(false)
  const loadError = ref('')
  // A newer load wins: an older, slower response is dropped
  let sequence = 0

  async function load() {
    const current = ++sequence
    // No town on the account: the dashboard says so in place of the graph
    if (!municipality.value) {
      isLoading.value = false
      return
    }
    const from = new Date(filters.year, filters.month === ALL ? 0 : filters.month, 1)
    isLoading.value = true
    loadError.value = ''
    try {
      const rows = await pesoReportService.applicantsByEmployment({
        dateFrom: format(from, 'yyyy-MM-dd'),
        dateTo: format(filters.month === ALL ? endOfYear(from) : endOfMonth(from), 'yyyy-MM-dd'),
        municipality: municipality.value,
      })
      if (current !== sequence) return
      const next = rows
        .filter((row) => !isOtherTownRow(row))
        .map((row) => toPoint(row.area, row.employed, row.unemployed, row.total))
      // Jobseekers served from elsewhere have no barangay here: one point for all of them, at the end
      const others = rows.filter(isOtherTownRow)
      if (others.length > 0) {
        const sum = (key: 'employed' | 'unemployed' | 'total') => others.reduce((total, row) => total + row[key], 0)
        next.push(toPoint('Other towns', sum('employed'), sum('unemployed'), sum('total')))
      }
      points.value = next
      hasLoaded.value = true
    } catch (error: unknown) {
      if (current !== sequence) return
      loadError.value = error instanceof Error ? error.message : 'Failed to load the registrations.'
    } finally {
      if (current === sequence) isLoading.value = false
    }
  }

  /** The year filter's oldest choice; without it the graph still works for this year */
  async function loadFirstYear() {
    try {
      const first = toDisplayableDate(await municipalDashboardService.fetchFirstRegistration())
      if (first) firstYear.value = Math.min(getYear(first), thisYear)
    } catch {
      firstYear.value = thisYear
    }
  }

  onMounted(() => {
    void load()
    void loadFirstYear()
  })
  watch(
    () => [filters.year, filters.month],
    () => {
      // Back to this year with a month that hasn't come yet: show the whole year (this watch runs again)
      if (!monthOptions.value.some((option) => option.value === filters.month)) filters.month = ALL
      else void load()
    }
  )

  // ─── The status filter only picks the lines: both counts come with every load ───
  const shownSeries = computed(() => SERIES.filter(({ key }) => filters.status === ALL || filters.status === key))
  const showsAllStatuses = computed(() => filters.status === ALL)

  /** Keyed by the points' text fields: the shared tooltip leaves out a numeric 0 */
  const chartConfig = computed<ChartConfig>(() => ({
    ...(showsAllStatuses.value && { registeredText: { label: 'Registered' } }),
    ...Object.fromEntries(shownSeries.value.map(({ key, label }) => [`${key}Text`, { label, color: COLORS[key] }])),
  }))

  const totals = computed(() => ({
    registered: points.value.reduce((sum, point) => sum + point.registered, 0),
    employed: points.value.reduce((sum, point) => sum + point.employed, 0),
    unemployed: points.value.reduce((sum, point) => sum + point.unemployed, 0),
  }))
  const isEmpty = computed(() => shownSeries.value.every(({ key }) => totals.value[key] === 0))

  /** From zero, and at least 4 high so a quiet month doesn't get fractional gridlines */
  const yDomain = computed<[number, number]>(() => [
    0,
    Math.max(4, ...points.value.flatMap((point) => shownSeries.value.map(({ key }) => point[key]))),
  ])

  return {
    filters,
    yearOptions,
    monthOptions,
    statusOptions: STATUS_OPTIONS,
    shownSeries,
    showsAllStatuses,
    isEmpty,
    points,
    isLoading,
    hasLoaded,
    loadError,
    totals,
    yDomain,
    xDomain: computed<[number, number]>(() => [-0.5, Math.max(points.value.length, 1) - 0.5]),
    tickValues: computed(() => points.value.map((_, index) => index)),
    minWidth: computed(() => `${points.value.length * POINT_WIDTH + 60}px`),
    chartConfig,
    lineColors: computed(() => shownSeries.value.map(({ key }) => COLORS[key])),
    x: (_point: BarangayRegistrationPoint, index: number) => index,
    y: computed(() => shownSeries.value.map(({ key }) => (point: BarangayRegistrationPoint) => point[key])),
    formatTick: (index: number | Date) => points.value[Number(index)]?.area ?? '',
    load,
  }
}
