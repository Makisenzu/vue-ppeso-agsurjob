import { computed, h, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute, useRouter } from 'vue-router'
import type { ColumnDef, ColumnFiltersState, SortingState } from '@tanstack/vue-table'
import {
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useVueTable,
} from '@tanstack/vue-table'

import { valueUpdater } from '@/components/ui/table/utils'
import { Badge } from '@/components/ui/badge'
import { useJobFairParticipantStore } from '@/stores/peso/provincialPeso/jobFairParticipantStore'
import { useJobFairAttendeeStore } from '@/stores/peso/provincialPeso/jobFairAttendeeStore'
import { useHotsStore } from '@/stores/peso/provincialPeso/hotsStore'
import {
  formatJobFairScheduleInWords,
  getJobFairStatusBadgeClass,
  getParticipantStatusBadgeClass,
  toJobFairSection,
  type JobFairSection,
} from '@/helpers/peso/provincialPeso/jobFairHelper'
import { renderRowActions, toSwipeActions, type RowActionHandlers } from '@/helpers/peso/provincialPeso/jobFairTableHelper'
import type { SwipeCard } from '@/types/common/swipeCard'
import { hasValidCoordinates } from '@/helpers/common/mapboxHelpers'
import { EMPLOYER_CATEGORIES, type JobFairParticipantWithCount } from '@/types/peso/provincialPeso/jobFair'
import { usePesoScope } from '@/composables/peso/usePesoScope'
import { useJobFairAccess } from '@/composables/peso/provincialPeso/useJobFairAccess'
import { leftAligned } from '@/helpers/common/tableAlignHelper'

