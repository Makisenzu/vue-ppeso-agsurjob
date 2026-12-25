import { computed } from 'vue'
import { useAuthStore } from '@/stores/common/auth'
import { usePesoScope } from '@/composables/peso/usePesoScope'
import { useMunicipalityLogo } from '@/composables/common/useMunicipalityLogo'
import {
  formatAccountAddress,
  formatBirthdate,
  formatGender,
} from '@/helpers/employer/employerAccountHelper'
import { formatDisplayDate } from '@/helpers/common/dateFormatHelper'

/**
 * PESO "Account" page (Provincial, Municipal and Admin): the signed-in staff member's own account (core.profiles),
 * laid out like the employer Account page. Edits go through ProfileEdit; a Municipal PESO's town is locked there.
 */
export function usePesoAccount() {
  const authStore = useAuthStore()
  const { isMunicipal, municipality } = usePesoScope()
  const isAdmin = computed(() => authStore.userRole === 'admin')

  const profile = computed(() => authStore.profile)

  // Same picture as the sidebar (useMunicipalPesoSidebar): the uploaded one, else the town's logo
  const { logoUrl: townLogoUrl } = useMunicipalityLogo(municipality)

  const displayName = computed(() => authStore.displayName)
  const userInitials = computed(() => authStore.userInitials)
  const username = computed(() => authStore.username)
  const email = computed(() => authStore.userEmail)
  const phone = computed(() => profile.value?.contact_number ?? '')
  const location = computed(() => formatAccountAddress(profile.value))
  const joinedDate = computed(() => formatDisplayDate(authStore.user?.created_at))

  const roleLabel = computed(() =>
    isAdmin.value ? 'Admin' : isMunicipal.value ? 'Municipal PESO' : 'Provincial PESO'
  )

  /** Rows of the Account Details card; empty values show as "—" */
  const accountDetails = computed(() => [
    { label: 'Full name', value: displayName.value },
    { label: 'Username', value: username.value ? `@${username.value}` : '' },
    { label: 'Sign-in email', value: email.value },
    { label: 'Contact number', value: phone.value },
    { label: 'Birthdate', value: formatBirthdate(profile.value?.birthdate) },
    { label: 'Gender', value: formatGender(profile.value?.gender) },
    { label: 'Address', value: location.value },
    { label: 'Role', value: roleLabel.value },
  ])

  /** The office this account works for, and what it covers */
  const office = computed(() =>
    isAdmin.value
      ? {
          name: 'System Administration',
          coverage: 'All offices and accounts',
          note: 'Full system access.',
        }
      : isMunicipal.value
      ? {
          name: municipality.value ? `${municipality.value} PESO` : 'Municipal PESO',
          coverage: municipality.value || 'Not set. Ask the system admin.',
          note: 'Set by the system admin.',
        }
      : {
          name: 'Provincial PESO of Agusan del Sur',
          coverage: 'All municipalities of Agusan del Sur',
          note: 'Province-wide access.',
        }
  )

  return {
    displayName,
    userInitials,
    username,
    email,
    phone,
    location,
    joinedDate,
    media: computed(() => authStore.profileMedia),
    profileId: computed(() => profile.value?.id ?? null),
    fallbackAvatarUrl: townLogoUrl,
    accountDetails,
    roleLabel,
    office,
  }
}
