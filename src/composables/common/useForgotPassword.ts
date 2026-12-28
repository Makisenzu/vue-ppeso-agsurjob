import { ref, watch } from 'vue'
import * as z from 'zod'
import { authService } from '@/services/common/authService'
import { useCaptcha } from '@/composables/common/useCaptcha'

/** /forgot-password: emails a reset link, and says the same whether or not the address has an account */
export function useForgotPassword() {
  const captcha = useCaptcha()
  const email = ref('')
  const error = ref('')
  const isSending = ref(false)
  /** The address the link went to; empty until then */
  const sentTo = ref('')

  watch(email, () => { error.value = '' })

  async function send() {
    if (isSending.value || !captcha.isReady.value) return
    const address = email.value.trim()
    if (!z.string().email().safeParse(address).success) {
      error.value = 'Enter a valid email address.'
      return
    }

    error.value = ''
    isSending.value = true
    try {
      await authService.sendPasswordReset(address, captcha.authOptions.value)
      sentTo.value = address
    } catch (cause) {
      error.value = (cause instanceof Error && cause.message) || 'The link could not be sent. Please try again.'
    } finally {
      // Turnstile tokens are single-use
      captcha.reset()
      isSending.value = false
    }
  }

  return {
    email,
    error,
    isSending,
    sentTo,
    send,
    captchaToken: captcha.token,
    captchaResetKey: captcha.resetKey,
    isCaptchaReady: captcha.isReady,
  }
}
