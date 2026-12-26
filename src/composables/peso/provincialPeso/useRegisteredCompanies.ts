import { computed, h, onMounted, type Component } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import type { ColumnDef } from '@tanstack/vue-table'
import {
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useVueTable,
} from '@tanstack/vue-table'
import { FileSearch, Printer } from '@lucide/vue'

import { valueUpdater } from '@/components/ui/table/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useAuthStore } from '@/stores/common/auth'
import { useRegisteredCompanyStore } from '@/stores/peso/provincialPeso/registeredCompanyStore'
import {
  COMPANY_STATUS_LABELS,
  getCompanyStatusLabel,
  getReviewStatusBadgeClass,
  toReviewStatus,
} from '@/helpers/common/companyRequirementHelper'
import type { SwipeAction } from '@/components/SwipeRow.vue'
import {
  formatRegisteredDate,
  getCompanyDisplayName,
  getCompanyEstablishment,
  getCompanyLocation,
  getRegisteredCompanyRoutes,
} from '@/helpers/peso/provincialPeso/registeredCompanyHelper'
import type { SwipeCard } from '@/types/common/swipeCard'
import type { RegisteredCompanyListItem } from '@/types/peso/provincialPeso/registeredCompany'
import { leftAligned } from '@/helpers/common/tableAlignHelper'

