import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { AccountPageQuery, ProfileRow, CreateAccountPayload } from '@/types/admin/userAccounts'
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
  const isDetailsOpen = ref<boolean>(false)
  const isAddAccountOpen = ref<boolean>(false)
  const isEditStatusOpen = ref<boolean>(false)
  const isSavingPhoto = ref<boolean>(false)

  let lastQuery: AccountPageQuery = { ...DEFAULT_ACCOUNT_QUERY }
  // Incremented per fetch so a slow response for an old page/filter can't overwrite a newer one
  let fetchSequence = 0

  /** Loads one page of accounts (the last query again when none is given). silent: no loading row. */
  const fetchProfiles = async (query: AccountPageQuery = lastQuery, silent = false) => {
    lastQuery = { ...query }
    const sequence = ++fetchSequence
    errorMessage.value = null
    if (!silent) isLoading.value = true

    try {
      const page = await userAccountService.fetchAccountPage(lastQuery)
      if (sequence !== fetchSequence) return
      profiles.value = page.rows
      totalCount.value = page.total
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

  const openProfileDetails = (profile: ProfileRow) => {
    selectedProfile.value = profile
    isDetailsOpen.value = true
  }

  const closeProfileDetails = () => {
    isDetailsOpen.value = false
  }

  const openAddAccountSheet = () => {
    isAddAccountOpen.value = true
  }

  const closeAddAccountSheet = () => {
    isAddAccountOpen.value = false
  }

  const openEditStatusModal = (profile: ProfileRow) => {
    selectedProfile.value = profile
    isEditStatusOpen.value = true
  }

  const closeEditStatusModal = () => {
    isEditStatusOpen.value = false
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

      // Invalidate cached list so revisit/load stays fresh after mutation
      // (service also removes the cache key after successful writes)
      if (selectedProfile.value?.id === profileId) {
        selectedProfile.value = {
          ...selectedProfile.value,
          ...updated,
          status: updated.status,
        }
      }
      closeEditStatusModal()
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
      closeAddAccountSheet()
      // Prepend newly created profile directly into the local state array
      profiles.value = [newProfile, ...profiles.value]
      totalCount.value += 1
      resyncPage()
      toastAlert.success('Account Created', `Account for ${payload.firstname} ${payload.lastname} created successfully.`)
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
  /** Account waiting for the admin to confirm its deletion */
  const accountToDelete = ref<ProfileRow | null>(null)
  const isDeleting = ref(false)

  const requestDeleteAccount = (profile: ProfileRow) => {
    accountToDelete.value = profile
  }

  const cancelDeleteAccount = () => {
    if (!isDeleting.value) accountToDelete.value = null
  }

  /** A tap on the hold-to-delete button: say how to confirm */
  const remindHoldToDelete = () => {
    toastAlert.info('Keep holding', 'Press and hold the button to delete this account.')
  }

  const deleteAccount = async (): Promise<boolean> => {
    const target = accountToDelete.value
    if (!target) return false
    isDeleting.value = true
    try {
      const { filesLeft } = await userAccountService.deleteAccount(target.id)
      profiles.value = profiles.value.filter((p) => p.id !== target.id)
      totalCount.value = Math.max(totalCount.value - 1, 0)
      resyncPage()
      if (selectedProfile.value?.id === target.id) {
        selectedProfile.value = null
        isDetailsOpen.value = false
        isEditStatusOpen.value = false
      }
      accountToDelete.value = null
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
    isDetailsOpen,
    isAddAccountOpen,
    isEditStatusOpen,
    isSavingPhoto,
    setAccountPhoto,
    clearAccountPhoto,
    fetchProfiles,
    refreshProfiles,
    openProfileDetails,
    closeProfileDetails,
    openAddAccountSheet,
    closeAddAccountSheet,
    openEditStatusModal,
    closeEditStatusModal,
    updateAccountStatus,
    createAccount,
    accountToDelete,
    isDeleting,
    requestDeleteAccount,
    cancelDeleteAccount,
    deleteAccount,
    remindHoldToDelete,
    copyId,
  }
})
