import { ref } from 'vue'
import { useToastAlert } from '@/composables/common/useToastAlert'

/** Copies text to the clipboard; `isCopied` stays true for two seconds after. */
export function useCopyText() {
  const toastAlert = useToastAlert()
  const isCopied = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text)
      isCopied.value = true
      clearTimeout(timer)
      timer = setTimeout(() => (isCopied.value = false), 2000)
    } catch {
      toastAlert.error('Copy failed', 'Select the text and copy it by hand.')
    }
  }

  return { isCopied, copy }
}
