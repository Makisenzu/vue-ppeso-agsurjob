import { computed, h, onMounted, ref, watch } from 'vue'
import { useDebounceFn } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'
import type { ColumnDef, ColumnFiltersState, PaginationState, SortingState } from '@tanstack/vue-table'
import {
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useVueTable,
} from '@tanstack/vue-table'
import { ArrowUpDown } from '@lucide/vue'

import { valueUpdater } from '@/components/ui/table/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useSpesStore } from '@/stores/peso/provincialPeso/spesStore'
import {
  formatSpesDate,
  formatSpesFormName,
  getSpesApplicantStatusBadgeClass,
  getSpesBeneficiaryType,
  getSpesDocumentChecklist,
  getSpesEducationSummary,
} from '@/helpers/peso/provincialPeso/spesHelper'
import { renderRowActions, toSwipeActions, type RowActionHandlers } from '@/helpers/peso/provincialPeso/jobFairTableHelper'
import type { SwipeCard } from '@/types/common/swipeCard'
import { SPES_APPLICANT_STATUSES, type SpesFormPageQuery, type SpesFormRow } from '@/types/peso/provincialPeso/spes'
import { usePesoScope } from '@/composables/peso/usePesoScope'
import { useTownScope } from '@/composables/peso/useTownScope'
import { leftAligned } from '@/helpers/common/tableAlignHelper'

