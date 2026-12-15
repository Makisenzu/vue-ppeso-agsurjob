import { isNewPastDay, todayIso } from '@/helpers/common/dateRuleHelper'
import { computed, h, onMounted, ref, watch } from 'vue'
import { useDebounceFn } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { useForm } from 'vee-validate'
import { toTypedSchema } from '@vee-validate/zod'
import * as z from 'zod'
import type { ColumnDef, ColumnFiltersState, PaginationState, RowSelectionState, SortingState } from '@tanstack/vue-table'
import {
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useVueTable,
} from '@tanstack/vue-table'
import { Pencil, Trash2 } from '@lucide/vue'

import { valueUpdater } from '@/components/ui/table/utils'
import type { SwipeAction } from '@/components/SwipeRow.vue'
import type { SwipeCard } from '@/types/common/swipeCard'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { useTupadStore } from '@/stores/peso/provincialPeso/tupadStore'
import {
  countTupadRequiredDocuments,
  formatTupadApplicantName,
  formatTupadDate,
  formatTupadIncome,
  getTupadMunicipality,
  getTupadBarangay,
  getTupadStatusBadgeClass,
} from '@/helpers/peso/provincialPeso/tupadHelper'
import {
  parseTupadIncome,
  toggleTupadDocument,
  tupadDocumentsSchema,
  tupadIncomeSchema,
  withLockedTupadDocument,
} from '@/helpers/common/tupadFormHelper'
import {
  TUPAD_APPLICANT_STATUSES,
  TUPAD_DOCUMENT_OPTIONS,
  TUPAD_LOCKED_DOCUMENT,
  type TupadApplicantPageQuery,
  type TupadApplicantStatus,
  type TupadApplicantWithRegistry,
} from '@/types/peso/provincialPeso/tupad'
import { normalizeStatusRemarks, refineStatusRemarks, requiresStatusRemarks } from '@/helpers/common/statusRemarksHelper'
import { useStatusRemarks } from '@/composables/common/useStatusRemarks'
import { useTownScope } from '@/composables/peso/useTownScope'
import { leftAligned } from '@/helpers/common/tableAlignHelper'

const reviewSchema = toTypedSchema(
  z
    .object({
      status: z.enum(TUPAD_APPLICANT_STATUSES),
      // Accepts the number v-model gives for <input type="number"> (was string-only: "Expected string, received number")
      monthly_income: tupadIncomeSchema,
      dependent_name: z.string().trim().optional(),
      doc_submitted: tupadDocumentsSchema,
      remarks: z.string().trim().optional(),
      orientationDate: z.string().optional(),
      /** The orientation day as saved, so editing doesn't force moving a past one */
      savedOrientationDate: z.string().optional(),
      orientationTime: z.string().optional(),
      orientationNote: z.string().trim().max(500, 'Keep the note under 500 characters.').optional(),
    })
    // Rejecting needs remarks; the applicant reads them in their notification
    .superRefine(refineStatusRemarks)
    // Approving tells the applicant when to come for orientation (same as GIP and SPES)
    .superRefine((values, ctx) => {
      if (values.status !== 'Approved') return
      if (!values.orientationDate) {
        ctx.addIssue({ code: 'custom', path: ['orientationDate'], message: 'Set the orientation date.' })
      } else if (isNewPastDay(values.orientationDate, values.savedOrientationDate)) {
        // A new or moved orientation can't be in the past; the one already saved may stay
        ctx.addIssue({ code: 'custom', path: ['orientationDate'], message: 'Orientation date cannot be in the past.' })
      }
      if (!values.orientationTime) {
        ctx.addIssue({ code: 'custom', path: ['orientationTime'], message: 'Set the orientation time.' })
      }
    })
)

const INITIAL_VALUES = {
  status: 'Pending' as TupadApplicantStatus,
  monthly_income: '' as number | string,
  dependent_name: '',
  doc_submitted: [TUPAD_LOCKED_DOCUMENT] as string[],
  remarks: '',
  orientationDate: '',
  savedOrientationDate: '',
  orientationTime: '',
  orientationNote: '',
}

const pad = (n: number) => String(n).padStart(2, '0')

/** A saved orientation_at as the date and time inputs' values, in the staff's local time */
function toOrientationInputs(value: string | null | undefined) {
  const date = value ? new Date(value) : null
  if (!date || Number.isNaN(date.getTime())) return { orientationDate: '', orientationTime: '', savedOrientationDate: '' }
  return {
    orientationDate: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    savedOrientationDate: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    orientationTime: `${pad(date.getHours())}:${pad(date.getMinutes())}`,
  }
}

