import { ref, watch } from 'vue'
import { useRoute } from 'vue-router'

// One modal for the whole app (App.vue); every link to the notice opens it through the router (router/index.ts)
const isOpen = ref(false)

export function openPrivacyNotice() {
  isOpen.value = true
}

export function usePrivacyNoticeModal() {
  const route = useRoute()

  // Following a link inside the notice (Privacy & My Data), or the browser's Back, leaves it
  watch(
    () => route.fullPath,
    () => {
      isOpen.value = false
    },
  )

  return { isOpen }
}