export function useJobFairParticipants() {
  const { pesoRoute } = usePesoScope()
  const { canManageJobFair, jobFairOwner } = useJobFairAccess()
  const route = useRoute()
  const router = useRouter()
  const store = useJobFairParticipantStore()
  const { jobFair, participants, isLoading, errorMessage, isDeleting, participantToDelete } = storeToRefs(store)
  const { loadJobFair, requestDelete, cancelDelete, deleteParticipant } = store

  const jobFairId = computed(() => String(route.params.jobFairId ?? ''))

  /** Employers, attendees and hires share one spot on the page; the tab bar switches between them */
  const sectionTabs: { value: JobFairSection; label: string }[] = [
    { value: 'employers', label: 'Employers' },
    { value: 'attendees', label: 'Attendees' },
    { value: 'hots', label: 'Hired on the Spot' },
  ]
  /** Kept in `?tab=` so the add / edit pages return to the tab they came from */
  const activeSection = computed<JobFairSection>({
    get: () => toJobFairSection(route.query.tab),
    set: (section) => {
      const query = { ...route.query }
      if (section === 'employers') delete query.tab
      else query.tab = section
      void router.replace({ query })
    },
  })

  const jobFairSchedule = computed(() =>
    jobFair.value ? formatJobFairScheduleInWords(jobFair.value.start_date, jobFair.value.end_date) : ''
  )
  const jobFairStatusClass = computed(() => getJobFairStatusBadgeClass(jobFair.value?.status))
  const hasMapLocation = computed(() => hasValidCoordinates(jobFair.value?.latitude, jobFair.value?.longitude))
  const totalVacancies = computed(() =>
    participants.value.reduce((sum, p) => sum + (p.job_fair_vacancies?.[0]?.count ?? 0), 0)
  )

  // Attendees and hires load in their own tabs; the header only reads their counts
  const { attendeesCount } = storeToRefs(useJobFairAttendeeStore())
  const { hiresCount } = storeToRefs(useHotsStore())
  /** Headline numbers under the job fair title */
  const jobFairStats = computed(() => [
    { label: 'Employers', value: participants.value.length },
    { label: 'Vacancies', value: totalVacancies.value },
    { label: 'Attendees', value: attendeesCount.value },
    { label: 'Hired on the Spot', value: hiresCount.value },
  ])

  const viewVacancies = (row: JobFairParticipantWithCount) =>
    router.push({
      name: pesoRoute('provincial-peso-job-fair-participant-vacancies'),
      params: { jobFairId: jobFairId.value, participantId: row.id },
    })

  const sorting = ref<SortingState>([{ id: 'business_name', desc: false }])
  const columnFilters = ref<ColumnFiltersState>([])

  const openAddEmployer = () =>
    router.push({ name: pesoRoute('provincial-peso-job-fair-employer-new'), params: { jobFairId: jobFairId.value } })

  // Shared by the desktop action buttons and the mobile swipe actions (DESIGN.md 13.2)
  const getRowActionHandlers = (row: JobFairParticipantWithCount): RowActionHandlers => ({
    onView: () => viewVacancies(row),
    viewLabel: 'View vacancies',
    ...(canManageJobFair.value
      ? {
          onEdit: () =>
            router.push({
              name: pesoRoute('provincial-peso-job-fair-employer-edit'),
              params: { jobFairId: jobFairId.value, participantId: row.id },
            }),
          onDelete: () => requestDelete(row),
        }
      : {}),
  })
  const getRowSwipeActions = (row: JobFairParticipantWithCount) => toSwipeActions(getRowActionHandlers(row))

  /** Mobile card: main name, then one line of key details */
  const getRowCard = (row: JobFairParticipantWithCount): SwipeCard => ({
    title: row.business_name,
    subtitle: [row.employer_category, row.city_municipality, row.status].filter(Boolean).join(' · '),
  })

  const columns: ColumnDef<JobFairParticipantWithCount>[] = [
    {
      accessorKey: 'business_name',
      header: leftAligned('Employer'),
      cell: ({ row }) =>
        h('div', { class: 'text-left min-w-[200px] space-y-0.5' }, [
          h(
            'button',
            {
              type: 'button',
              class: 'text-left font-medium hover:text-primary hover:underline',
              onClick: () => viewVacancies(row.original),
            },
            row.original.business_name
          ),
          row.original.trade_name || row.original.acronym
            ? h(
                'div',
                { class: 'text-xs text-muted-foreground' },
                [row.original.trade_name, row.original.acronym && `(${row.original.acronym})`].filter(Boolean).join(' ')
              )
            : null,
        ]),
    },
    {
      accessorKey: 'employer_category',
      header: 'Category',
      filterFn: 'equalsString',
      cell: ({ row }) => {
        const type = row.original.public_employer_type ?? row.original.private_employer_type
        return h('div', { class: 'space-y-0.5' }, [
          h(Badge, { variant: 'outline' }, () => row.original.employer_category),
          type ? h('div', { class: 'text-xs text-muted-foreground' }, type) : null,
        ])
      },
    },
    {
      accessorKey: 'contact_person_name',
      header: 'Contact',
      enableSorting: false,
      cell: ({ row }) =>
        h('div', { class: 'min-w-[160px] space-y-0.5 text-sm' }, [
          h('div', row.original.contact_person_name || '—'),
          h(
            'div',
            { class: 'text-xs text-muted-foreground' },
            row.original.mobile_number || row.original.email_address || row.original.telephone_number || ''
          ),
        ]),
    },
    {
      accessorKey: 'city_municipality',
      header: 'Location',
      cell: ({ row }) =>
        h(
          'div',
          { class: 'max-w-[200px] truncate text-sm' },
          [row.original.city_municipality, row.original.province].filter(Boolean).join(', ') || '—'
        ),
    },
    {
      id: 'vacancies',
      accessorFn: (row) => row.job_fair_vacancies?.[0]?.count ?? 0,
      header: 'Vacancies',
      cell: ({ getValue }) => h('div', { class: 'text-center text-sm font-medium tabular-nums' }, String(getValue())),
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) =>
        row.original.status
          ? h(
              Badge,
              { variant: 'outline', class: getParticipantStatusBadgeClass(row.original.status) },
              () => row.original.status
            )
          : h('span', { class: 'text-sm text-muted-foreground' }, '—'),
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
      return participants.value
    },
    columns,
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
    },
  })

  const refreshParticipants = () => {
    if (jobFairId.value) void loadJobFair(jobFairId.value)
  }

  const isDeleteDialogOpen = computed({
    get: () => participantToDelete.value !== null,
    set: (open: boolean) => {
      if (!open) cancelDelete()
    },
  })

  watch(jobFairId, refreshParticipants, { immediate: true })

  return {
    canManageJobFair,
    jobFairOwner,
    jobFairStats,
    sectionTabs,
    activeSection,
    getRowSwipeActions,
    getRowCard,
    table,
    columns,
    jobFair,
    participants,
    isLoading,
    errorMessage,
    isDeleting,
    participantToDelete,
    isDeleteDialogOpen,
    jobFairSchedule,
    jobFairStatusClass,
    hasMapLocation,
    totalVacancies,
    categoryOptions: EMPLOYER_CATEGORIES,
    refreshParticipants,
    openAddEmployer,
    confirmDelete: deleteParticipant,
  }
}
