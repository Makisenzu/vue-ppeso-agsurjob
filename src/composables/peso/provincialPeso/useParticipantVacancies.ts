import { computed, h, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute, useRouter } from 'vue-router'
import type { ColumnDef, ColumnFiltersState, SortingState } from '@tanstack/vue-table'
import {
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useVueTable,
} from '@tanstack/vue-table'

import { valueUpdater } from '@/components/ui/table/utils'
import { Badge } from '@/components/ui/badge'
import { useJobFairParticipantStore } from '@/stores/peso/provincialPeso/jobFairParticipantStore'
import {
  formatOptionalDate,
  formatParticipantAddress,
  getParticipantStatusBadgeClass,
  getVacancyStatusBadgeClass,
} from '@/helpers/peso/provincialPeso/jobFairHelper'
import { renderRowActions, toSwipeActions, type RowActionHandlers } from '@/helpers/peso/provincialPeso/jobFairTableHelper'
import type { SwipeCard } from '@/types/common/swipeCard'
import { NATURE_OF_WORK_OPTIONS, type JobFairVacancyDetails } from '@/types/peso/provincialPeso/jobFair'
import { usePesoScope } from '@/composables/peso/usePesoScope'
import { useJobFairAccess } from '@/composables/peso/provincialPeso/useJobFairAccess'
import { leftAligned } from '@/helpers/common/tableAlignHelper'

