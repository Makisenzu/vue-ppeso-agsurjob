import { computed, h, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute, useRouter } from 'vue-router'
import type { ColumnDef, ColumnFiltersState, PaginationState, RowSelectionState, SortingState } from '@tanstack/vue-table'
import { getCoreRowModel, useVueTable } from '@tanstack/vue-table'
import { Loader2, UserCheck, UserMinus } from '@lucide/vue'

import { valueUpdater } from '@/components/ui/table/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { useJobFairAttendeeStore } from '@/stores/peso/provincialPeso/jobFairAttendeeStore'
import {
  formatOptionalDate,
  formatRegistryName,
  getAttendeeStatusBadgeClass,
  getRegistryPhone,
} from '@/helpers/peso/provincialPeso/jobFairHelper'
import { renderRowActions, toSwipeActions, type RowActionHandlers } from '@/helpers/peso/provincialPeso/jobFairTableHelper'
import type { SwipeCard } from '@/types/common/swipeCard'
import { JOB_FAIR_APPLICANT_STATUSES, type JobFairAttendee } from '@/types/peso/provincialPeso/jobFair'
import { usePesoScope } from '@/composables/peso/usePesoScope'
import { useJobFairAccess } from '@/composables/peso/provincialPeso/useJobFairAccess'
import { useServerTablePaging } from '@/composables/common/useServerTablePaging'
import { leftAligned } from '@/helpers/common/tableAlignHelper'

