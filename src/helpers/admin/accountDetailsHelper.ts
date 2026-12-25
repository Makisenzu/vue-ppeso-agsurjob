import {
  ACCOUNT_GENDER_OPTIONS,
  formatDate,
  formatDateTime,
  formatRoleLabel,
  getAccountName,
} from '@/helpers/admin/userAccountsHelper'
import type { DetailsSection } from '@/types/admin/details'
import type { ProfileRow } from '@/types/admin/userAccounts'

/** Details shown for any account, on Admin › Accounts and Admin › Directory (its status is edited beside them) */
export function getAccountSections(account: ProfileRow): DetailsSection[] {
  return [
    {
      title: 'Account',
      rows: [
        { label: 'Username', value: account.username },
        { label: 'Email', value: account.email },
        { label: 'Role', value: formatRoleLabel(account.role) },
        { label: 'Registered', value: formatDateTime(account.created_at) },
        { label: 'Last updated', value: account.updated_at ? formatDateTime(account.updated_at) : null },
        { label: 'Last login', value: formatDateTime(account.last_login) },
        { label: 'Profile ID', value: account.id, mono: true, wide: true },
      ],
    },
    {
      title: 'Personal Details',
      rows: [
        { label: 'Full name', value: getAccountName(account) },
        { label: 'Birthdate', value: account.birthdate ? formatDate(account.birthdate) : null },
        { label: 'Gender', value: ACCOUNT_GENDER_OPTIONS.find((option) => option.value === account.gender)?.label ?? account.gender },
        { label: 'Contact number', value: account.contact_number },
        { label: 'Special category', value: [account.is_pwd && 'PWD', account.is_4ps && '4Ps'].filter(Boolean).join(', ') },
        {
          label: 'Address',
          value: [account.barangay, account.geographic, account.province, account.region].filter(Boolean).join(', '),
          wide: true,
        },
      ],
    },
  ]
}
