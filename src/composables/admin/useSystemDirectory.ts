import { computed, ref, onMounted, h, watch, type Component } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useDebounceFn } from '@vueuse/core'
import type {
  Column,
  ColumnDef,
  ColumnFiltersState,
  ExpandedState,
  PaginationState,
  SortingState,
  VisibilityState,
} from '@tanstack/vue-table'
import {
  getCoreRowModel,
  getExpandedRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useVueTable,
} from '@tanstack/vue-table'
import { ArrowUpDown, FileCheck, FileX } from '@lucide/vue'
import { leftAligned } from '@/helpers/common/tableAlignHelper'

import { valueUpdater } from '@/components/ui/table/utils'
import { useSystemDirectoryStore } from '@/stores/admin/systemDirectoryStore'
import type { DirectoryLocation, DirectoryPageQuery, DirectoryProfileRow } from '@/types/admin/systemDirectory'
import {
  formatDate,
  getRoleBadgeVariant,
  getRoleBadgeClass,
  getStatusBadgeVariant,
  getStatusBadgeClass,
  formatRoleLabel,
} from '@/helpers/admin/systemDirectoryHelper'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'

export function useSystemDirectory(actionTemplateRef?: Component) {
  const router = useRouter()
  const store = useSystemDirectoryStore()
  const {
    records,
    totalCount,
    locations,
    isLoading,
    isSubmitting,
    errorMessage,
    selectedRecord,
    isDetailsOpen,
    isEditStatusOpen,
    isEditDocStatusOpen,
    selectedDocument,
  } = storeToRefs(store)
  const {
    fetchRecords,
    fetchLocations,
    refreshRecords,
    openRecordDetails,
    closeRecordDetails,
    openEditStatusModal,
    closeEditStatusModal,
    updateAccountStatus,
    openEditDocumentStatusModal,
    closeEditDocumentStatusModal,
    updateDocumentStatus,
    copyId,
  } = store

  const sorting = ref<SortingState>([])
  const columnFilters = ref<ColumnFiltersState>([])
  const columnVisibility = ref<VisibilityState>({
    region: false,
    geographic: true,
    barangay: true,
  })
  const rowSelection = ref({})
  const expanded = ref<ExpandedState>({})
  const pagination = ref<PaginationState>({ pageIndex: 0, pageSize: 10 })

  const columns: ColumnDef<DirectoryProfileRow>[] = [
    {
      id: 'select',
      header: ({ table }) =>
        h(Checkbox, {
          modelValue:
            table.getIsAllPageRowsSelected() ||
            (table.getIsSomePageRowsSelected() && 'indeterminate'),
          'onUpdate:modelValue': (value) => table.toggleAllPageRowsSelected(!!value),
          ariaLabel: 'Select all',
        }),
      cell: ({ row }) =>
        h(Checkbox, {
          modelValue: row.getIsSelected(),
          'onUpdate:modelValue': (value) => row.toggleSelected(!!value),
          ariaLabel: 'Select row',
        }),
      enableSorting: false,
      enableHiding: false,
    },
    {
      accessorKey: 'firstname',
      header: leftAligned(({ column }: { column: Column<DirectoryProfileRow, unknown> }) => {
        return h(
          Button,
          {
            variant: 'ghost',
            onClick: () => column.toggleSorting(column.getIsSorted() === 'asc'),
          },
          () => ['Name / Entity', h(ArrowUpDown, { class: 'ml-2 h-4 w-4' })]
        )
      }),
      cell: ({ row }) => {
        const p = row.original
        const fullName = `${p.firstname || ''} ${p.middlename ? p.middlename + ' ' : ''}${p.lastname || ''}`.trim()
        const companyName = p.companyDetails?.company_name

        if (p.category === 'company' && companyName) {
          return h('div', { class: 'space-y-0.5 text-left' }, [
            h('div', { class: 'font-semibold text-foreground flex items-center gap-1.5' }, [
              companyName,
            ]),
            h('div', { class: 'text-xs text-muted-foreground' }, `Contact Person: ${fullName || 'N/A'}`),
          ])
        }

        return h('div', { class: 'flex items-center gap-1.5 text-left font-medium' }, [
          fullName || 'N/A',
        ])
      },
    },
    // {
    //   accessorKey: 'email',
    //   header: ({ column }) => {
    //     return h(
    //       Button,
    //       {
    //         variant: 'ghost',
    //         onClick: () => column.toggleSorting(column.getIsSorted() === 'asc'),
    //       },
    //       () => ['Email', h(ArrowUpDown, { class: 'ml-2 h-4 w-4' })]
    //     )
    //   },
    //   cell: ({ row }) => {
    //     const email = row.original.email
    //     return h('div', { class: 'lowercase text-muted-foreground font-mono text-xs' }, email || 'N/A')
    //   },
    // },
    {
      accessorKey: 'role',
      header: 'Role',
      cell: ({ row }) => {
        const role = row.getValue('role') as string | null
        return h(
          Badge,
          {
            variant: getRoleBadgeVariant(role),
            class: ['capitalize', getRoleBadgeClass(role)].filter(Boolean).join(' '),
          },
          () => formatRoleLabel(role)
        )
      },
    },
    {
      accessorKey: 'hasDocuments',
      header: 'Submitted Files',
      cell: ({ row }) => {
        const count = row.original.documentCount
        if (count > 0) {
          return h(
            Badge,
            {
              variant: 'outline',
              class:
                'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-400 font-medium inline-flex items-center gap-1',
            },
            () => [h(FileCheck, { class: 'h-3 w-3' }), `${count} File(s)`]
          )
        }
        return h(
          Badge,
          {
            variant: 'secondary',
            class: 'text-muted-foreground font-normal inline-flex items-center gap-1',
          },
          () => [h(FileX, { class: 'h-3 w-3' }), 'No Files']
        )
      },
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => {
        const status = row.getValue('status') as string | null
        return h(
          Badge,
          {
            variant: getStatusBadgeVariant(status),
            class: ['capitalize', getStatusBadgeClass(status)].filter(Boolean).join(' '),
          },
          () => status || 'Unknown'
        )
      },
    },
    // {
    //   accessorKey: 'contact_number',
    //   header: 'Contact',
    //   cell: ({ row }) => h('div', { class: 'text-sm' }, row.getValue('contact_number') || 'N/A'),
    // },
    {
      accessorKey: 'region',
      header: 'Region',
      filterFn: 'equalsString',
      cell: ({ row }) => h('div', { class: 'text-sm truncate max-w-[150px]' }, row.getValue('region') || 'N/A'),
    },
    {
      accessorKey: 'province',
      header: 'Province',
      filterFn: 'equalsString',
      cell: ({ row }) => {
        const p = row.original
        const loc = p.province || p.companyDetails?.company_address || p.geographic || 'N/A'
        return h('div', { class: 'text-sm truncate max-w-[150px]' }, loc)
      },
    },
    {
      accessorKey: 'geographic',
      header: 'City / Municipality',
      filterFn: 'equalsString',
      cell: ({ row }) => h('div', { class: 'text-sm truncate max-w-[150px]' }, row.getValue('geographic') || 'N/A'),
    },
    {
      accessorKey: 'barangay',
      header: 'Barangay',
      filterFn: 'equalsString',
      cell: ({ row }) => h('div', { class: 'text-sm truncate max-w-[150px]' }, row.getValue('barangay') || 'N/A'),
    },
    {
      accessorKey: 'created_at',
      header: 'Registered Date',
      cell: ({ row }) =>
        h('div', { class: 'text-xs text-muted-foreground' }, formatDate(row.getValue('created_at'))),
    },
    {
      id: 'actions',
      enableHiding: false,
      cell: ({ row }) => {
        const record = row.original
        if (!actionTemplateRef) return null
        return h(actionTemplateRef, {
          record,
          onExpand: row.toggleExpanded,
        })
      },
    },
  ]

  const table = useVueTable({
    get data() {
      return records.value
    },
    // Filters, sort and paging run in the database (core.admin_directory_page)
    manualPagination: true,
    manualSorting: true,
    manualFiltering: true,
    get rowCount() {
      return totalCount.value
    },
    onPaginationChange: (updaterOrValue) => valueUpdater(updaterOrValue, pagination),
    columns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getExpandedRowModel: getExpandedRowModel(),
    onSortingChange: (updaterOrValue) => valueUpdater(updaterOrValue, sorting),
    onColumnFiltersChange: (updaterOrValue) => valueUpdater(updaterOrValue, columnFilters),
    onColumnVisibilityChange: (updaterOrValue) => valueUpdater(updaterOrValue, columnVisibility),
    onRowSelectionChange: (updaterOrValue) => valueUpdater(updaterOrValue, rowSelection),
    onExpandedChange: (updaterOrValue) => valueUpdater(updaterOrValue, expanded),
    state: {
      get sorting() {
        return sorting.value
      },
      get columnFilters() {
        return columnFilters.value
      },
      get columnVisibility() {
        return columnVisibility.value
      },
      get rowSelection() {
        return rowSelection.value
      },
      get expanded() {
        return expanded.value
      },
      get pagination() {
        return pagination.value
      },
    },
  })

  // ─── Server-side query ───
  const filterValue = (columnId: string): unknown => columnFilters.value.find((filter) => filter.id === columnId)?.value

  const currentQuery = (): DirectoryPageQuery => {
    const text = (columnId: string) => {
      const value = filterValue(columnId)
      return typeof value === 'string' ? value.trim() : ''
    }
    const hasDocuments = filterValue('hasDocuments')
    const sort = sorting.value[0]
    return {
      search: text('firstname'),
      region: text('region'),
      province: text('province'),
      geographic: text('geographic'),
      barangay: text('barangay'),
      status: text('status'),
      hasDocuments: typeof hasDocuments === 'boolean' ? hasDocuments : null,
      sort: sort?.id === 'firstname' ? 'firstname' : 'created_at',
      desc: sort ? sort.desc : true,
      pageIndex: pagination.value.pageIndex,
      pageSize: pagination.value.pageSize,
    }
  }

  const loadPage = () => fetchRecords(currentQuery())
  // Typing in the name filter waits for a pause before asking the database
  const loadPageDebounced = useDebounceFn(loadPage, 300)

  // A new filter or sort starts again from the first page
  watch([columnFilters, sorting], ([filters], [previousFilters]) => {
    const searchChanged =
      filters.find((filter) => filter.id === 'firstname')?.value !==
      previousFilters?.find((filter) => filter.id === 'firstname')?.value
    rowSelection.value = {}
    if (pagination.value.pageIndex !== 0) {
      pagination.value = { ...pagination.value, pageIndex: 0 }
      return // the pagination watcher loads it
    }
    if (searchChanged) void loadPageDebounced()
    else void loadPage()
  }, { deep: true })

  watch(pagination, () => {
    rowSelection.value = {}
    void loadPage()
  }, { deep: true })

  onMounted(() => {
    void loadPage()
    void fetchLocations()
  })

  // ─── Location filters (region → province → city → barangay) ───
  const getColumnFilterValue = (columnId: string) => {
    const value = table.getColumn(columnId)?.getFilterValue()
    return typeof value === 'string' ? value : 'all'
  }

  const setColumnFilter = (columnId: string, value: unknown) => {
    const normalizedValue = value === 'all' || value == null ? undefined : typeof value === 'string' ? value : String(value)
    table.getColumn(columnId)?.setFilterValue(normalizedValue)
  }

  const setHierarchyFilter = (columnId: string, value: unknown, childColumnIds: string[]) => {
    setColumnFilter(columnId, value)
    childColumnIds.forEach((childColumnId) => setColumnFilter(childColumnId, 'all'))
  }

  // Options come from every place directory accounts are in (not just the page on screen)
  const createLocationOptions = (
    valueGetter: (location: DirectoryLocation) => string | null | undefined,
    parentFilters: Array<{ columnId: string; getter: (location: DirectoryLocation) => string | null | undefined }> = []
  ) =>
    computed(() => {
      const matching = locations.value.filter((location) =>
        parentFilters.every(({ columnId, getter }) => {
          const selectedValue = getColumnFilterValue(columnId)
          return selectedValue === 'all' || getter(location) === selectedValue
        })
      )
      return Array.from(
        new Set(
          matching
            .map((location) => valueGetter(location)?.trim())
            .filter((value): value is string => Boolean(value))
        )
      ).sort((first, second) => first.localeCompare(second))
    })

  const regionOptions = createLocationOptions((location) => location.region)
  const provinceOptions = createLocationOptions(
    (location) => location.province,
    [{ columnId: 'region', getter: (location) => location.region }]
  )
  const cityOptions = createLocationOptions(
    (location) => location.geographic,
    [
      { columnId: 'region', getter: (location) => location.region },
      { columnId: 'province', getter: (location) => location.province },
    ]
  )
  const barangayOptions = createLocationOptions(
    (location) => location.barangay,
    [
      { columnId: 'region', getter: (location) => location.region },
      { columnId: 'province', getter: (location) => location.province },
      { columnId: 'geographic', getter: (location) => location.geographic },
    ]
  )

  const handleOpenRecordDetails = (record: DirectoryProfileRow) => {
    openRecordDetails(record)
    router.push({ name: 'directory-details', params: { id: record.id } })
  }

  return {
    table,
    columns,
    records,
    totalCount,
    setColumnFilter,
    setHierarchyFilter,
    regionOptions,
    provinceOptions,
    cityOptions,
    barangayOptions,
    isLoading,
    isSubmitting,
    errorMessage,
    selectedRecord,
    isDetailsOpen,
    isEditStatusOpen,
    isEditDocStatusOpen,
    selectedDocument,
    fetchRecords,
    refreshRecords,
    openRecordDetails: handleOpenRecordDetails,
    closeRecordDetails,
    openEditStatusModal,
    closeEditStatusModal,
    updateAccountStatus,
    openEditDocumentStatusModal,
    closeEditDocumentStatusModal,
    updateDocumentStatus,
    copyId,
    viewSubmittedFile: store.viewSubmittedFile,
    downloadSubmittedFile: store.downloadSubmittedFile,
  }
}