/** SPES applicants are the submitted SPES forms (`applicants.spes_form`). */
export function useSpesApplicants() {
  const { isTownOffice } = useTownScope()
  const { pesoRoute } = usePesoScope()
  const router = useRouter()
  const store = useSpesStore()
  const { spesForms, spesFormsTotal, spesFormMunicipalities, isLoadingForms, formsError, isDeleting, spesFormToDelete, viewingForm } =
    storeToRefs(store)
  const {
    fetchSpesForms,
    fetchSpesFormMunicipalities,
    openReviewDialog,
    requestDeleteSpesForm,
    cancelDeleteSpesForm,
    deleteSpesForm,
    openApplicantDetails,
    closeApplicantDetails,
    openDrawDialog,
  } = store

  const openAddApplicant = () => router.push({ name: pesoRoute('provincial-peso-spes-applicants-new') })

  const sorting = ref<SortingState>([{ id: 'created_at', desc: true }])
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
  const getRowActionHandlers = (row: SpesFormRow): RowActionHandlers => ({
    onView: () => openApplicantDetails(row),
    viewLabel: 'View SPES form',
    onEdit: () => openReviewDialog(row),
    onDelete: () => requestDeleteSpesForm(row),
  })
  const getRowSwipeActions = (row: SpesFormRow) => toSwipeActions(getRowActionHandlers(row))

  /** Mobile card: main name, then one line of key details */
  const getRowCard = (row: SpesFormRow): SwipeCard => ({
    title: formatSpesFormName(row),
    subtitle: [row.municipality, row.student_category, row.status || 'Pending'].filter(Boolean).join(' · '),
  })

  const allColumns: ColumnDef<SpesFormRow>[] = [
    {
      id: 'name',
      accessorFn: (row) => formatSpesFormName(row),
      header: leftAligned(sortableHeader('Applicant')),
      cell: ({ row }) =>
        h('div', { class: 'text-left min-w-[180px] max-2xl:min-w-36 space-y-0.5' }, [
          h('div', { class: 'font-medium' }, formatSpesFormName(row.original)),
          row.original.email_address
            ? h('div', { class: 'text-xs text-muted-foreground' }, row.original.email_address)
            : null,
        ]),
    },
    {
      id: 'municipality',
      accessorFn: (row) => row.municipality ?? '',
      header: sortableHeader('Municipality'),
      filterFn: 'equalsString',
      cell: ({ getValue }) => h('div', { class: 'whitespace-nowrap text-sm' }, (getValue() as string) || '—'),
    },
    {
      id: 'student_category',
      accessorFn: (row) => row.student_category ?? '',
      header: 'Category',
      cell: ({ getValue }) => h('div', { class: 'whitespace-nowrap text-sm' }, (getValue() as string) || '—'),
    },
    {
      id: 'education',
      accessorFn: (row) => getSpesEducationSummary(row),
      header: 'Education',
      enableSorting: false,
      cell: ({ getValue }) => h('div', { class: 'mx-auto max-w-[240px] truncate text-sm max-2xl:max-w-44' }, getValue() as string),
    },
    {
      id: 'documents',
      accessorFn: (row) => getSpesDocumentChecklist(row).filter((doc) => doc.submitted).length,
      header: sortableHeader('Documents'),
      cell: ({ getValue }) => h('div', { class: 'text-center text-sm tabular-nums' }, `${getValue()}/5`),
    },
    {
      id: 'beneficiary',
      accessorFn: (row) => getSpesBeneficiaryType(row),
      header: 'Beneficiary',
      cell: ({ getValue }) => h('div', { class: 'text-sm' }, getValue() as string),
    },
    {
      accessorKey: 'status',
      header: 'Status',
      filterFn: 'equalsString',
      cell: ({ row }) =>
        h(
          Badge,
          { variant: 'outline', class: ['capitalize', getSpesApplicantStatusBadgeClass(row.original.status)].join(' ') },
          () => row.original.status || 'Pending'
        ),
    },
    {
      accessorKey: 'created_at',
      header: sortableHeader('Date Added'),
      cell: ({ row }) => h('div', { class: 'whitespace-nowrap text-sm' }, formatSpesDate(row.original.created_at)),
    },
    {
      id: 'actions',
      header: () => h('div', { class: 'text-center' }, 'Actions'),
      enableSorting: false,
      // Edit opens the review card (status, remarks, documents); it links on to the full form editor
      cell: ({ row }) =>
        renderRowActions(getRowActionHandlers(row.original)),
    },
  ]
  // A Municipal PESO works on one town: no Municipality column
  const columns = allColumns.filter((c) => !(isTownOffice.value && c.id === 'municipality'))

  const table = useVueTable({
    get data() {
      return spesForms.value
    },
    columns,
    // Filters, sort and paging run in the database (applicants.spes_forms_page, migration 165)
    manualPagination: true,
    manualSorting: true,
    manualFiltering: true,
    get rowCount() {
      return spesFormsTotal.value
    },
    onPaginationChange: (updaterOrValue) => valueUpdater(updaterOrValue, pagination),
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    onSortingChange: (updaterOrValue) => valueUpdater(updaterOrValue, sorting),
    onColumnFiltersChange: (updaterOrValue) => valueUpdater(updaterOrValue, columnFilters),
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

  // ─── Server-side query ───
  const SORTABLE = ['name', 'municipality', 'documents', 'created_at'] as const
  const filterText = (columnId: string) => {
    const value = columnFilters.value.find((filter) => filter.id === columnId)?.value
    return typeof value === 'string' ? value.trim() : ''
  }

  const currentQuery = (): SpesFormPageQuery => {
    const sort = sorting.value[0]
    return {
      search: filterText('name'),
      status: filterText('status'),
      municipality: filterText('municipality'),
      sort: SORTABLE.find((id) => id === sort?.id) ?? 'created_at',
      desc: sort ? sort.desc : true,
      pageIndex: pagination.value.pageIndex,
      pageSize: pagination.value.pageSize,
    }
  }

  const loadPage = () => fetchSpesForms(currentQuery())
  // Typing in the name filter waits for a pause before asking the database
  const loadPageDebounced = useDebounceFn(loadPage, 300)

  // A new filter or sort starts again from the first page
  watch([columnFilters, sorting], ([filters], [previousFilters]) => {
    const searchChanged =
      filters.find((filter) => filter.id === 'name')?.value !== previousFilters?.find((filter) => filter.id === 'name')?.value
    if (pagination.value.pageIndex !== 0) {
      pagination.value = { ...pagination.value, pageIndex: 0 }
      return // the pagination watcher loads it
    }
    if (searchChanged) void loadPageDebounced()
    else void loadPage()
  }, { deep: true })

  watch(pagination, () => void loadPage(), { deep: true })

  /** No SPES form at all (not just none matching the filters) */
  const isPoolEmpty = computed(
    () => spesFormsTotal.value === 0 && columnFilters.value.every((filter) => !filter.value)
  )

  const isDeleteDialogOpen = computed({
    get: () => spesFormToDelete.value !== null,
    set: (open: boolean) => {
      if (!open) cancelDeleteSpesForm()
    },
  })

  const isDetailsDialogOpen = computed({
    get: () => viewingForm.value !== null,
    set: (open: boolean) => {
      if (!open) closeApplicantDetails()
    },
  })

  /** Municipalities that appear on the forms (all of them, not just this page), for the table filter. */
  const municipalityOptions = computed(() => spesFormMunicipalities.value)

  const refreshApplicants = () => Promise.all([loadPage(), fetchSpesFormMunicipalities()])

  onMounted(() => {
    void refreshApplicants()
  })

  return {
    getRowSwipeActions,
    getRowCard,
    table,
    columns,
    spesForms,
    totalCount: spesFormsTotal,
    isPoolEmpty,
    isLoading: isLoadingForms,
    errorMessage: formsError,
    isDeleting,
    spesFormToDelete,
    viewingForm,
    isDeleteDialogOpen,
    isDetailsDialogOpen,
    statusOptions: SPES_APPLICANT_STATUSES,
    municipalityOptions,
    openDrawDialog,
    refreshApplicants,
    openAddApplicant,
    confirmDelete: deleteSpesForm,
  }
}
