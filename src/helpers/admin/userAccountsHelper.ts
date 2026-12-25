import { formatDisplayDate, formatDisplayDateTime } from '@/helpers/common/dateFormatHelper'
import type { AccountListFilters } from '@/types/admin/userAccounts'

export const ACCOUNT_ROLE_OPTIONS = [
  { value: 'applicant', label: 'Applicant' },
  { value: 'company_owner', label: 'Company Owner' },
  { value: 'company_member', label: 'Company Member' },
  { value: 'municipal_peso', label: 'Municipal PESO' },
  { value: 'provincial_peso', label: 'Provincial PESO' },
  { value: 'dole', label: 'DOLE' },
  { value: 'admin', label: 'Admin' },
] as const

export const ACCOUNT_STATUS_OPTIONS = [
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
] as const

export const ACCOUNT_GENDER_OPTIONS = [
  { value: 'woman', label: 'Woman' },
  { value: 'man', label: 'Man' },
  { value: 'non_binary', label: 'Non-binary' },
  { value: 'prefer_not_to_say', label: 'Prefer not to say' },
  { value: 'different_identity', label: 'Different identity' },
] as const

export const ACCOUNT_FILTER_DEFAULTS: AccountListFilters = { search: '', role: 'all', status: 'all', sort: 'created_at:desc' }

export const ACCOUNT_SORT_OPTIONS = [
  { value: 'created_at:desc', label: 'Newest first' },
  { value: 'created_at:asc', label: 'Oldest first' },
  { value: 'firstname:asc', label: 'Name A–Z' },
  { value: 'firstname:desc', label: 'Name Z–A' },
] as const

export const getAccountName = (account: {
  firstname?: string | null
  middlename?: string | null
  lastname?: string | null
}): string => [account.firstname, account.middlename, account.lastname].filter(Boolean).join(' ')

export const formatDate = (dateString: string | null): string => {
  return formatDisplayDate(dateString, dateString || 'N/A')
}

export const formatDateTime = (dateString: string | null): string => {
  return formatDisplayDateTime(dateString, dateString || 'Never')
}

export const getRoleBadgeClass = (role: string | null): string => {
  switch (role) {
    case 'provincial_peso':
      return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-400 dark:border-amber-800'
    case 'municipal_peso':
      return 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/50 dark:text-orange-400 dark:border-orange-800'
    case 'dole':
      return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-400 dark:border-rose-800'
    case 'admin':
      return 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-400 dark:border-red-800'
    case 'company_owner':
    case 'company_member':
      return 'bg-green-50 text-green-700 border-green-200 dark:bg-green-950/50 dark:text-green-400 dark:border-green-800'
    case 'applicant':
      return 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-400 dark:border-blue-800'
    default:
      return 'bg-gray-50 text-gray-700 border-gray-200 dark:bg-gray-950/50 dark:text-gray-400 dark:border-gray-800'
  }
}

export const formatStatusLabel = (status: string | null): string =>
  status ? status.charAt(0).toUpperCase() + status.slice(1) : 'Unknown'

export const formatRoleLabel = (role: string | null): string => {
  if (!role) return 'Unassigned'
  const known = ACCOUNT_ROLE_OPTIONS.find((option) => option.value === role)
  if (known) return known.label
  return role
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}
