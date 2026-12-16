import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { authService } from '@/services/common/authService'
import { clearUserScopedCache } from '@/helpers/common/persistentCache'
import { useAuthStore } from '@/stores/common/auth'
import { toast } from 'sonner'
import { storeToRefs } from 'pinia'

export function useAuth() {
  const router = useRouter()
  const authStore = useAuthStore()

  let displayName; let userInitials; let userEmail; let isVerified; let username; let isInitialized;
  try {
    const refs = storeToRefs(authStore)
    displayName = refs.displayName
    userInitials = refs.userInitials
    userEmail = refs.userEmail
    isVerified = refs.isVerified
    username = refs.username
    isInitialized = refs.isInitialized
  } catch (err) {
    displayName = computed(() => 'User')
    userInitials = computed(() => 'U')
    userEmail = computed(() => '')
    isVerified = computed(() => false)
    username = computed(() => '')
    isInitialized = computed(() => true)
  }

  // Show skeleton only until the initial auth bootstrap completes.
  // Background token refreshes should not remount the shell.
  const isLoading = computed(() => !isInitialized.value)
  const profileUsername = computed(() => username.value || '')

  const handleSignOut = async () => {
    // Keeps the shell's name and verified badge as they are until the login page loads,
    // instead of flashing the signed-out fallbacks ("User", "Pending")
    authStore.beginSignOut()
    try {
      await authService.logout()
      // Cached user data survives a page load, so it goes now (the SIGNED_OUT handler clears it too)
      clearUserScopedCache()
      // Full page load (not a router push) so every Pinia store holding staff/applicant
      // records is discarded — the next person on a shared PC starts from a clean slate.
      window.location.replace(router.resolve({ name: 'login' }).href)
    } catch (error: any) {
      authStore.cancelSignOut()
      toast.error(error.message || 'Error signing out')
    }
  }

  return {
    displayName,
    userInitials,
    userEmail,
    isVerified,
    profileUsername,
    isLoading,
    handleSignOut
  }
}
