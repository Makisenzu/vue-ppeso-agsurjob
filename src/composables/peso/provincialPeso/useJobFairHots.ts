import { computed, h, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute, useRouter } from 'vue-router'
import type { ColumnDef, ColumnFiltersState, PaginationState, RowSelectionState, SortingState } from '@tanstack/vue-table'
import { getCoreRowModel, useVueTable } from '@tanstack/vue-table'

import { valueUpdater } from '@/components/ui/table/utils'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { useHotsStore } from '@/stores/peso/provincialPeso/hotsStore'
import { formatHireName, formatOptionalDate } from '@/helpers/peso/provincialPeso/jobFairHelper'
import { renderRowActions, toSwipeActions, type RowActionHandlers } from '@/helpers/peso/provincialPeso/jobFairTableHelper'
import type { SwipeCard } from '@/types/common/swipeCard'
import type { HotsWithDetails } from '@/types/peso/provincialPeso/jobFair'
import { usePesoScope } from '@/composables/peso/usePesoScope'
import { useJobFairAccess } from '@/composables/peso/provincialPeso/useJobFairAccess'
import { useServerTablePaging } from '@/composables/common/useServerTablePaging'
import { leftAligned } from '@/helpers/common/tableAlignHelper'

export function useJobFairHots() {
  const { pesoRoute } = usePesoScope()
  const { canManageJobFair, jobFairOwner } = useJobFairAccess()
  const route = useRoute()
  const router = useRouter()
  const store = useHotsStore()
  const { hires, hiresTotal, hiresCount, hireEmployers, vacancyOptions, isLoading, errorMessage, isDeleting, hiresToDelete } = storeToRefs(store)
  const { loadHots, loadVacancyOptions, requestDelete, cancelDelete, deleteHires } = store

  const jobFairId = computed(() => String(route.params.jobFairId ?? ''))

  const hasVacancies = computed(() => vacancyOptions.value.length > 0)

  const sorting = ref<SortingState>([{ id: 'hired_date', desc: true }])
  const columnFilters = ref<ColumnFiltersState>([])
  const pagination = ref<PaginationState>({ pageIndex: 0, pageSize: 10 })
  const rowSelection = ref<RowSelectionState>({})

  const openRecordHire = () => router.push({ name: pesoRoute('provincial-peso-job-fair-hire-new'), params: { jobFairId: jobFairId.value } })

  // Shared by the desktop action buttons and the mobile swipe actions (DESIGN.md 13.2)
  const getRowActionHandlers = (row: HotsWithDetails): RowActionHandlers => ({
    onEdit: () => router.push({ name: pesoRoute('provincial-peso-job-fair-hire-edit'), params: { jobFairId: jobFairId.value, hireId: row.id } }),
    onDelete: () => requestDelete([row]),
  })
  const getRowSwipeActions = (row: HotsWithDetails) => (canManageJobFair.value ? toSwipeActions(getRowActionHandlers(row)) : [])

  /** Mobile card: main name, then one line of key details */
  const getRowCard = (row: HotsWithDetails): SwipeCard => ({
    title: formatHireName(row),
    subtitle: [row.job_vacancies?.position_title, row.job_fair_participants?.business_name, formatOptionalDate(row.hired_date)].filter(Boolean).join(' · '),
  })

  const columns: ColumnDef<HotsWithDetails>[] = [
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
          'aria-label': `Select ${formatHireName(row.original)}`,
        }),
    },
    {
      id: 'applicant',
      accessorFn: (row) => formatHireName(row),
      header: leftAligned('Applicant'),
      cell: ({ row }) =>
        h('div', { class: 'text-left min-w-[200px] space-y-0.5' }, [
          h('div', { class: 'flex flex-wrap items-center gap-2' }, [
            h('span', { class: 'font-medium' }, formatHireName(row.original)),
            row.original.applicant_id
              ? h(Badge, { variant: 'secondary', class: 'text-xs' }, () => 'Registry')
              : h(Badge, { variant: 'outline', class: 'text-xs' }, () => 'Walk-in'),
          ]),
          h(
            'div',
            { class: 'text-xs text-muted-foreground' },
            [row.original.applicant_contact_phone, row.original.applicant_email].filter(Boolean).join(' · ')
          ),
        ]),
    },
    {
      id: 'employer',
      accessorFn: (row) => row.job_fair_participants?.business_name ?? '',
      header: 'Employer',
      filterFn: 'equalsString',
      cell: ({ getValue }) => h('div', { class: 'min-w-[160px] text-sm' }, String(getValue() || '—')),
    },
    {
      id: 'position',
      accessorFn: (row) => row.job_vacancies?.position_title ?? '',
      header: 'Position',
      cell: ({ getValue }) => h('div', { class: 'min-w-[140px] text-sm' }, String(getValue() || '—')),
    },
    {
      accessorKey: 'hired_date',
      header: 'Hired',
      cell: ({ row }) => h('div', { class: 'text-sm tabular-nums' }, formatOptionalDate(row.original.hired_date)),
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
        renderRowActions(getRowActionHandlers(row.original)),
    },
  ]

  const table = useVueTable({
    get data() {
      return hires.value
    },
    columns,
    // Keeps the selection on the right rows across refreshes and sorting
    getRowId: (row) => row.id,
    // Filters, order and paging run in the database (esmdd.job_fair_hires_page)
    manualPagination: true,
    manualSorting: true,
    manualFiltering: true,
    get rowCount() {
      return hiresTotal.value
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
    await loadHots(jobFairId.value, {
      search: filterText('applicant'),
      employer: filterText('employer'),
      pageIndex: pagination.value.pageIndex,
      pageSize: pagination.value.pageSize,
    })
  }
  const { filterText } = useServerTablePaging({ rows: hires, columnFilters, sorting, pagination }, 'applicant', loadPage)

  // ─── Bulk actions ───

  /** Selected rows that still exist (a refresh or delete can remove rows). */
  const selectedHires = computed(() => {
    const ids = new Set(Object.keys(rowSelection.value).filter((id) => rowSelection.value[id]))
    return hires.value.filter((row) => ids.has(row.id))
  })

  const clearSelection = () => {
    rowSelection.value = {}
  }

  const requestBulkDelete = () => {
    if (selectedHires.value.length) requestDelete(selectedHires.value)
  }

  const isDeleteDialogOpen = computed({
    get: () => hiresToDelete.value.length > 0,
    set: (open: boolean) => {
      if (!open) cancelDelete()
    },
  })

  const confirmDelete = async () => {
    const deletedIds = await deleteHires()
    if (deletedIds.length === 0) return
    const next = { ...rowSelection.value }
    for (const id of deletedIds) delete next[id]
    rowSelection.value = next
  }

  // A different job fair's rows can't stay selected
  // either, and selection is per page: the bulk bar acts only on rows on screen
  watch([jobFairId, columnFilters, pagination], clearSelection)
  const refreshHots = async () => {
    if (jobFairId.value) await Promise.all([loadPage(), loadVacancyOptions(jobFairId.value)])
  }
  watch(jobFairId, () => void refreshHots(), { immediate: true })

  /** Who the delete confirmation names */
  const deleteTargetName = computed(() => (hiresToDelete.value[0] ? formatHireName(hiresToDelete.value[0]) : ''))

  return {
    canManageJobFair,
    jobFairOwner,
    deleteTargetName,
    getRowSwipeActions,
    getRowCard,
    table,
    columns,
    hires,
    hiresCount,
    isLoading,
    errorMessage,
    isDeleting,
    hiresToDelete,
    isDeleteDialogOpen,
    selectedHires,
    clearSelection,
    requestBulkDelete,
    employerOptions: hireEmployers,
    hasVacancies,
    refreshHots,
    openRecordHire,
    confirmDelete,
  }
}