export function useParticipantVacancies() {
  const { pesoRoute } = usePesoScope()
  const { canManageJobFair } = useJobFairAccess()
  const route = useRoute()
  const router = useRouter()
  const store = useJobFairParticipantStore()
  const { jobFair, participant, vacancies, isVacanciesLoading, vacanciesErrorMessage, isDeleting, vacancyToDelete } =
    storeToRefs(store)
  const {
    loadParticipantVacancies,
    requestVacancyDelete,
    cancelVacancyDelete,
    deleteVacancy,
  } = store

  const jobFairId = computed(() => String(route.params.jobFairId ?? ''))
  const participantId = computed(() => String(route.params.participantId ?? ''))

  const participantAddress = computed(() => (participant.value ? formatParticipantAddress(participant.value) : '—'))
  const participantStatusClass = computed(() => getParticipantStatusBadgeClass(participant.value?.status))
  const totalOpenings = computed(() => vacancies.value.reduce((sum, v) => sum + (v.vacancy_count ?? 0), 0))

  const sorting = ref<SortingState>([{ id: 'position_title', desc: false }])
  const columnFilters = ref<ColumnFiltersState>([])

  /** Full details on the vacancy's own page (DESIGN.md 5.1) */
  const viewVacancy = (row: JobFairVacancyDetails) =>
    router.push({
      name: pesoRoute('provincial-peso-job-fair-vacancy'),
      params: { jobFairId: jobFairId.value, participantId: participantId.value, vacancyId: row.id },
    })

  const openAddVacancy = () =>
    router.push({
      name: pesoRoute('provincial-peso-job-fair-vacancy-new'),
      params: { jobFairId: jobFairId.value, participantId: participantId.value },
    })

  // Shared by the desktop action buttons and the mobile swipe actions (DESIGN.md 13.2)
  const getRowActionHandlers = (row: JobFairVacancyDetails): RowActionHandlers => ({
    onView: () => viewVacancy(row),
    viewLabel: 'View vacancy',
    ...(canManageJobFair.value
      ? {
          onEdit: () =>
            router.push({
              name: pesoRoute('provincial-peso-job-fair-vacancy-edit'),
              params: { jobFairId: jobFairId.value, participantId: participantId.value, vacancyId: row.id },
            }),
          onDelete: () => requestVacancyDelete(row),
        }
      : {}),
  })
  const getRowSwipeActions = (row: JobFairVacancyDetails) => toSwipeActions(getRowActionHandlers(row))

  /** Mobile card: main name, then one line of key details */
  const getRowCard = (row: JobFairVacancyDetails): SwipeCard => ({
    title: row.position_title,
    subtitle: [`${row.vacancy_count ?? 0} slot${row.vacancy_count === 1 ? '' : 's'}`, `${row.hots_count} hired`, row.salary, row.status].filter(Boolean).join(' · '),
  })

  const centeredHeader = (label: string) => () => h('div', { class: 'text-center' }, label)

  const columns: ColumnDef<JobFairVacancyDetails>[] = [
    {
      accessorKey: 'position_title',
      header: leftAligned('Position'),
      cell: ({ row }) => h('div', { class: 'text-left min-w-[200px] font-medium' }, row.original.position_title),
    },
    {
      accessorKey: 'salary',
      header: centeredHeader('Salary'),
      enableSorting: false,
      cell: ({ row }) => h('div', { class: 'whitespace-nowrap text-center text-sm' }, row.original.salary || '—'),
    },
    {
      accessorKey: 'valid_until',
      header: centeredHeader('Valid Until'),
      cell: ({ row }) =>
        h('div', { class: 'whitespace-nowrap text-center text-sm' }, formatOptionalDate(row.original.valid_until)),
    },
    {
      // Hired on the spot out of the openings offered at this fair
      accessorKey: 'hots_count',
      header: centeredHeader('HOTS'),
      cell: ({ row }) =>
        h(
          'div',
          { class: 'whitespace-nowrap text-center text-sm tabular-nums' },
          row.original.vacancy_count ? `${row.original.hots_count} / ${row.original.vacancy_count}` : String(row.original.hots_count)
        ),
    },
    {
      accessorKey: 'status',
      header: centeredHeader('Status'),
      cell: ({ row }) =>
        h('div', { class: 'text-center' }, [
          row.original.status
            ? h(
                Badge,
                { variant: 'outline', class: ['capitalize', getVacancyStatusBadgeClass(row.original.status)].join(' ') },
                () => row.original.status
              )
            : h('span', { class: 'text-sm text-muted-foreground' }, '—'),
        ]),
    },
    {
      id: 'actions',
      header: centeredHeader('Actions'),
      enableSorting: false,
      cell: ({ row }) => renderRowActions({ ...getRowActionHandlers(row.original), align: 'center' }),
    },
    // Hidden: only backs the toolbar's Nature of Work filter
    {
      accessorKey: 'nature_of_work',
      filterFn: 'equalsString',
    },
  ]

  const table = useVueTable({
    get data() {
      return vacancies.value
    },
    columns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    onSortingChange: (updaterOrValue) => valueUpdater(updaterOrValue, sorting),
    onColumnFiltersChange: (updaterOrValue) => valueUpdater(updaterOrValue, columnFilters),
    initialState: { columnVisibility: { nature_of_work: false } },
    state: {
      get sorting() {
        return sorting.value
      },
      get columnFilters() {
        return columnFilters.value
      },
    },
  })

  const refreshVacancies = () => {
    if (jobFairId.value && participantId.value) void loadParticipantVacancies(jobFairId.value, participantId.value)
  }

  const isDeleteDialogOpen = computed({
    get: () => vacancyToDelete.value !== null,
    set: (open: boolean) => {
      if (!open) cancelVacancyDelete()
    },
  })

  watch([jobFairId, participantId], refreshVacancies, { immediate: true })

  return {
    canManageJobFair,
    getRowSwipeActions,
    getRowCard,
    table,
    columns,
    jobFair,
    jobFairId,
    participant,
    participantAddress,
    participantStatusClass,
    vacancies,
    totalOpenings,
    isLoading: isVacanciesLoading,
    errorMessage: vacanciesErrorMessage,
    natureOfWorkOptions: NATURE_OF_WORK_OPTIONS,
    isDeleting,
    vacancyToDelete,
    isDeleteDialogOpen,
    refreshVacancies,
    openAddVacancy,
    confirmDelete: deleteVacancy,
  }
}