function toFormValues(row: TupadApplicantWithRegistry): typeof INITIAL_VALUES {
  return {
    status: TUPAD_APPLICANT_STATUSES.find((s) => s === row.status) ?? 'Pending',
    monthly_income: row.monthly_income ?? '',
    dependent_name: row.dependent_name ?? '',
    doc_submitted: withLockedTupadDocument(row.doc_submitted),
    remarks: row.status_remarks ?? '',
    ...toOrientationInputs(row.orientation_at),
    orientationNote: row.orientation_note ?? '',
  }
}

/**
 * TUPAD applicants — registry applicants whose referred_programs include TUPAD
 * (added by applicantEntryService, or by the applicant applying online — migration 070), with the PESO
 * review sheet.
 */
export function useTupadApplicants() {
  // A Municipal PESO works on one town: barangays instead of municipalities
  const { isTownOffice } = useTownScope()
  const store = useTupadStore()
  const {
    tupadApplicants,
    applicantsTotal,
    applicantPlaceOptions,
    isLoadingApplicants,
    applicantsError,
    reviewingApplicant,
    reviewDocuments,
    isLoadingReviewDocuments,
    applicantsToDelete,
    isSubmitting,
    isDeleting,
  } = storeToRefs(store)
  const { fetchTupadApplicants, fetchApplicantPlaceOptions, openReviewApplicant, closeReviewApplicant, saveApplicantReview } = store

  const {
    bulkUpdateApplicantStatus,
    requestDeleteApplicants,
    cancelDeleteApplicants,
    deleteApplicants,
  } = store

  const sorting = ref<SortingState>([{ id: 'created_at', desc: true }])
  const columnFilters = ref<ColumnFiltersState>([])
  const rowSelection = ref<RowSelectionState>({})
  const pagination = ref<PaginationState>({ pageIndex: 0, pageSize: 10 })

  const sortableHeader = (label: string) =>
    ({ column }: { column: { toggleSorting: (desc?: boolean) => void; getIsSorted: () => false | 'asc' | 'desc' } }) =>
      h(
        Button,
        { variant: 'ghost', class: '-mx-3', onClick: () => column.toggleSorting(column.getIsSorted() === 'asc') },
        () => label
      )

  // Mobile card + swipe actions (DESIGN.md 13.2): the same handlers as the desktop buttons, Delete first (outer edge)
  const getRowCard = (row: TupadApplicantWithRegistry): SwipeCard => ({
    title: formatTupadApplicantName(row),
    subtitle: [isTownOffice.value ? getTupadBarangay(row.applicant) : getTupadMunicipality(row.applicant), row.status].filter(Boolean).join(' · '),
  })
  const getRowSwipeActions = (row: TupadApplicantWithRegistry): SwipeAction[] => [
    { id: 'delete', label: 'Delete', icon: Trash2, dismiss: false, onSelect: () => requestDeleteApplicants([row]) },
    { id: 'review', label: 'Review', icon: Pencil, dismiss: false, onSelect: () => openReviewApplicant(row) },
  ]

  const columns: ColumnDef<TupadApplicantWithRegistry>[] = [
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
          'aria-label': `Select ${formatTupadApplicantName(row.original)}`,
        }),
    },
    {
      id: 'name',
      accessorFn: (row) => formatTupadApplicantName(row),
      header: leftAligned(sortableHeader('Applicant')),
      cell: ({ row }) =>
        h('div', { class: 'text-left min-w-[180px] space-y-0.5' }, [
          h('div', { class: 'font-medium' }, formatTupadApplicantName(row.original)),
          row.original.applicant?.contact_numbers?.[0]
            ? h('div', { class: 'text-xs text-muted-foreground' }, row.original.applicant.contact_numbers[0])
            : null,
        ]),
    },
    {
      id: 'municipality',
      accessorFn: (row) => (isTownOffice.value ? getTupadBarangay(row.applicant) : getTupadMunicipality(row.applicant)),
      header: sortableHeader(isTownOffice.value ? 'Barangay' : 'Municipality'),
      filterFn: 'equalsString',
      cell: ({ getValue }) => h('div', { class: 'whitespace-nowrap text-sm' }, getValue() as string),
    },
    {
      accessorKey: 'monthly_income',
      header: sortableHeader('Monthly Income'),
      cell: ({ row }) =>
        h('div', { class: 'whitespace-nowrap text-sm tabular-nums' }, formatTupadIncome(row.original.monthly_income)),
    },
    {
      accessorKey: 'dependent_name',
      header: 'Dependent',
      enableSorting: false,
      cell: ({ row }) => h('div', { class: 'mx-auto max-w-[200px] truncate text-sm' }, row.original.dependent_name || '—'),
    },
    {
      id: 'documents',
      accessorFn: (row) => countTupadRequiredDocuments(row),
      header: sortableHeader('Documents'),
      cell: ({ getValue }) =>
        h('div', { class: 'text-center text-sm tabular-nums' }, `${getValue()}/${TUPAD_DOCUMENT_OPTIONS.length}`),
    },
    {
      accessorKey: 'status',
      header: 'Status',
      filterFn: 'equalsString',
      cell: ({ row }) =>
        h(Badge, { variant: 'outline', class: getTupadStatusBadgeClass(row.original.status) }, () => row.original.status),
    },
    {
      accessorKey: 'created_at',
      header: sortableHeader('Date Applied'),
      cell: ({ row }) => h('div', { class: 'whitespace-nowrap text-sm' }, formatTupadDate(row.original.created_at)),
    },
    {
      id: 'actions',
      header: () => h('div', { class: 'text-center' }, 'Actions'),
      enableSorting: false,
      cell: ({ row }) =>
        h('div', { class: 'flex items-center justify-center gap-1' }, [
          h(
            Button,
            {
              variant: 'ghost',
              size: 'icon',
              class: 'size-8',
              title: 'Review',
              'aria-label': 'Review',
              onClick: () => openReviewApplicant(row.original),
            },
            () => h(Pencil, { class: 'size-4' })
          ),
          h(
            Button,
            {
              variant: 'ghost',
              size: 'icon',
              class: 'size-8 text-destructive hover:bg-destructive/10 hover:text-destructive',
              title: 'Delete',
              'aria-label': 'Delete',
              onClick: () => requestDeleteApplicants([row.original]),
            },
            () => h(Trash2, { class: 'size-4' })
          ),
        ]),
    },
  ]

  const table = useVueTable({
    get data() {
      return tupadApplicants.value
    },
    columns,
    // Keeps the selection on the right rows across refreshes and sorting
    getRowId: (row) => row.id,
    enableRowSelection: true,
    // Filters, sort and paging run in the database (esmdd.tupad_applicants_page)
    manualPagination: true,
    manualSorting: true,
    manualFiltering: true,
    get rowCount() {
      return applicantsTotal.value
    },
    onPaginationChange: (updaterOrValue) => valueUpdater(updaterOrValue, pagination),
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    onSortingChange: (updaterOrValue) => valueUpdater(updaterOrValue, sorting),
    onColumnFiltersChange: (updaterOrValue) => valueUpdater(updaterOrValue, columnFilters),
    onRowSelectionChange: (updaterOrValue) => valueUpdater(updaterOrValue, rowSelection),
    state: {
      get sorting() {
        return sorting.value
      },
      get columnFilters() {
        return columnFilters.value
      },
      get rowSelection() {
        return rowSelection.value
      },
      get pagination() {
        return pagination.value
      },
    },
  })

  // ─── Server-side query ───
  const SORTABLE = ['name', 'municipality', 'monthly_income', 'documents', 'created_at'] as const
  const filterText = (columnId: string) => {
    const value = columnFilters.value.find((filter) => filter.id === columnId)?.value
    return typeof value === 'string' ? value.trim() : ''
  }

  const currentQuery = (): TupadApplicantPageQuery => {
    const sort = sorting.value[0]
    const sortId = SORTABLE.find((id) => id === sort?.id) ?? 'created_at'
    return {
      search: filterText('name'),
      status: filterText('status'),
      place: filterText('municipality'),
      byBarangay: isTownOffice.value,
      sort: sortId,
      desc: sort ? sort.desc : true,
      pageIndex: pagination.value.pageIndex,
      pageSize: pagination.value.pageSize,
    }
  }

  const loadPage = () => fetchTupadApplicants(currentQuery())
  // Typing in the search waits for a pause before asking the database
  const loadPageDebounced = useDebounceFn(loadPage, 300)

  // A new filter or sort starts again from the first page
  watch([columnFilters, sorting], ([filters], [previousFilters]) => {
    const searchChanged =
      filters.find((filter) => filter.id === 'name')?.value !== previousFilters?.find((filter) => filter.id === 'name')?.value
    // Selection is per page: the bulk bar acts only on rows on screen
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

  /** No applicant at all (not just none matching the filters) */
  const isPoolEmpty = computed(
    () => applicantsTotal.value === 0 && columnFilters.value.every((filter) => !filter.value)
  )

  // ─── Bulk actions ───

  /** Selected applicants that still exist (a refresh or delete can remove rows). */
  const selectedApplicants = computed(() => {
    const ids = new Set(Object.keys(rowSelection.value).filter((id) => rowSelection.value[id]))
    return tupadApplicants.value.filter((row) => ids.has(row.id))
  })

  const bulkStatus = ref<TupadApplicantStatus | ''>('')
  // Bulk Rejected applies one set of remarks to every selected applicant
  const {
    remarks: bulkRemarks,
    remarksError: bulkRemarksError,
    isRemarksRequired: isBulkRemarksRequired,
    remarksToSave: bulkRemarksToSave,
    validateRemarks: validateBulkRemarks,
    resetRemarks: resetBulkRemarks,
  } = useStatusRemarks(bulkStatus)

  const clearSelection = () => {
    rowSelection.value = {}
    bulkStatus.value = ''
    resetBulkRemarks()
  }

  const applyBulkStatus = async () => {
    if (!bulkStatus.value || selectedApplicants.value.length === 0 || !validateBulkRemarks()) return
    const ok = await bulkUpdateApplicantStatus(
      selectedApplicants.value.map((row) => row.id),
      bulkStatus.value,
      bulkRemarksToSave.value
    )
    if (ok) clearSelection()
  }

  const requestBulkDelete = () => {
    if (selectedApplicants.value.length) requestDeleteApplicants(selectedApplicants.value)
  }

  const isDeleteDialogOpen = computed({
    get: () => applicantsToDelete.value.length > 0,
    set: (open: boolean) => {
      if (!open && !isDeleting.value) cancelDeleteApplicants()
    },
  })

  const confirmDelete = async () => {
    const deletedIds = await deleteApplicants()
    if (deletedIds.length === 0) return
    const next = { ...rowSelection.value }
    for (const id of deletedIds) delete next[id]
    rowSelection.value = next
  }

  // Every town (barangay, for a Municipal PESO) applicants are from, not just the page on screen
  const municipalityOptions = computed(() => applicantPlaceOptions.value)

  // ─── Review dialog ───

  const { handleSubmit, resetForm, values: reviewValues } = useForm({
    validationSchema: reviewSchema,
    initialValues: INITIAL_VALUES,
  })

  const isReviewDialogOpen = computed(() => reviewingApplicant.value !== null)
  const isReviewRemarksRequired = computed(() => requiresStatusRemarks(reviewValues.status))
  const isOrientationRequired = computed(() => reviewValues.status === 'Approved')

  watch(reviewingApplicant, (row) => {
    if (row) resetForm({ values: toFormValues(row) })
  })

  const onReviewDialogOpenChange = (open: boolean) => {
    if (!open) closeReviewApplicant()
  }

  /** PESO ticks documents without a file; the applicant's own uploads are shown next to them. */
  const toggleDocument = toggleTupadDocument

  const submitReview = handleSubmit(async (values) => {
    const isApproved = values.status === 'Approved'
    await saveApplicantReview({
      orientation_at: isApproved
        ? new Date(`${values.orientationDate}T${values.orientationTime}:00`).toISOString()
        : null,
      orientation_note: isApproved ? normalizeStatusRemarks(values.orientationNote) : null,
      status: values.status,
      monthly_income: parseTupadIncome(values.monthly_income),
      dependent_name: values.dependent_name || null,
      doc_submitted: values.doc_submitted,
      status_remarks: normalizeStatusRemarks(values.remarks),
    })
  })

  onMounted(() => {
    void loadPage()
    void fetchApplicantPlaceOptions(isTownOffice.value)
  })

  return {
    /** Orientation picker: no past days */
    orientationDateMin: todayIso(),
    getRowSwipeActions,
    getRowCard,
    table,
    columns,
    tupadApplicants,
    totalCount: applicantsTotal,
    isPoolEmpty,
    isLoading: isLoadingApplicants,
    errorMessage: applicantsError,
    statusOptions: TUPAD_APPLICANT_STATUSES,
    documentOptions: TUPAD_DOCUMENT_OPTIONS,
    lockedDocument: TUPAD_LOCKED_DOCUMENT,
    municipalityOptions,
    refresh: () => fetchTupadApplicants(),
    reviewingApplicant,
    reviewDocuments,
    isLoadingReviewDocuments,
    isReviewDialogOpen,
    isReviewRemarksRequired,
    isOrientationRequired,
    // bulk actions & delete
    selectedApplicants,
    bulkStatus,
    bulkRemarks,
    bulkRemarksError,
    isBulkRemarksRequired,
    clearSelection,
    applyBulkStatus,
    requestBulkDelete,
    applicantsToDelete,
    isDeleting,
    isDeleteDialogOpen,
    confirmDelete,
    isSubmitting,
    onReviewDialogOpenChange,
    toggleDocument,
    submitReview,
  }
}
