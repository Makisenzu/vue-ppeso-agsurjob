import { computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useDebounceFn } from '@vueuse/core'
import { FileSearch, Pencil, Printer } from '@lucide/vue'
import type { SwipeAction } from '@/components/SwipeRow.vue'
import { getCompanyStatusLabel, getReviewStatusBadgeClass } from '@/helpers/common/companyRequirementHelper'
import {
  formatRegisteredDate,
  getCompanyLocation,
  getCompanyPageRoute,
  getRegisteredCompanyRoutes,
} from '@/helpers/peso/provincialPeso/registeredCompanyHelper'
import { useAuthStore } from '@/stores/common/auth'
import { COMPANY_PAGE_SIZE, useRegisteredCompanyStore } from '@/stores/peso/provincialPeso/registeredCompanyStore'
import type { SwipeCard } from '@/types/common/swipeCard'
import type { CompanyDirectoryRow } from '@/types/peso/provincialPeso/registeredCompany'

const STATUS_OPTIONS = [
  { value: 'ALL', label: 'All Statuses' },
  ...(['pending', 'approved', 'rejected'] as const).map((value) => ({ value, label: getCompanyStatusLabel(value) })),
]

/**
 * Companies list: every company for Provincial PESO and admin, by municipality; for a Municipal PESO the ones
 * located in its town, registered through its link or entered by it (migration 184). Searched, sorted and paged in the database.
 */
export function useRegisteredCompanies() {
  const store = useRegisteredCompanyStore()
  const { search, municipality, status, sort, page, companies, total, towns, isLoading, errorMessage } = storeToRefs(store)
  const router = useRouter()
  const authStore = useAuthStore()
  const routes = computed(() => getRegisteredCompanyRoutes(authStore.userRole))

  // ─── List ───
  const municipalityOptions = computed(() => [
    { value: 'ALL', label: 'All Municipalities' },
    ...towns.value.map((row) => ({ value: row.town_key, label: `${row.town} (${row.companies.toLocaleString()})` })),
  ])

  /** Page 1 of the new search; the page watcher loads it when the page changes */
  const reloadFromStart = () => {
    if (page.value === 1) void store.loadCompanies()
    else page.value = 1
  }
  watch(search, useDebounceFn(reloadFromStart, 300))
  watch([municipality, status, sort], reloadFromStart)
  watch(page, () => void store.loadCompanies())

  function refresh() {
    void store.loadCompanies()
    void store.loadTowns()
  }
  onMounted(refresh)

  const toggleNameSort = () => (sort.value = sort.value === 'name' ? 'name_desc' : 'name')
  const toggleDateSort = () => (sort.value = sort.value === 'newest' ? 'oldest' : 'newest')

  // ─── Rows ───
  const rowKey = (row: CompanyDirectoryRow) => row.establishment_id ?? row.company_id ?? row.business_name
  /** An account has a profile and documents to review; a company without one has only its Form 2 */
  const isAccount = (row: CompanyDirectoryRow) => !!row.company_id
  const openCompany = (row: CompanyDirectoryRow) => void router.push(getCompanyPageRoute(authStore.userRole, row))

  const canPrintForm2 = (row: CompanyDirectoryRow) => !!routes.value.form2 && !!row.establishment_id
  const openForm2 = (row: CompanyDirectoryRow) => {
    if (!routes.value.form2 || !row.establishment_id) return
    void router.push({ name: routes.value.form2.generate, query: { employers: row.establishment_id, from: 'companies' } })
  }

  /** Mobile card: company name, then one line of key details */
  const getRowCard = (row: CompanyDirectoryRow): SwipeCard => ({
    title: row.business_name,
    subtitle: [getCompanyLocation(row), getCompanyStatusLabel(row.status), formatRegisteredDate(row.registered_at)]
      .filter(Boolean)
      .join(' · '),
  })
  const getRowSwipeActions = (row: CompanyDirectoryRow): SwipeAction[] => [
    isAccount(row)
      ? { id: 'review', label: 'Review', icon: FileSearch, onSelect: () => openCompany(row) }
      : { id: 'edit', label: 'Edit', icon: Pencil, onSelect: () => openCompany(row) },
    ...(canPrintForm2(row) ? [{ id: 'form2', label: 'Form 2', icon: Printer, onSelect: () => openForm2(row) }] : []),
  ]

  return {
    // List
    search,
    municipality,
    municipalityOptions,
    status,
    statusOptions: STATUS_OPTIONS,
    sort,
    toggleNameSort,
    toggleDateSort,
    page,
    pageSize: COMPANY_PAGE_SIZE,
    companies,
    total,
    isLoading,
    errorMessage,
    refresh,
    isFiltered: computed(() => !!search.value.trim() || municipality.value !== 'ALL' || status.value !== 'ALL'),
    // Rows
    rowKey,
    isAccount,
    openCompany,
    canPrintForm2,
    openForm2,
    getRowCard,
    getRowSwipeActions,
    getLocation: (row: CompanyDirectoryRow) => getCompanyLocation(row) || '—',
    formatDate: formatRegisteredDate,
    getStatusLabel: (row: CompanyDirectoryRow) => getCompanyStatusLabel(row.status),
    getStatusBadge: (row: CompanyDirectoryRow) => getReviewStatusBadgeClass(row.status),
    /** The admin's tables show statuses as plain text; the PESO offices keep the badge */
    isPlainStatus: computed(() => authStore.userRole === 'admin'),
    // Pages
    addRoute: computed(() => ({ name: routes.value.add })),
    linksRoute: computed(() => (routes.value.links ? { name: routes.value.links.list } : null)),
    form2Route: computed(() => (routes.value.form2 ? { name: routes.value.form2.list } : null)),
  }
}
