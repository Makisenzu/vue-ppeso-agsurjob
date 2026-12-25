import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { AccountListFilters, AccountPageQuery, ProfileRow, CreateAccountPayload } from '@/types/admin/userAccounts'
import { ACCOUNT_FILTER_DEFAULTS } from '@/helpers/admin/userAccountsHelper'
import { userAccountService } from '@/services/admin/userAccountService'
import { useToastAlert } from '@/composables/common/useToastAlert'

const DEFAULT_ACCOUNT_QUERY: AccountPageQuery = {
  search: '',
  role: '',
  status: '',
  sort: 'created_at',
  desc: true,
  pageIndex: 0,
  pageSize: 10,
}

export const useUserAccountsStore = defineStore('userAccounts', () => {
  const toastAlert = useToastAlert()

  // Only the page on screen; totalCount (all accounts matching the filters) comes from the database
  const profiles = ref<ProfileRow[]>([])
  const totalCount = ref<number>(0)
  const isLoading = ref<boolean>(false)
  const isSubmitting = ref<boolean>(false)
  const errorMessage = ref<string | null>(null)

  const selectedProfile = ref<ProfileRow | null>(null)
  const isSavingPhoto = ref<boolean>(false)

  // Kept here so coming back from an account's page shows the same list
  const filters = ref<AccountListFilters>({ ...ACCOUNT_FILTER_DEFAULTS })
  const page = ref(1)

  let lastQuery: AccountPageQuery = { ...DEFAULT_ACCOUNT_QUERY }
  // Incremented per fetch so a slow response for an old page/filter can't overwrite a newer one
  let fetchSequence = 0
  let selectSequence = 0

  /** Loads one page of accounts (the last query again when none is given). silent: no loading row. */
  const fetchProfiles = async (query: AccountPageQuery = lastQuery, silent = false) => {
    lastQuery = { ...query }
    const sequence = ++fetchSequence
    errorMessage.value = null
    if (!silent) isLoading.value = true

    try {
      const result = await userAccountService.fetchAccountPage(lastQuery)
      if (sequence !== fetchSequence) return
      profiles.value = result.rows
      totalCount.value = result.total
    } catch (err: any) {
      if (sequence !== fetchSequence) return
      const msg = err.message || 'Failed to load user account profiles.'
      errorMessage.value = msg
      toastAlert.error('Error Loading Profiles', msg)
    } finally {
      if (sequence === fetchSequence) isLoading.value = false
    }
  }

  const refreshProfiles = async () => {
    await fetchProfiles(lastQuery)
    if (!errorMessage.value) toastAlert.success('Data Refreshed', 'User accounts data has been refreshed.')
  }

  /** Re-reads the page on screen after an account is added or removed (totals and page contents shift) */
  const resyncPage = () => {
    void fetchProfiles(lastQuery, true)
  }

  /** One account by id: from the page on screen, else read on its own (its page opened by URL) */
  const loadProfileById = async (profileId: string): Promise<void> => {
    const sequence = ++selectSequence
    selectedProfile.value = profiles.value.find((p) => p.id === profileId) ?? null
    if (selectedProfile.value) return
    try {
      const profile = await userAccountService.fetchAccountById(profileId)
      if (sequence === selectSequence) selectedProfile.value = profile
    } catch (err: any) {
      toastAlert.error('Error Loading Account', err.message || 'Failed to load the account.')
    }
  }

  const updateAccountStatus = async (profileId: string, newStatus: string, remarks?: string | null) => {
    isSubmitting.value = true
    errorMessage.value = null
    try {
      const updated = await userAccountService.updateProfileStatus(profileId, newStatus, remarks)
      // Update local state reactive array with a fresh array reference so Vue & TanStack Table update instantly
      profiles.value = profiles.value.map((p) =>
        p.id === profileId ? { ...p, ...updated, status: updated.status } : p
      )

      if (selectedProfile.value?.id === profileId) {
        selectedProfile.value = {
          ...selectedProfile.value,
          ...updated,
          status: updated.status,
        }
      }
      toastAlert.success('Account Status Updated', `Status successfully changed to ${newStatus}.`)
    } catch (err: any) {
      const msg = err.message || 'Failed to update account status.'
      errorMessage.value = msg
      toastAlert.error('Update Failed', msg)
      throw err
    } finally {
      isSubmitting.value = false
    }
  }

  // ─── Profile picture (admin) ───
  const applyAvatarUrl = (profileId: string, avatarUrl: string | null) => {
    profiles.value = profiles.value.map((p) => (p.id === profileId ? { ...p, avatarUrl } : p))
    if (selectedProfile.value?.id === profileId) {
      selectedProfile.value = { ...selectedProfile.value, avatarUrl }
    }
  }

  const setAccountPhoto = async (profileId: string, file: File) => {
    isSavingPhoto.value = true
    try {
      applyAvatarUrl(profileId, await userAccountService.setAccountPhoto(profileId, file))
      toastAlert.success('Profile Picture Updated', 'The new picture is saved.')
    } catch (err: any) {
      toastAlert.error('Upload Failed', err.message || 'Failed to save the profile picture.')
    } finally {
      isSavingPhoto.value = false
    }
  }

  const clearAccountPhoto = async (profileId: string) => {
    isSavingPhoto.value = true
    try {
      await userAccountService.clearAccountPhoto(profileId)
      applyAvatarUrl(profileId, null)
      toastAlert.success('Profile Picture Removed', 'The account shows its default picture again.')
    } catch (err: any) {
      toastAlert.error('Remove Failed', err.message || 'Failed to remove the profile picture.')
    } finally {
      isSavingPhoto.value = false
    }
  }

  const createAccount = async (payload: CreateAccountPayload) => {
    isSubmitting.value = true
    errorMessage.value = null
    try {
      const newProfile = await userAccountService.createProfile(payload)
      // Prepend newly created profile directly into the local state array
      profiles.value = [newProfile, ...profiles.value]
      totalCount.value += 1
      resyncPage()
      toastAlert.success('Account Created', `Account for ${payload.firstname} ${payload.lastname} created successfully.`)
      return newProfile
    } catch (err: any) {
      const msg = err.message || 'Failed to create user account.'
      errorMessage.value = msg
      toastAlert.error('Creation Failed', msg)
      throw err
    } finally {
      isSubmitting.value = false
    }
  }

  // ─── Delete account ───
  const isDeleting = ref(false)

  /** A tap on the hold-to-delete button: say how to confirm */
  const remindHoldToDelete = () => {
    toastAlert.info('Keep holding', 'Press and hold the button to delete this account.')
  }

  const deleteAccount = async (target: ProfileRow): Promise<boolean> => {
    isDeleting.value = true
    try {
      const { filesLeft } = await userAccountService.deleteAccount(target.id)
      profiles.value = profiles.value.filter((p) => p.id !== target.id)
      totalCount.value = Math.max(totalCount.value - 1, 0)
      resyncPage()
      if (selectedProfile.value?.id === target.id) {
        selectedProfile.value = null
      }
      const name = [target.firstname, target.lastname].filter(Boolean).join(' ') || target.email || 'The account'
      toastAlert.success('Account Deleted', `${name} and all its data have been deleted.`)
      if (filesLeft) toastAlert.info('Some files remain', 'A few uploaded files could not be removed from storage.')
      return true
    } catch (err: any) {
      toastAlert.error('Delete Failed', err.message || 'Failed to delete the account.')
      return false
    } finally {
      isDeleting.value = false
    }
  }

  const copyId = (id: string) => {
    navigator.clipboard.writeText(id)
    toastAlert.info('Copied to Clipboard', 'User ID copied to clipboard.')
  }

  return {
    profiles,
    totalCount,
    isLoading,
    isSubmitting,
    errorMessage,
    selectedProfile,
    isSavingPhoto,
    filters,
    page,
    loadProfileById,
    setAccountPhoto,
    clearAccountPhoto,
    fetchProfiles,
    refreshProfiles,
    updateAccountStatus,
    createAccount,
    isDeleting,
    deleteAccount,
    remindHoldToDelete,
    copyId,
  }
})
