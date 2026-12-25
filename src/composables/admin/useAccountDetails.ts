import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { getAccountSections } from '@/helpers/admin/accountDetailsHelper'
import { formatRoleLabel, getAccountName } from '@/helpers/admin/userAccountsHelper'
import { useUserAccountsStore } from '@/stores/admin/userAccountsStore'
import { useAuthStore } from '@/stores/common/auth'

/** Admin › Accounts › one account */
export function useAccountDetails() {
  const route = useRoute()
  const router = useRouter()
  const store = useUserAccountsStore()
  const authStore = useAuthStore()
  const { selectedProfile: account, isSubmitting, isDeleting } = storeToRefs(store)

  const isLoading = ref(true)
  watch(
    () => String(route.params.id ?? ''),
    async (id) => {
      if (!id) return
      isLoading.value = true
      await store.loadProfileById(id)
      if (id === route.params.id) isLoading.value = false
    },
    { immediate: true }
  )

  const name = computed(() => (account.value ? getAccountName(account.value) || account.value.email || 'No name' : ''))
  const initials = computed(() => (account.value?.firstname?.[0] ?? '') + (account.value?.lastname?.[0] ?? '') || '?')
  const roleLabel = computed(() => (account.value ? formatRoleLabel(account.value.role) : ''))
  const sections = computed(() => (account.value ? getAccountSections(account.value) : []))

  async function saveStatus(status: string, remarks: string | null) {
    if (account.value) await store.updateAccountStatus(account.value.id, status, remarks)
  }

  // Admins can't delete their own account (also refused by admin_delete_account)
  const canDelete = computed(() => !!account.value && account.value.id !== authStore.user?.id)
  const isDeleteOpen = ref(false)
  async function deleteAccount() {
    if (!account.value || !(await store.deleteAccount(account.value))) return
    isDeleteOpen.value = false
    await router.replace({ name: 'accounts' })
  }

  return {
    account,
    isLoading,
    isSubmitting,
    name,
    initials,
    roleLabel,
    sections,
    saveStatus,
    canDelete,
    isDeleteOpen,
    isDeleting,
    deleteAccount,
    remindHoldToDelete: store.remindHoldToDelete,
  }
}
