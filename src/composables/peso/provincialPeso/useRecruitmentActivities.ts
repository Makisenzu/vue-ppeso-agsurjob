import { computed, h, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'
import type { ColumnDef, ColumnFiltersState, PaginationState, SortingState } from '@tanstack/vue-table'
import { getCoreRowModel, useVueTable } from '@tanstack/vue-table'
import { ArrowUpDown } from '@lucide/vue'

import { valueUpdater } from '@/components/ui/table/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useRecruitmentActivityStore } from '@/stores/peso/provincialPeso/recruitmentActivityStore'
import { formatJobFairSchedule } from '@/helpers/peso/provincialPeso/jobFairHelper'
import {
  getBeforeChecklistProgress,
  getJobOrderCount,
  getRecruitmentActivityStatusBadgeClass,
  getTerminalReportDueLabel,
} from '@/helpers/peso/provincialPeso/recruitmentActivityHelper'
import { renderRowActions, toSwipeActions, type RowActionHandlers } from '@/helpers/peso/provincialPeso/jobFairTableHelper'
import type { SwipeCard } from '@/types/common/swipeCard'
import {
  RECRUITMENT_ACTIVITY_STATUSES,
  RECRUITMENT_ACTIVITY_TYPES,
  type RecruitmentActivityListItem,
} from '@/types/peso/provincialPeso/recruitmentActivity'
import { usePesoScope } from '@/composables/peso/usePesoScope'
import { useServerTablePaging } from '@/composables/common/useServerTablePaging'
import { leftAligned } from '@/helpers/common/tableAlignHelper'

export function useRecruitmentActivities() {
  const { pesoRoute } = usePesoScope()
  const router = useRouter()
  const store = useRecruitmentActivityStore()
  const { activities, activitiesTotal, activitiesCount, isLoading, errorMessage, isDeleting, activityToDelete } = storeToRefs(store)
  const { fetchActivities, openAddDialog, openEditDialog, requestDelete, cancelDelete, deleteActivity } = store

  const viewActivity = (row: RecruitmentActivityListItem) =>
    router.push({ name: pesoRoute('provincial-peso-recruitment-activity-details'), params: { activityId: row.id } })

  const sorting = ref<SortingState>([{ id: 'start_date', desc: true }])
  const columnFilters = ref<ColumnFiltersState>([])
  const pagination = ref<PaginationState>({ pageIndex: 0, pageSize: 10 })

  const sortableHeader = (label: string) =>
    ({ column }: { column: { toggleSorting: (desc?: boolean) => void; getIsSorted: () => false | 'asc' | 'desc' } }) =>
      h(
        Button,
        { variant: 'ghost', class: '-mx-3', onClick: () => column.toggleSorting(column.getIsSorted() === 'asc') },
        () => [label, h(ArrowUpDown, { class: 'ml-2 size-4' })]
      )

  // Shared by the desktop action buttons and the mobile swipe actions (DESIGN.md 13.2)
  const getRowActionHandlers = (row: RecruitmentActivityListItem): RowActionHandlers => ({
    onView: () => viewActivity(row),
    viewLabel: 'View details',
    onEdit: () => openEditDialog(row),
    onDelete: () => requestDelete(row),
  })
  const getRowSwipeActions = (row: RecruitmentActivityListItem) => toSwipeActions(getRowActionHandlers(row))

  /** Mobile card: main name, then one line of key details */
  const getRowCard = (row: RecruitmentActivityListItem): SwipeCard => ({
    title: row.agency_name,
    subtitle: [row.type, formatJobFairSchedule(row.start_date, row.end_date), row.status].filter(Boolean).join(' · '),
  })

  const columns: ColumnDef<RecruitmentActivityListItem>[] = [
    {
      accessorKey: 'agency_name',
      header: leftAligned(sortableHeader('Agency')),
      cell: ({ row }) =>
        h('div', { class: 'text-left min-w-[200px] max-2xl:min-w-36 space-y-0.5' }, [
          h(
            'button',
            {
              type: 'button',
              class: 'text-left font-medium hover:text-primary hover:underline',
              onClick: () => viewActivity(row.original),
            },
            row.original.agency_name
          ),
          row.original.cono_number
            ? h('div', { class: 'text-xs text-muted-foreground' }, `CONO ${row.original.cono_number}`)
            : null,
        ]),
    },
    {
      accessorKey: 'type',
      header: 'Type',
      filterFn: 'equalsString',
      cell: ({ row }) => h(Badge, { variant: 'outline' }, () => row.original.type),
    },
    {
      accessorKey: 'start_date',
      header: sortableHeader('Date of Conduct'),
      cell: ({ row }) =>
        h('div', { class: 'text-sm' }, formatJobFairSchedule(row.original.start_date, row.original.end_date)),
    },
    {
      accessorKey: 'venue',
      header: 'Venue',
      enableSorting: false,
      cell: ({ row }) =>
        h(
          'div',
          { class: 'max-w-[220px] truncate text-sm' },
          [row.original.venue, row.original.city_municipality].filter(Boolean).join(', ') || '—'
        ),
    },
    {
      id: 'checklist',
      accessorFn: (row) => getBeforeChecklistProgress(row).done,
      header: 'Requirements',
      cell: ({ row }) => {
        const { done, total } = getBeforeChecklistProgress(row.original)
        return h('div', { class: 'text-sm tabular-nums' }, `${done} / ${total}`)
      },
    },
    {
      id: 'jobOrders',
      accessorFn: getJobOrderCount,
      header: sortableHeader('Vacancies'),
      cell: ({ getValue }) => h('div', { class: 'text-center text-sm font-medium tabular-nums' }, String(getValue())),
    },
    {
      accessorKey: 'status',
      header: 'Status',
      filterFn: 'equalsString',
      cell: ({ row }) => {
        const dueLabel = getTerminalReportDueLabel(row.original)
        return h('div', { class: 'space-y-1' }, [
          h(
            Badge,
            { variant: 'outline', class: getRecruitmentActivityStatusBadgeClass(row.original.status) },
            () => row.original.status
          ),
          dueLabel ? h('div', { class: 'whitespace-nowrap text-xs text-muted-foreground' }, dueLabel) : null,
        ])
      },
    },
    {
      id: 'actions',
      header: () => h('div', { class: 'text-center' }, 'Actions'),
      enableSorting: false,
      cell: ({ row }) =>
        renderRowActions(getRowActionHandlers(row.original)),
    },
  ]

  const table = useVueTable({
    get data() {
      return activities.value
    },
    columns,
    // Filters, order and paging run in the database (esmdd.recruitment_activities_page)
    manualPagination: true,
    manualSorting: true,
    manualFiltering: true,
    get rowCount() {
      return activitiesTotal.value
    },
    getCoreRowModel: getCoreRowModel(),
    onPaginationChange: (updaterOrValue) => valueUpdater(updaterOrValue, pagination),
    onSortingChange: (updaterOrValue) => valueUpdater(updaterOrValue, sorting),
    onColumnFiltersChange: (updaterOrValue) => valueUpdater(updaterOrValue, columnFilters),
    state: {
      get sorting() {
        return sorting.value
      },
      get pagination() {
        return pagination.value
      },
      get columnFilters() {
        return columnFilters.value
      },
    },
  })

  // ─── Server-side query ───
  const SORTABLE = ['agency_name', 'start_date', 'jobOrders'] as const
  const loadPage = () => {
    const sort = sorting.value[0]
    return fetchActivities({
      search: filterText('agency_name'),
      type: filterText('type'),
      status: filterText('status'),
      sort: SORTABLE.find((id) => id === sort?.id) ?? 'start_date',
      desc: sort?.desc ?? true,
      pageIndex: pagination.value.pageIndex,
      pageSize: pagination.value.pageSize,
    })
  }
  const { filterText } = useServerTablePaging({ rows: activities, columnFilters, sorting, pagination }, 'agency_name', loadPage)

  const isDeleteDialogOpen = computed({
    get: () => activityToDelete.value !== null,
    set: (open: boolean) => {
      if (!open) cancelDelete()
    },
  })

  onMounted(() => {
    void loadPage()
  })

  return {
    getRowSwipeActions,
    getRowCard,
    table,
    columns,
    activities,
    activitiesCount,
    isLoading,
    errorMessage,
    isDeleting,
    activityToDelete,
    isDeleteDialogOpen,
    typeOptions: RECRUITMENT_ACTIVITY_TYPES,
    statusOptions: RECRUITMENT_ACTIVITY_STATUSES,
    refreshActivities: loadPage,
    openAddDialog,
    confirmDelete: deleteActivity,
  }
}
