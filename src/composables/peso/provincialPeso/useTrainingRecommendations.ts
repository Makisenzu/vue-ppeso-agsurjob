import { computed, h, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import type { ColumnDef } from '@tanstack/vue-table'
import { getCoreRowModel, useVueTable } from '@tanstack/vue-table'
import { CalendarPlus, Eye } from '@lucide/vue'
import type { SwipeAction } from '@/components/SwipeRow.vue'
import type { SwipeCard } from '@/types/common/swipeCard'
import { useTrainingRecommendationsStore } from '@/stores/peso/provincialPeso/trainingRecommendationsStore'
import { usePesoScope } from '@/composables/peso/usePesoScope'
import { rowActionButton } from '@/composables/peso/provincialPeso/useSkillsTrainingTable'
import { SKILLS_TRAINING_PAGE_SIZE } from '@/helpers/peso/provincialPeso/skillsTrainingHelper'
import { formatDisplayDate } from '@/helpers/common/dateFormatHelper'
import type { TrainingRecommendation, TrainingRecommendationAction } from '@/types/peso/provincialPeso/skillsTraining'
import { leftAligned } from '@/helpers/common/tableAlignHelper'

const PERIOD_OPTIONS = [
  { value: '6M', label: 'Last 6 Months' },
  { value: 'YEAR', label: 'This Year' },
  { value: '2Y', label: 'Last 2 Years' },
]
const SUPPLY_OPTIONS = [
  { value: 'UNEMPLOYED', label: 'Unemployed Jobseekers' },
  { value: 'ALL', label: 'All Jobseekers' },
]
const ACTION_OPTIONS = [
  { value: 'TRAIN', label: 'Needs a Training' },
  { value: 'ALL', label: 'All Skills in Demand' },
]

/** What PESO should do about a skill, in words and badge tone */
export const RECOMMENDATION_ACTION: Record<TrainingRecommendationAction, { label: string; badgeClass: string }> = {
  TRAIN: { label: 'Conduct training', badgeClass: 'bg-destructive/10 text-destructive dark:bg-destructive/20' },
  REFER: { label: 'Refer from other towns', badgeClass: 'bg-warning/15 text-warning' },
  IN_TRAINING: { label: 'Trainees on the way', badgeClass: 'bg-info/15 text-info' },
  COVERED: { label: 'Covered', badgeClass: 'bg-success/15 text-success' },
}

/**
 * Skills Training → Recommended Trainings: which trainings to conduct, from the skills employers ask for and the
 * jobseekers missing. Provincial PESO sees the province and can plan a training from a row; a Municipal PESO
 * sees its own town.
 */
export function useTrainingRecommendations() {
  const router = useRouter()
  const { isMunicipal, isProvincial, municipality, pesoRoute } = usePesoScope()
  const store = useTrainingRecommendationsStore()
  const { rows, filters, batchSize, isLoading, loadError } = storeToRefs(store)

  onMounted(() => void store.load())
  watch(
    () => [filters.value.period, filters.value.supply],
    () => void store.load(),
  )

  // ─── Filters (the list is one row per skill, filtered here) ───
  const page = ref(0)
  watch(
    () => [filters.value.search, filters.value.category, filters.value.action, filters.value.period, filters.value.supply],
    () => {
      page.value = 0
    },
  )

  const categoryOptions = computed(() => [
    { value: 'ALL', label: 'All Categories' },
    ...[...new Set(rows.value.map((row) => row.category))].sort((a, b) => a.localeCompare(b)).map((c) => ({ value: c, label: c })),
  ])

  const filteredRows = computed(() => {
    const query = filters.value.search.trim().toLowerCase()
    return rows.value.filter(
      (row) =>
        (filters.value.action === 'ALL' || row.action === filters.value.action) &&
        (filters.value.category === 'ALL' || row.category === filters.value.category) &&
        (!query || row.skill_name.toLowerCase().includes(query)),
    )
  })

  const hasFilters = computed(
    () =>
      !!filters.value.search.trim() ||
      filters.value.category !== 'ALL' ||
      filters.value.action !== 'TRAIN' ||
      filters.value.supply !== 'UNEMPLOYED',
  )
  function clearFilters() {
    Object.assign(filters.value, { search: '', category: 'ALL', action: 'TRAIN', supply: 'UNEMPLOYED' })
  }

  /** Trainees per batch, typed: depends on the training provider */
  const batchModel = computed({
    get: () => (batchSize.value ? String(batchSize.value) : ''),
    set: (value: string | number) => {
      const n = Math.floor(Number(value))
      batchSize.value = Number.isFinite(n) && n > 0 ? Math.min(n, 1000) : null
    },
  })
  const batches = (need: number) => (batchSize.value && need > 0 ? Math.ceil(need / batchSize.value) : 0)

  const stats = computed(() => {
    const all = rows.value
    return [
      { label: 'Skills needing a training', value: all.filter((row) => row.action === 'TRAIN').length },
      { label: 'Trainees needed', value: all.reduce((sum, row) => sum + row.need, 0) },
      { label: 'Gap other towns can fill', value: all.reduce((sum, row) => sum + row.coverable, 0) },
      { label: 'Gap current trainees fill', value: all.reduce((sum, row) => sum + row.in_training, 0) },
    ]
  })

  const scopeLabel = computed(() => (isMunicipal.value ? municipality.value || 'your town' : 'Agusan del Sur'))

  // ─── Actions ───
  const viewSkill = (row: TrainingRecommendation) =>
    void router.push({ name: 'provincial-peso-skills-demand-skill', params: { skillId: String(row.skill_id) } })

  /** Opens Add Training with the skill, the town (a Municipal PESO's own, else the biggest gap) and a title filled in */
  const planTraining = (row: TrainingRecommendation) =>
    void router.push({
      name: pesoRoute('provincial-peso-skills-training'),
      query: {
        skill: String(row.skill_id),
        municipality: (isMunicipal.value ? municipality.value : row.places[0]?.place) || undefined,
        title: `${row.skill_name} Training`,
      },
    })

  // Both offices run their own trainings (migration 156)
  const canPlan = (row: TrainingRecommendation) => row.action === 'TRAIN'

  // ─── Table ───
  const placesText = (row: TrainingRecommendation) => row.places.map((p) => `${p.place} (${p.gap.toLocaleString()})`).join(', ')
  const needDetail = (row: TrainingRecommendation) => {
    const parts: string[] = []
    const n = batches(row.need)
    if (n > 0) parts.push(`≈ ${n} batch${n === 1 ? '' : 'es'}`)
    if (row.coverable > 0) parts.push(`${row.coverable.toLocaleString()} referable`)
    if (row.in_training > 0) parts.push(`${row.in_training.toLocaleString()} in training`)
    return parts.join(' · ')
  }
  const trainingsText = (row: TrainingRecommendation) => {
    const parts: string[] = []
    if (row.planned_trainings > 0) parts.push(`${row.planned_trainings} ongoing / upcoming`)
    parts.push(row.last_trained ? `Last: ${formatDisplayDate(row.last_trained)}` : 'Never trained')
    return parts.join(' · ')
  }

  const centerHeader = (label: string) => () => h('div', { class: 'text-center' }, label)
  const stack = (main: string, sub: string, mainClass = '') =>
    h('div', { class: 'grid justify-items-center gap-0.5' }, [
      h('span', { class: ['text-sm tabular-nums', mainClass] }, main),
      sub ? h('span', { class: 'max-w-[220px] truncate text-xs text-muted-foreground tabular-nums', title: sub }, sub) : null,
    ])

  const columns = computed<ColumnDef<TrainingRecommendation>[]>(() => [
    {
      id: 'skill',
      header: leftAligned('Skill'),
      cell: ({ row }) =>
        h('div', { class: 'grid gap-0.5 text-left' }, [
          h('span', { class: 'max-w-[240px] truncate text-sm font-medium', title: row.original.skill_name }, row.original.skill_name),
          h('span', { class: 'text-xs text-muted-foreground' }, row.original.category),
        ]),
    },
    {
      id: 'demand',
      header: centerHeader('Demand'),
      cell: ({ row }) =>
        stack(
          row.original.demand.toLocaleString(),
          `${row.original.vacancies} vacanc${row.original.vacancies === 1 ? 'y' : 'ies'} · ${row.original.employers} employer${row.original.employers === 1 ? '' : 's'}`,
        ),
    },
    {
      id: 'supply',
      header: centerHeader('Supply'),
      cell: ({ row }) => stack(row.original.supply.toLocaleString(), ''),
    },
    {
      id: 'gap',
      header: centerHeader('Gap'),
      cell: ({ row }) =>
        stack(row.original.gap.toLocaleString(), isMunicipal.value ? '' : placesText(row.original), row.original.gap > 0 ? 'font-semibold text-destructive' : 'text-muted-foreground'),
    },
    {
      id: 'need',
      header: centerHeader('Trainees Needed'),
      cell: ({ row }) => stack(row.original.need.toLocaleString(), needDetail(row.original), row.original.need > 0 ? 'text-base font-bold' : 'text-muted-foreground'),
    },
    {
      id: 'trainings',
      header: 'Trainings',
      cell: ({ row }) => h('span', { class: 'text-xs text-muted-foreground' }, trainingsText(row.original)),
    },
    {
      id: 'action',
      header: 'Recommendation',
      cell: ({ row }) => {
        const action = RECOMMENDATION_ACTION[row.original.action]
        return h('span', { class: ['inline-flex rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap', action.badgeClass] }, action.label)
      },
    },
    {
      id: 'actions',
      header: () => h('div', { class: 'text-center' }, 'Actions'),
      cell: ({ row }) =>
        h('div', { class: 'flex items-center justify-center gap-1' }, [
          canPlan(row.original) ? rowActionButton('Plan this training', CalendarPlus, () => planTraining(row.original)) : null,
          isProvincial.value ? rowActionButton('View skill details', Eye, () => viewSkill(row.original)) : null,
        ]),
    },
  ])

  const pageRows = computed(() => filteredRows.value.slice(page.value * SKILLS_TRAINING_PAGE_SIZE, (page.value + 1) * SKILLS_TRAINING_PAGE_SIZE))

  const table = useVueTable({
    get data() {
      return pageRows.value
    },
    get columns() {
      return columns.value
    },
    getRowId: (row) => String(row.skill_id),
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
  })

  const pageCount = computed(() => Math.max(1, Math.ceil(filteredRows.value.length / SKILLS_TRAINING_PAGE_SIZE)))
  const canPrevious = computed(() => page.value > 0)
  const canNext = computed(() => page.value + 1 < pageCount.value)
  const previousPage = () => canPrevious.value && page.value--
  const nextPage = () => canNext.value && page.value++
  const rangeLabel = computed(() => {
    const total = filteredRows.value.length
    if (total === 0) return '0 skills'
    const first = page.value * SKILLS_TRAINING_PAGE_SIZE + 1
    return `${first.toLocaleString()}–${Math.min(total, first + pageRows.value.length - 1).toLocaleString()} of ${total.toLocaleString()}`
  })

  // ─── Mobile cards (DESIGN.md §13.2) ───
  const getCard = (row: TrainingRecommendation): SwipeCard => ({
    title: row.skill_name,
    subtitle: `${RECOMMENDATION_ACTION[row.action].label} · Need ${row.need.toLocaleString()} · Demand ${row.demand.toLocaleString()} · Supply ${row.supply.toLocaleString()} · Gap ${row.gap.toLocaleString()}`,
  })

  function getSwipeActions(row: TrainingRecommendation): SwipeAction[] {
    const actions: SwipeAction[] = []
    if (canPlan(row)) actions.push({ id: 'plan', label: 'Plan', icon: CalendarPlus, onSelect: () => planTraining(row), dismiss: false })
    if (isProvincial.value) actions.push({ id: 'view', label: 'View', icon: Eye, onSelect: () => viewSkill(row), dismiss: false })
    return actions
  }

  const goToTrainings = () => router.push({ name: pesoRoute('provincial-peso-skills-training') })

  return {
    rows,
    filteredRows,
    filters,
    isLoading,
    loadError,
    reload: store.load,
    isMunicipal,
    isProvincial,
    scopeLabel,
    periodOptions: PERIOD_OPTIONS,
    supplyOptions: SUPPLY_OPTIONS,
    actionOptions: ACTION_OPTIONS,
    categoryOptions,
    batchModel,
    hasFilters,
    clearFilters,
    stats,
    table,
    columns,
    canPrevious,
    canNext,
    previousPage,
    nextPage,
    rangeLabel,
    getCard,
    getSwipeActions,
    goToTrainings,
  }
}
