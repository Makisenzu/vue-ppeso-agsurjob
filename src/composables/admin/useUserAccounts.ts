import { computed, ref, onMounted, h, watch, type Component } from 'vue'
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
import { ArrowUpDown } from '@lucide/vue'

import { valueUpdater } from '@/components/ui/table/utils'
import { useUserAccountsStore } from '@/stores/admin/userAccountsStore'
import { useAuthStore } from '@/stores/common/auth'
import type { AccountPageQuery, ProfileRow } from '@/types/admin/userAccounts'
import {
  formatDate,
  getRoleBadgeVariant,
  getRoleBadgeClass,
  getStatusBadgeVariant,
  getStatusBadgeClass,
  formatRoleLabel,
} from '@/helpers/admin/userAccountsHelper'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import { leftAligned } from '@/helpers/common/tableAlignHelper'

export function useUserAccounts(actionTemplateRef?: Component) {
  const store = useUserAccountsStore()
  const {
    profiles,
    totalCount,
    isLoading,
    isSubmitting,
    errorMessage,
    selectedProfile,
    isDetailsOpen,
    isAddAccountOpen,
    isEditStatusOpen,
    accountToDelete,
    isDeleting,
  } = storeToRefs(store)
  const {
    fetchProfiles,
    refreshProfiles,
    openProfileDetails,
    closeProfileDetails,
    openAddAccountSheet,
    closeAddAccountSheet,
    openEditStatusModal,
    closeEditStatusModal,
    updateAccountStatus,
    createAccount,
    requestDeleteAccount,
    cancelDeleteAccount,
    deleteAccount,
    remindHoldToDelete,
    copyId,
  } = store
  const authStore = useAuthStore()

  /** Admins can't delete their own account (also refused by admin_delete_account) */
  const canDeleteAccount = (profile: ProfileRow) => profile.id !== authStore.user?.id
  const accountToDeleteName = computed(() => {
    const target = accountToDelete.value
    return target ? [target.firstname, target.lastname].filter(Boolean).join(' ') || target.email || 'This account' : ''
  })
  const onDeleteDialogOpenChange = (open: boolean) => {
    if (!open) cancelDeleteAccount()
  }

  const sorting = ref<SortingState>([])
  const columnFilters = ref<ColumnFiltersState>([])
  const columnVisibility = ref<VisibilityState>({})
  const rowSelection = ref({})
  const expanded = ref<ExpandedState>({})
  const pagination = ref<PaginationState>({ pageIndex: 0, pageSize: 10 })

  // ─── Server-side table: filters, sort and page go to the database (core.admin_list_accounts) ───
  const SORTABLE = new Set<AccountPageQuery['sort']>(['firstname', 'email', 'username', 'created_at'])

  const currentQuery = (): AccountPageQuery => {
    const filterValue = (id: string) => {
      const value = columnFilters.value.find((filter) => filter.id === id)?.value
      return typeof value === 'string' ? value.trim() : ''
    }
    const sort = sorting.value[0]
    const sortId = sort?.id as AccountPageQuery['sort'] | undefined
    return {
      search: filterValue('firstname'),
      role: filterValue('role'),
      status: filterValue('status'),
      sort: sortId && SORTABLE.has(sortId) ? sortId : 'created_at',
      desc: sort ? sort.desc : true,
      pageIndex: pagination.value.pageIndex,
      pageSize: pagination.value.pageSize,
    }
  }

  const loadPage = () => fetchProfiles(currentQuery())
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

  const columns: ColumnDef<ProfileRow>[] = [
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
      header: leftAligned(({ column }: { column: Column<ProfileRow, unknown> }) => {
        return h(
          Button,
          {
            variant: 'ghost',
            onClick: () => column.toggleSorting(column.getIsSorted() === 'asc'),
          },
          () => ['Full Name', h(ArrowUpDown, { class: 'ml-2 h-4 w-4' })]
        )
      }),
      cell: ({ row }) => {
        const p = row.original
        const fullName = `${p.firstname || ''} ${p.middlename ? p.middlename + ' ' : ''}${p.lastname || ''}`.trim()
        return h('div', { class: 'text-left font-medium' }, fullName || 'N/A')
      },
    },
    {
      accessorKey: 'email',
      header: ({ column }) => {
        return h(
          Button,
          {
            variant: 'ghost',
            onClick: () => column.toggleSorting(column.getIsSorted() === 'asc'),
          },
          () => ['Email', h(ArrowUpDown, { class: 'ml-2 h-4 w-4' })]
        )
      },
      cell: ({ row }) => {
        const email = row.original.email
        return h('div', { class: 'lowercase text-muted-foreground font-mono text-xs' }, email || 'N/A')
      },
    },
    {
      accessorKey: 'username',
      header: ({ column }) => {
        return h(
          Button,
          {
            variant: 'ghost',
            onClick: () => column.toggleSorting(column.getIsSorted() === 'asc'),
          },
          () => ['Username', h(ArrowUpDown, { class: 'ml-2 h-4 w-4' })]
        )
      },
      cell: ({ row }) =>
        h('div', { class: 'lowercase text-muted-foreground' }, `@${row.getValue('username') || 'no-username'}`),
    },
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
    {
      accessorKey: 'contact_number',
      header: 'Contact',
      cell: ({ row }) => h('div', { class: 'text-sm' }, row.getValue('contact_number') || 'N/A'),
    },
    {
      accessorKey: 'province',
      header: 'Province',
      cell: ({ row }) => h('div', { class: 'text-sm' }, row.getValue('province') || 'N/A'),
    },
    {
      accessorKey: 'barangay',
      header: 'Barangay',
      cell: ({ row }) => h('div', { class: 'text-sm' }, row.getValue('barangay') || 'N/A'),
    },
    {
      accessorKey: 'created_at',
      header: 'Created At',
      cell: ({ row }) =>
        h('div', { class: 'text-xs text-muted-foreground' }, formatDate(row.getValue('created_at'))),
    },
    {
      id: 'actions',
      enableHiding: false,
      cell: ({ row }) => {
        const profile = row.original
        if (!actionTemplateRef) return null
        return h(actionTemplateRef, {
          profile,
          onExpand: row.toggleExpanded,
        })
      },
    },
  ]

  const table = useVueTable({
    get data() {
      return profiles.value
    },
    columns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getExpandedRowModel: getExpandedRowModel(),
    manualPagination: true,
    manualSorting: true,
    manualFiltering: true,
    get rowCount() {
      return totalCount.value
    },
    onPaginationChange: (updaterOrValue) => valueUpdater(updaterOrValue, pagination),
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

  onMounted(() => {
    void loadPage()
  })

  return {
    table,
    columns,
    profiles,
    totalCount,
    isLoading,
    isSubmitting,
    errorMessage,
    selectedProfile,
    isDetailsOpen,
    isAddAccountOpen,
    isEditStatusOpen,
    fetchProfiles,
    refreshProfiles,
    openProfileDetails,
    closeProfileDetails,
    openAddAccountSheet,
    closeAddAccountSheet,
    openEditStatusModal,
    closeEditStatusModal,
    updateAccountStatus,
    createAccount,
    accountToDelete,
    accountToDeleteName,
    isDeleting,
    canDeleteAccount,
    requestDeleteAccount,
    onDeleteDialogOpenChange,
    deleteAccount,
    remindHoldToDelete,
    copyId,
  }
}
