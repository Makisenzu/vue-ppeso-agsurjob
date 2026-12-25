import { useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { usePagedList } from '@/composables/admin/usePagedList'
import {
  ACCOUNT_FILTER_DEFAULTS,
  ACCOUNT_ROLE_OPTIONS,
  ACCOUNT_SORT_OPTIONS,
  ACCOUNT_STATUS_OPTIONS,
  formatRoleLabel,
  formatStatusLabel,
  getAccountName,
} from '@/helpers/admin/userAccountsHelper'
import { toSwipeActions } from '@/helpers/peso/provincialPeso/jobFairTableHelper'
import { useUserAccountsStore } from '@/stores/admin/userAccountsStore'
import type { AccountPageQuery, ProfileRow } from '@/types/admin/userAccounts'

const PAGE_SIZE = 10
const roleOptions = [{ value: 'all', label: 'All roles' }, ...ACCOUNT_ROLE_OPTIONS]
const statusOptions = [{ value: 'all', label: 'All statuses' }, ...ACCOUNT_STATUS_OPTIONS]

/** Admin › Accounts: one page at a time from core.admin_list_accounts (migration 161) */
export function useUserAccounts() {
  const route = useRoute()
  const router = useRouter()
  const store = useUserAccountsStore()
  const { profiles, totalCount, isLoading, errorMessage, filters, page } = storeToRefs(store)

  // The dashboard's "Pending accounts" card opens the list already filtered (?status=pending)
  const linkedStatus = String(route.query.status ?? '')
  if (ACCOUNT_STATUS_OPTIONS.some((option) => option.value === linkedStatus)) {
    filters.value = { ...ACCOUNT_FILTER_DEFAULTS, status: linkedStatus }
    page.value = 1
  }

  const currentQuery = (): AccountPageQuery => {
    const [sort, direction] = filters.value.sort.split(':')
    return {
      search: filters.value.search.trim(),
      role: filters.value.role === 'all' ? '' : filters.value.role,
      status: filters.value.status === 'all' ? '' : filters.value.status,
      sort: sort as AccountPageQuery['sort'],
      desc: direction === 'desc',
      pageIndex: page.value - 1,
      pageSize: PAGE_SIZE,
    }
  }

  const { hasFilters, clearFilters } = usePagedList({
    filters,
    page,
    defaults: ACCOUNT_FILTER_DEFAULTS,
    load: () => store.fetchProfiles(currentQuery()),
    isEmpty: () => profiles.value.length === 0,
  })

  const viewAccount = (account: ProfileRow) => router.push({ name: 'account-details', params: { id: account.id } })
  const accountName = (account: ProfileRow) => getAccountName(account) || account.email || 'No name'
  const getCard = (account: ProfileRow) => ({
    title: accountName(account),
    subtitle: [formatRoleLabel(account.role), formatStatusLabel(account.status), account.geographic].filter(Boolean).join(' · '),
  })
  const getSwipeActions = (account: ProfileRow) => toSwipeActions({ onView: () => viewAccount(account) })

  return {
    pageSize: PAGE_SIZE,
    roleOptions,
    statusOptions,
    sortOptions: ACCOUNT_SORT_OPTIONS,
    profiles,
    totalCount,
    isLoading,
    errorMessage,
    filters,
    page,
    hasFilters,
    clearFilters,
    refresh: store.refreshProfiles,
    viewAccount,
    accountName,
    getCard,
    getSwipeActions,
  }
}
