import { useEventListener, useThrottleFn } from '@vueuse/core'
import { useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/common/auth'
import { ACCOUNT_DELETED_CODE } from '@/services/common/authService'

const CHECK_EVERY_MS = 30_000

/** Signs out a tab left open on an account that was deleted meanwhile, once the person comes back to it. */
export function useAccountCheck() {
  const authStore = useAuthStore()
  const route = useRoute()

  const check = useThrottleFn(async () => {
    if (document.visibilityState !== 'visible' || !(await authStore.endSessionIfGone())) return
    if (!route.matched.some((record) => record.meta.requiresAuth)) return
    // A full page load, like signing out, so nothing of the account stays in memory
    const query = authStore.isAccountDeleted ? `?error=${ACCOUNT_DELETED_CODE}` : ''
    window.location.assign(`${import.meta.env.BASE_URL}login${query}`)
  }, CHECK_EVERY_MS)

  useEventListener(document, 'visibilitychange', () => void check())
  useEventListener(window, 'focus', () => void check())
}
