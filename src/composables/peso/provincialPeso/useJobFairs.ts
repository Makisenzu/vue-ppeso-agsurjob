import { computed, h, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'
import type { ColumnDef, ColumnFiltersState } from '@tanstack/vue-table'
import {
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  useVueTable,
} from '@tanstack/vue-table'

import { valueUpdater } from '@/components/ui/table/utils'
import { Badge } from '@/components/ui/badge'
import { useJobFairStore } from '@/stores/peso/provincialPeso/jobFairStore'
import {
  formatJobFairScheduleInWords,
  getJobFairHotsCount,
  getJobFairStatusBadgeClass,
} from '@/helpers/peso/provincialPeso/jobFairHelper'
import { renderRowActions, toSwipeActions, type RowActionHandlers } from '@/helpers/peso/provincialPeso/jobFairTableHelper'
import type { SwipeCard } from '@/types/common/swipeCard'
import type { JobFairWithCounts } from '@/types/peso/provincialPeso/jobFair'
import { usePesoScope } from '@/composables/peso/usePesoScope'
import { isSamePlace } from '@/helpers/peso/pesoScopeHelper'
import { leftAligned } from '@/helpers/common/tableAlignHelper'

export function useJobFairs() {
  const { pesoRoute, isMunicipal, municipality } = usePesoScope()
  const router = useRouter()
  const store = useJobFairStore()
  const { jobFairs: allJobFairs, isLoading, errorMessage, isDeleting, jobFairToDelete } = storeToRefs(store)

  // Every signed-in user reads every job fair, so a Municipal PESO's list keeps its own town's (migration 148)
  const jobFairs = computed(() =>
    isMunicipal.value ? allJobFairs.value.filter((fair) => isSamePlace(fair.municipality, municipality.value)) : allJobFairs.value
  )
  const { fetchJobFairs, openAddDialog, openEditDialog, requestDelete, cancelDelete, deleteJobFair } = store

  const viewJobFair = (row: JobFairWithCounts) =>
    router.push({ name: pesoRoute('provincial-peso-job-fair-participants'), params: { jobFairId: row.id } })

  const columnFilters = ref<ColumnFiltersState>([])

  // A town's job fair is edited / deleted only by its own Municipal PESO (migration 149); Provincial PESO views it
  const canManage = (row: JobFairWithCounts) => isMunicipal.value || !row.municipality

  // Shared by the desktop action buttons and the mobile swipe actions (DESIGN.md 13.2)
  const getRowActionHandlers = (row: JobFairWithCounts): RowActionHandlers => ({
    onView: () => viewJobFair(row),
    viewLabel: 'View details',
    ...(canManage(row) ? { onEdit: () => openEditDialog(row), onDelete: () => requestDelete(row) } : {}),
  })
  const getRowSwipeActions = (row: JobFairWithCounts) => toSwipeActions(getRowActionHandlers(row))

  /** Mobile card: main name, then one line of key details */
  const getRowCard = (row: JobFairWithCounts): SwipeCard => ({
    title: row.title,
    subtitle: [formatJobFairScheduleInWords(row.start_date, row.end_date), row.location, row.status].filter(Boolean).join(' · '),
  })

  const centeredHeader = (label: string) => () => h('div', { class: 'text-center' }, label)

  const columns: ColumnDef<JobFairWithCounts>[] = [
    {
      accessorKey: 'title',
      header: leftAligned('Job Fair'),
      cell: ({ row }) =>
        h('div', { class: 'text-left min-w-[200px] space-y-0.5' }, [
          h('div', { class: 'font-medium' }, row.original.title),
          row.original.description
            ? h('div', { class: 'line-clamp-1 text-xs text-muted-foreground' }, row.original.description)
            : null,
        ]),
    },
    // Provincial PESO sees every town's job fairs: name the town that runs each one
    ...(isMunicipal.value
      ? []
      : [
          {
            id: 'municipality',
            accessorFn: (row) => row.municipality ?? 'PPESO',
            header: centeredHeader('Facilitated By'),
            cell: ({ getValue }) => h('div', { class: 'whitespace-nowrap text-center text-sm' }, String(getValue())),
          } satisfies ColumnDef<JobFairWithCounts>,
        ]),
    {
      accessorKey: 'start_date',
      header: centeredHeader('Schedule'),
      cell: ({ row }) =>
        h('div', { class: 'whitespace-nowrap text-center text-sm' }, formatJobFairScheduleInWords(row.original.start_date, row.original.end_date)),
    },
    {
      id: 'hots',
      accessorFn: getJobFairHotsCount,
      header: centeredHeader('HOTS'),
      cell: ({ getValue }) => h('div', { class: 'text-center text-sm font-medium tabular-nums' }, String(getValue())),
    },
    {
      accessorKey: 'status',
      header: centeredHeader('Status'),
      filterFn: 'equalsString',
      cell: ({ row }) =>
        h('div', { class: 'text-center' }, [
          h(
            Badge,
            { variant: 'outline', class: ['capitalize', getJobFairStatusBadgeClass(row.original.status)].join(' ') },
            () => row.original.status
          ),
        ]),
    },
    {
      id: 'actions',
      header: centeredHeader('Actions'),
      cell: ({ row }) =>
        renderRowActions({ ...getRowActionHandlers(row.original), align: 'center' }),
    },
  ]

  const table = useVueTable({
    get data() {
      return jobFairs.value
    },
    columns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    onColumnFiltersChange: (updaterOrValue) => valueUpdater(updaterOrValue, columnFilters),
    state: {
      get columnFilters() {
        return columnFilters.value
      },
    },
  })

  const isDeleteDialogOpen = computed({
    get: () => jobFairToDelete.value !== null,
    set: (open: boolean) => {
      if (!open) cancelDelete()
    },
  })

  onMounted(() => {
    void fetchJobFairs()
  })

  return {
    getRowSwipeActions,
    getRowCard,
    table,
    columns,
    jobFairs,
    isLoading,
    errorMessage,
    isDeleting,
    jobFairToDelete,
    isDeleteDialogOpen,
    refreshJobFairs: fetchJobFairs,
    openAddDialog,
    confirmDelete: deleteJobFair,
  }
}