/** Company accounts that signed up through the system (Provincial PESO); Review opens the company's page. */
export function useRegisteredCompanies() {
  const store = useRegisteredCompanyStore()
  const { companies, isLoading, errorMessage, sorting, columnFilters, pagination } = storeToRefs(store)
  const { fetchCompanies } = store
  const router = useRouter()
  const authStore = useAuthStore()

  const openReview = (row: RegisteredCompanyListItem) =>
    void router.push({ name: getRegisteredCompanyRoutes(authStore.userRole).review, params: { companyId: row.id } })

  // ─── NSRP Form 2 (Provincial PESO only; the admin's list has none) ───
  const form2Routes = computed(() => getRegisteredCompanyRoutes(authStore.userRole).form2)
  const canPrintForm2 = (row: RegisteredCompanyListItem) => !!form2Routes.value && !!getCompanyEstablishment(row)
  const openForm2 = (row: RegisteredCompanyListItem) => {
    const establishment = getCompanyEstablishment(row)
    if (!form2Routes.value || !establishment) return
    void router.push({ name: form2Routes.value.generate, query: { employers: establishment.id, from: 'companies' } })
  }

  const iconButton = (
    label: string,
    icon: Component,
    row: RegisteredCompanyListItem,
    onSelect: (row: RegisteredCompanyListItem) => void,
  ) =>
    h(
      Button,
      {
        size: 'icon',
        class: 'size-8 rounded-full bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground',
        title: label,
        'aria-label': `${label}: ${getCompanyDisplayName(row)}`,
        onClick: () => onSelect(row),
      },
      () => h(icon, { class: 'size-4' }),
    )

  const sortableHeader = (label: string) =>
    ({ column }: { column: { toggleSorting: (desc?: boolean) => void; getIsSorted: () => false | 'asc' | 'desc' } }) =>
      h(
        Button,
        { variant: 'ghost', class: '-mx-3', onClick: () => column.toggleSorting(column.getIsSorted() === 'asc') },
        () => label,
      )

  /** Mobile card: company name, then one line of key details */
  const getRowCard = (row: RegisteredCompanyListItem): SwipeCard => ({
    title: getCompanyDisplayName(row),
    subtitle: [
      getCompanyLocation(row),
      getCompanyStatusLabel(toReviewStatus(row.verification_status)),
      formatRegisteredDate(row.created_at),
    ]
      .filter(Boolean)
      .join(' · '),
  })

  const getRowSwipeActions = (row: RegisteredCompanyListItem): SwipeAction[] => [
    { id: 'review', label: 'Review', icon: FileSearch, onSelect: () => openReview(row) },
    ...(canPrintForm2(row)
      ? [{ id: 'form2', label: 'Form 2', icon: Printer, onSelect: () => openForm2(row) }]
      : []),
  ]

  const columns: ColumnDef<RegisteredCompanyListItem>[] = [
    {
      id: 'company',
      // Search matches the business name, trade name, account name and TIN
      accessorFn: (row) => {
        const establishment = getCompanyEstablishment(row)
        return [getCompanyDisplayName(row), establishment?.trade_name, row.company_name, establishment?.tin]
          .filter(Boolean)
          .join(' ')
      },
      header: leftAligned(sortableHeader('Company')),
      sortingFn: (a, b) => getCompanyDisplayName(a.original).localeCompare(getCompanyDisplayName(b.original)),
      cell: ({ row }) => {
        const tradeName = getCompanyEstablishment(row.original)?.trade_name
        return h('div', { class: 'text-left min-w-[200px] space-y-0.5' }, [
          h('div', { class: 'font-medium' }, getCompanyDisplayName(row.original)),
          tradeName ? h('div', { class: 'text-xs text-muted-foreground' }, tradeName) : null,
        ])
      },
    },
    {
      id: 'tin',
      accessorFn: (row) => getCompanyEstablishment(row)?.tin ?? '',
      header: 'TIN',
      enableSorting: false,
      cell: ({ getValue }) => h('div', { class: 'whitespace-nowrap text-sm tabular-nums' }, String(getValue() || '—')),
    },
    {
      id: 'industry',
      accessorFn: (row) => getCompanyEstablishment(row)?.industry_line ?? '',
      header: 'Industry',
      enableSorting: false,
      cell: ({ getValue }) => h('div', { class: 'mx-auto max-w-[180px] truncate text-sm' }, String(getValue() || '—')),
    },
    {
      id: 'location',
      accessorFn: getCompanyLocation,
      header: 'Location',
      enableSorting: false,
      cell: ({ getValue }) => h('div', { class: 'mx-auto max-w-[200px] truncate text-sm' }, String(getValue() || '—')),
    },
    {
      id: 'contact',
      header: 'Contact',
      enableSorting: false,
      cell: ({ row }) =>
        h('div', { class: 'space-y-0.5 text-sm' }, [
          h('div', { class: 'mx-auto max-w-[200px] truncate' }, row.original.company_email || '—'),
          row.original.company_contact
            ? h('div', { class: 'text-xs text-muted-foreground' }, row.original.company_contact)
            : null,
        ]),
    },
    {
      id: 'status',
      accessorFn: (row) => getCompanyStatusLabel(toReviewStatus(row.verification_status)),
      header: 'Company Status',
      filterFn: 'equalsString',
      // The admin's tables show statuses as plain text; Provincial PESO keeps the badge
      cell: ({ row, getValue }) =>
        authStore.userRole === 'admin'
          ? h('div', { class: 'text-sm' }, String(getValue()))
          : h(
              Badge,
              { variant: 'outline', class: getReviewStatusBadgeClass(toReviewStatus(row.original.verification_status) ?? 'pending') },
              () => String(getValue()),
            ),
    },
    {
      accessorKey: 'created_at',
      header: sortableHeader('Registered'),
      cell: ({ row }) => h('div', { class: 'whitespace-nowrap text-sm' }, formatRegisteredDate(row.original.created_at)),
    },
    {
      id: 'actions',
      header: '',
      enableSorting: false,
      cell: ({ row }) =>
        h('div', { class: 'flex justify-center gap-2' }, [
          iconButton('Review', FileSearch, row.original, openReview),
          canPrintForm2(row.original) ? iconButton('NSRP Form 2', Printer, row.original, openForm2) : null,
        ]),
    },
  ]

  const table = useVueTable({
    get data() {
      return companies.value
    },
    columns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    onSortingChange: (updaterOrValue) => valueUpdater(updaterOrValue, sorting),
    onColumnFiltersChange: (updaterOrValue) => {
      valueUpdater(updaterOrValue, columnFilters)
      pagination.value = { ...pagination.value, pageIndex: 0 }
    },
    onPaginationChange: (updaterOrValue) => valueUpdater(updaterOrValue, pagination),
    // Reloading the list keeps the open page; a new search or filter goes back to the first (above)
    autoResetPageIndex: false,
    state: {
      get sorting() {
        return sorting.value
      },
      get columnFilters() {
        return columnFilters.value
      },
      get pagination() {
        return pagination.value
      },
    },
  })

  onMounted(() => {
    void fetchCompanies()
  })

  return {
    getRowCard,
    getRowSwipeActions,
    table,
    columns,
    companies,
    isLoading,
    errorMessage,
    statusOptions: COMPANY_STATUS_LABELS.map((label) => ({ value: label, label })),
    refreshCompanies: fetchCompanies,
    /** The picker of every employer, for several forms at once and PESO-encoded employers */
    form2Route: computed(() => (form2Routes.value ? { name: form2Routes.value.list } : null)),
  }
}
