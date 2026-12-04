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
  getJobFairApplicantCount,
  getJobFairHotsCount,
  getJobFairParticipantCount,
  getJobFairStatusBadgeClass,
  getJobFairVacancyTotal,
} from '@/helpers/peso/provincialPeso/jobFairHelper'
import { renderRowActions, toSwipeActions, type RowActionHandlers } from '@/helpers/peso/provincialPeso/jobFairTableHelper'
import type { SwipeCard } from '@/types/common/swipeCard'
import type { JobFairWithCounts } from '@/types/peso/provincialPeso/jobFair'

export function useJobFairs() {
  const router = useRouter()
  const store = useJobFairStore()
  const { jobFairs, isLoading, errorMessage, isDeleting, jobFairToDelete } = storeToRefs(store)
  const { fetchJobFairs, openAddDialog, openEditDialog, requestDelete, cancelDelete, deleteJobFair } = store

  const viewJobFair = (row: JobFairWithCounts) =>
    router.push({ name: 'provincial-peso-job-fair-participants', params: { jobFairId: row.id } })

  const columnFilters = ref<ColumnFiltersState>([])

  // Shared by the desktop action buttons and the mobile swipe actions (DESIGN.md 13.2)
  const getRowActionHandlers = (row: JobFairWithCounts): RowActionHandlers => ({
    onView: () => viewJobFair(row),
    viewLabel: 'View details',
    onEdit: () => openEditDialog(row),
    onDelete: () => requestDelete(row),
  })
  const getRowSwipeActions = (row: JobFairWithCounts) => toSwipeActions(getRowActionHandlers(row))

  /** Mobile card: main name, then one line of key details */
  const getRowCard = (row: JobFairWithCounts): SwipeCard => ({
    title: row.title,
    subtitle: [formatJobFairScheduleInWords(row.start_date, row.end_date), row.location, row.status].filter(Boolean).join(' · '),
  })

  const columns: ColumnDef<JobFairWithCounts>[] = [
    {
      accessorKey: 'title',
      header: 'Job Fair',
      cell: ({ row }) =>
        h('div', { class: 'min-w-[200px] space-y-0.5' }, [
          h('div', { class: 'font-medium' }, row.original.title),
          row.original.description
            ? h('div', { class: 'line-clamp-1 text-xs text-muted-foreground' }, row.original.description)
            : null,
        ]),
    },
    {
      accessorKey: 'start_date',
      header: 'Schedule',
      cell: ({ row }) =>
        h('div', { class: 'whitespace-nowrap text-sm' }, formatJobFairScheduleInWords(row.original.start_date, row.original.end_date)),
    },
    {
      accessorKey: 'status',
      header: 'Status',
      filterFn: 'equalsString',
      cell: ({ row }) =>
        h(
          Badge,
          { variant: 'outline', class: ['capitalize', getJobFairStatusBadgeClass(row.original.status)].join(' ') },
          () => row.original.status
        ),
    },
    {
      id: 'employers',
      accessorFn: getJobFairParticipantCount,
      header: 'Employers',
      cell: ({ getValue }) => h('div', { class: 'text-center text-sm font-medium tabular-nums' }, String(getValue())),
    },
    {
      id: 'vacancies',
      accessorFn: getJobFairVacancyTotal,
      header: 'Vacancies',
      cell: ({ getValue }) => h('div', { class: 'text-center text-sm font-medium tabular-nums' }, String(getValue())),
    },
    {
      id: 'applicants',
      accessorFn: getJobFairApplicantCount,
      header: 'Applicants',
      cell: ({ getValue }) => h('div', { class: 'text-center text-sm font-medium tabular-nums' }, String(getValue())),
    },
    {
      id: 'hots',
      accessorFn: getJobFairHotsCount,
      header: 'HOTS',
      cell: ({ getValue }) => h('div', { class: 'text-center text-sm font-medium tabular-nums' }, String(getValue())),
    },
    {
      id: 'actions',
      header: () => h('div', { class: 'text-right' }, 'Actions'),
      cell: ({ row }) =>
        renderRowActions(getRowActionHandlers(row.original)),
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