export function useJobFairAttendees() {
  const { pesoRoute } = usePesoScope()
  const { canManageJobFair, jobFairOwner } = useJobFairAccess()
  const route = useRoute()
  const router = useRouter()
  const store = useJobFairAttendeeStore()
  const { attendees, attendeesTotal, attendeesCount, isLoading, errorMessage, isDeleting, attendeesToDelete, updatingStatusId } = storeToRefs(store)
  const { loadAttendees, requestDelete, cancelDelete, deleteAttendees, setAttendeeStatus } =
    store

  const jobFairId = computed(() => String(route.params.jobFairId ?? ''))

  const sorting = ref<SortingState>([{ id: 'applicant', desc: false }])
  const columnFilters = ref<ColumnFiltersState>([])
  const pagination = ref<PaginationState>({ pageIndex: 0, pageSize: 10 })
  const rowSelection = ref<RowSelectionState>({})

  /** Mark Attended / back to Registered straight from the table. */
  const renderStatusToggle = (row: JobFairAttendee) => {
    const isAttended = row.status === 'Attended'
    const isBusy = updatingStatusId.value === row.id
    const label = isAttended ? 'Mark as registered only' : 'Mark as attended'
    return h(
      Button,
      {
        variant: 'ghost',
        size: 'icon',
        class: 'size-8',
        title: label,
        'aria-label': label,
        disabled: isBusy,
        onClick: () => setAttendeeStatus(row, isAttended ? 'Registered' : 'Attended'),
      },
      () => h(isBusy ? Loader2 : isAttended ? UserMinus : UserCheck, { class: ['size-4', isBusy && 'animate-spin'] })
    )
  }

  const openAddAttendee = () => router.push({ name: pesoRoute('provincial-peso-job-fair-attendee-new'), params: { jobFairId: jobFairId.value } })

  // Shared by the desktop action buttons and the mobile swipe actions (DESIGN.md 13.2)
  const getRowActionHandlers = (row: JobFairAttendee): RowActionHandlers => ({
    onEdit: () => router.push({ name: pesoRoute('provincial-peso-job-fair-attendee-edit'), params: { jobFairId: jobFairId.value, attendeeId: row.id } }),
    onDelete: () => requestDelete([row]),
  })
  // Mobile also gets the attended toggle, after Delete so Delete stays on the outer edge
  const getRowSwipeActions = (row: JobFairAttendee) => {
    if (!canManageJobFair.value) return []
    const [remove, ...rest] = toSwipeActions(getRowActionHandlers(row))
    const isAttended = row.status === 'Attended'
    return [
      remove,
      {
        id: 'status',
        label: isAttended ? 'Unmark' : 'Attended',
        icon: isAttended ? UserMinus : UserCheck,
        dismiss: false,
        onSelect: () => setAttendeeStatus(row, isAttended ? 'Registered' : 'Attended'),
      },
      ...rest,
    ]
  }

  /** Mobile card: main name, then one line of key details */
  const getRowCard = (row: JobFairAttendee): SwipeCard => ({
    title: row.applicant ? formatRegistryName(row.applicant) : 'Unknown applicant',
    subtitle: [row.status, row.attended_at ? formatOptionalDate(row.attended_at) : null].filter(Boolean).join(' · '),
  })

  const columns: ColumnDef<JobFairAttendee>[] = [
    {
      id: 'select',
      enableSorting: false,
      header: ({ table }) =>
        h(Checkbox, {
          modelValue: table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && 'indeterminate'),
          'onUpdate:modelValue': (value: boolean | 'indeterminate') => table.toggleAllPageRowsSelected(value === true),
          'aria-label': 'Select all on this page',
        }),
      cell: ({ row }) =>
        h(Checkbox, {
          modelValue: row.getIsSelected(),
          'onUpdate:modelValue': (value: boolean | 'indeterminate') => row.toggleSelected(value === true),
          'aria-label': `Select ${row.original.applicant ? formatRegistryName(row.original.applicant) : 'applicant'}`,
        }),
    },
    {
      id: 'applicant',
      accessorFn: (row) => (row.applicant ? formatRegistryName(row.applicant) : ''),
      header: leftAligned('Applicant'),
      cell: ({ row }) =>
        h('div', { class: 'text-left min-w-[200px] space-y-0.5' }, [
          h('div', { class: 'font-medium' }, row.original.applicant ? formatRegistryName(row.original.applicant) : 'Unknown applicant'),
          row.original.applicant?.sex ? h('div', { class: 'text-xs text-muted-foreground' }, row.original.applicant.sex) : null,
        ]),
    },
    {
      id: 'contact',
      header: 'Contact',
      enableSorting: false,
      cell: ({ row }) => {
        const applicant = row.original.applicant
        return h('div', { class: 'min-w-[160px] space-y-0.5 text-sm' }, [
          h('div', (applicant && getRegistryPhone(applicant)) || '—'),
          applicant?.email ? h('div', { class: 'text-xs text-muted-foreground break-all' }, applicant.email) : null,
        ])
      },
    },
    {
      accessorKey: 'status',
      header: 'Status',
      filterFn: 'equalsString',
      cell: ({ row }) =>
        h(Badge, { variant: 'outline', class: getAttendeeStatusBadgeClass(row.original.status) }, () => row.original.status),
    },
    {
      accessorKey: 'attended_at',
      header: 'Attended',
      cell: ({ row }) => h('div', { class: 'whitespace-nowrap text-sm tabular-nums' }, formatOptionalDate(row.original.attended_at)),
    },
    {
      accessorKey: 'remarks',
      header: 'Remarks',
      enableSorting: false,
      cell: ({ row }) =>
        h('div', { class: 'mx-auto max-w-[220px] truncate text-sm text-muted-foreground' }, row.original.remarks || '—'),
    },
    {
      id: 'actions',
      header: () => h('div', { class: 'text-center' }, 'Actions'),
      enableSorting: false,
      cell: ({ row }) =>
        h('div', { class: 'flex items-center justify-center gap-1' }, [
          renderStatusToggle(row.original),
          renderRowActions(getRowActionHandlers(row.original)),
        ]),
    },
  ]

  const table = useVueTable({
    get data() {
      return attendees.value
    },
    columns,
    // Keeps the selection on the right rows across refreshes and sorting
    getRowId: (row) => row.id,
    // Filters, order and paging run in the database (esmdd.job_fair_attendees_page)
    manualPagination: true,
    manualSorting: true,
    manualFiltering: true,
    get rowCount() {
      return attendeesTotal.value
    },
    getCoreRowModel: getCoreRowModel(),
    onPaginationChange: (updaterOrValue) => valueUpdater(updaterOrValue, pagination),
    onSortingChange: (updaterOrValue) => valueUpdater(updaterOrValue, sorting),
    onColumnFiltersChange: (updaterOrValue) => valueUpdater(updaterOrValue, columnFilters),
    onRowSelectionChange: (updaterOrValue) => valueUpdater(updaterOrValue, rowSelection),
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
      get rowSelection() {
        return rowSelection.value
      },
      // View only: no selection or row actions
      get columnVisibility() {
        return { select: canManageJobFair.value, actions: canManageJobFair.value }
      },
    },
  })

  // ─── Server-side query ───
  const loadPage = async () => {
    if (!jobFairId.value) return
    await loadAttendees(jobFairId.value, {
      search: filterText('applicant'),
      status: filterText('status'),
      pageIndex: pagination.value.pageIndex,
      pageSize: pagination.value.pageSize,
    })
  }
  const { filterText } = useServerTablePaging({ rows: attendees, columnFilters, sorting, pagination }, 'applicant', loadPage)

  // ─── Bulk actions ───

  /** Selected rows that still exist (a refresh or delete can remove rows). */
  const selectedAttendees = computed(() => {
    const ids = new Set(Object.keys(rowSelection.value).filter((id) => rowSelection.value[id]))
    return attendees.value.filter((row) => ids.has(row.id))
  })

  const clearSelection = () => {
    rowSelection.value = {}
  }

  const requestBulkDelete = () => {
    if (selectedAttendees.value.length) requestDelete(selectedAttendees.value)
  }

  const isDeleteDialogOpen = computed({
    get: () => attendeesToDelete.value.length > 0,
    set: (open: boolean) => {
      if (!open) cancelDelete()
    },
  })

  const confirmDelete = async () => {
    const deletedIds = await deleteAttendees()
    if (deletedIds.length === 0) return
    const next = { ...rowSelection.value }
    for (const id of deletedIds) delete next[id]
    rowSelection.value = next
  }

  // A different job fair's rows can't stay selected
  // either, and selection is per page: the bulk bar acts only on rows on screen
  watch([jobFairId, columnFilters, pagination], clearSelection)
  watch(jobFairId, () => void loadPage(), { immediate: true })

  /** Who the remove confirmation names */
  const deleteTargetName = computed(() => {
    const applicant = attendeesToDelete.value[0]?.applicant
    return applicant ? formatRegistryName(applicant) : 'This applicant'
  })

  return {
    canManageJobFair,
    jobFairOwner,
    deleteTargetName,
    getRowSwipeActions,
    getRowCard,
    table,
    columns,
    attendees,
    attendeesCount,
    isLoading,
    errorMessage,
    isDeleting,
    attendeesToDelete,
    isDeleteDialogOpen,
    selectedAttendees,
    clearSelection,
    requestBulkDelete,
    statusOptions: JOB_FAIR_APPLICANT_STATUSES,
    refreshAttendees: loadPage,
    openAddAttendee,
    confirmDelete,
  }
}
