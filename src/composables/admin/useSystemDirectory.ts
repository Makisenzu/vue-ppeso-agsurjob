import { computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { usePagedList } from '@/composables/admin/usePagedList'
import { DIRECTORY_FILTER_DEFAULTS } from '@/helpers/admin/systemDirectoryHelper'
import { ACCOUNT_SORT_OPTIONS, ACCOUNT_STATUS_OPTIONS, formatRoleLabel, formatStatusLabel, getAccountName } from '@/helpers/admin/userAccountsHelper'
import { toSwipeActions } from '@/helpers/peso/provincialPeso/jobFairTableHelper'
import { useSystemDirectoryStore } from '@/stores/admin/systemDirectoryStore'
import type { DirectoryPageQuery, DirectoryProfileRow } from '@/types/admin/systemDirectory'

const PAGE_SIZE = 10
const statusOptions = [{ value: 'all', label: 'All statuses' }, ...ACCOUNT_STATUS_OPTIONS]
const fileOptions = [
  { value: 'all', label: 'With or without files' },
  { value: 'yes', label: 'With files' },
  { value: 'no', label: 'No files' },
]

// Largest place first: picking one narrows, and resets, the ones after it
const PLACE_FILTERS = [
  { key: 'region', all: 'All regions', label: 'Filter by region' },
  { key: 'province', all: 'All provinces', label: 'Filter by province' },
  { key: 'geographic', all: 'All cities / municipalities', label: 'Filter by city or municipality' },
  { key: 'barangay', all: 'All barangays', label: 'Filter by barangay' },
] as const

/** Admin › Directory: one page at a time from core.admin_directory_page (migration 162) */
export function useSystemDirectory() {
  const router = useRouter()
  const store = useSystemDirectoryStore()
  const { records, totalCount, locations, isLoading, errorMessage, filters, page } = storeToRefs(store)

  const currentQuery = (): DirectoryPageQuery => {
    const f = filters.value
    const [sort, direction] = f.sort.split(':')
    const valueOf = (value: string) => (value === 'all' ? '' : value)
    return {
      search: f.search.trim(),
      region: valueOf(f.region),
      province: valueOf(f.province),
      geographic: valueOf(f.geographic),
      barangay: valueOf(f.barangay),
      status: valueOf(f.status),
      hasDocuments: f.files === 'all' ? null : f.files === 'yes',
      sort: sort as DirectoryPageQuery['sort'],
      desc: direction === 'desc',
      pageIndex: page.value - 1,
      pageSize: PAGE_SIZE,
    }
  }

  const { hasFilters, clearFilters } = usePagedList({
    filters,
    page,
    defaults: DIRECTORY_FILTER_DEFAULTS,
    load: () => store.fetchRecords(currentQuery()),
    isEmpty: () => records.value.length === 0,
  })
  onMounted(() => void store.fetchLocations())

  // Options come from every place directory accounts are in, not just the page on screen
  const placeFilters = computed(() =>
    PLACE_FILTERS.map((place, index) => {
      const parents = PLACE_FILTERS.slice(0, index)
      const names = new Set<string>()
      for (const location of locations.value) {
        const inParents = parents.every(({ key }) => filters.value[key] === 'all' || location[key] === filters.value[key])
        const name = location[place.key]?.trim()
        if (inParents && name) names.add(name)
      }
      return {
        key: place.key,
        label: place.label,
        value: filters.value[place.key],
        options: [
          { value: 'all', label: place.all },
          ...[...names].sort((a, b) => a.localeCompare(b)).map((name) => ({ value: name, label: name })),
        ],
      }
    })
  )

  function setPlace(key: (typeof PLACE_FILTERS)[number]['key'], value: unknown) {
    const next = { ...filters.value, [key]: String(value ?? 'all') }
    const index = PLACE_FILTERS.findIndex((place) => place.key === key)
    for (const place of PLACE_FILTERS.slice(index + 1)) next[place.key] = 'all'
    filters.value = next
  }

  const viewRecord = (record: DirectoryProfileRow) => router.push({ name: 'directory-details', params: { id: record.id } })
  const recordName = (record: DirectoryProfileRow) => record.companyDetails?.company_name || getAccountName(record) || 'No name'
  /** The person behind a company account; an applicant's email */
  const recordDetail = (record: DirectoryProfileRow) =>
    record.companyDetails?.company_name ? getAccountName(record) : (record.email ?? '')
  const filesLabel = (record: DirectoryProfileRow) =>
    record.documentCount ? `${record.documentCount} file${record.documentCount === 1 ? '' : 's'}` : 'No files'
  const placeLabel = (record: DirectoryProfileRow) => [record.geographic, record.province].filter(Boolean).join(', ') || '—'
  const getCard = (record: DirectoryProfileRow) => ({
    title: recordName(record),
    subtitle: [formatRoleLabel(record.role), formatStatusLabel(record.status), filesLabel(record)].filter(Boolean).join(' · '),
  })
  const getSwipeActions = (record: DirectoryProfileRow) => toSwipeActions({ onView: () => viewRecord(record) })

  return {
    pageSize: PAGE_SIZE,
    statusOptions,
    fileOptions,
    sortOptions: ACCOUNT_SORT_OPTIONS,
    placeFilters,
    setPlace,
    records,
    totalCount,
    isLoading,
    errorMessage,
    filters,
    page,
    hasFilters,
    clearFilters,
    refresh: store.refreshRecords,
    viewRecord,
    recordName,
    recordDetail,
    filesLabel,
    placeLabel,
    getCard,
    getSwipeActions,
  }
}
