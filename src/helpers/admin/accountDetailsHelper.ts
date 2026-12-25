import { getStatusBadgeClass } from '@/helpers/admin/systemDirectoryHelper'
import {
  ACCOUNT_GENDER_OPTIONS,
  formatDate,
  formatDateTime,
  formatRoleLabel,
  getAccountName,
  getRoleBadgeClass,
} from '@/helpers/admin/userAccountsHelper'
import type { DetailsRow } from '@/types/admin/details'
import type { ProfileRow } from '@/types/admin/userAccounts'

/** Cards shown for any account, on Admin › Accounts and Admin › Directory */
export function getAccountCards(account: ProfileRow): { title: string; rows: DetailsRow[] }[] {
  const gender = ACCOUNT_GENDER_OPTIONS.find((option) => option.value === account.gender)?.label ?? account.gender
  const categories = [account.is_pwd && 'PWD', account.is_4ps && '4Ps'].filter(Boolean).join(', ')

  return [
    {
      title: 'Account',
      rows: [
        { label: 'Full name', value: getAccountName(account) },
        { label: 'Username', value: account.username },
        { label: 'Email', value: account.email },
        { label: 'Role', value: formatRoleLabel(account.role), badgeClass: getRoleBadgeClass(account.role) },
        { label: 'Status', value: account.status, badgeClass: getStatusBadgeClass(account.status) },
        { label: 'Last login', value: formatDateTime(account.last_login) },
      ],
    },
    {
      title: 'Personal Details',
      rows: [
        { label: 'Birthdate', value: account.birthdate ? formatDate(account.birthdate) : null },
        { label: 'Gender', value: gender },
        { label: 'Contact number', value: account.contact_number },
        { label: 'Special category', value: categories },
      ],
    },
    {
      title: 'Address',
      rows: [
        { label: 'Region', value: account.region },
        { label: 'Province', value: account.province },
        { label: 'City / Municipality', value: account.geographic },
        { label: 'Barangay', value: account.barangay },
      ],
    },
    {
      title: 'Record',
      rows: [
        { label: 'Registered', value: formatDateTime(account.created_at) },
        { label: 'Last updated', value: account.updated_at ? formatDateTime(account.updated_at) : null },
        { label: 'Profile ID', value: account.id, mono: true, wide: true },
      ],
    },
  ]
}
