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

/** A PESO account is an office's, not a person's: verified on creation, no personal details asked */
export const isPesoRole = (role: string | null | undefined): boolean => role === 'municipal_peso' || role === 'provincial_peso'

/**
 * Sign-in details of a PESO office, from its town (Municipal PESO) or province (Provincial PESO):
 * "City of Bayugan" → bayugancitypeso@peso.ph, @bayugancitypeso, "City of Bayugan" "PESO".
 */
export function getPesoOfficeAccount(place: string) {
  const name = place.replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim()
  const slug = name
    .replace(/^city of (.+)$/i, '$1 city')
    .normalize('NFD')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
  const username = `${slug}peso`
  return { email: `${username}@peso.ph`, username, firstname: name, lastname: 'PESO' }
}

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
