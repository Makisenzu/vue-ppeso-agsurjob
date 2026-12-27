import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ACCOUNT_DELETED_CODE, authService, DELETED_ACCOUNT_MESSAGE, INACTIVE_ACCOUNT_MESSAGE } from '@/services/common/authService'
import { googleAuthService, googleSignInErrorMessage } from '@/services/common/googleAuthService'
import { useAuthStore } from '@/stores/common/auth'
import { getDashboardRouteForRole } from '@/router'
import { useCaptcha } from '@/composables/common/useCaptcha'
import agsurlogo from '@/assets/images/agsur-small.webp'
import pesologo from '@/assets/images/pesologo-small.webp'

import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from '@/components/ui/avatar'

import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'


const emailOrUsername = ref('')
const password = ref('')
const isLoading = ref(false)
const loginError = ref('')

// Bot protection (Turnstile); a no-op until VITE_TURNSTILE_SITE_KEY is set
const captcha = useCaptcha()

const emailError = ref('')
const passwordError = ref('')

watch(emailOrUsername, () => { emailError.value = '' })
watch(password, () => { passwordError.value = '' })

export function useLogin() {
  const router = useRouter()
  const handleCreate = () => {
  router.push('/signup')
  }
  const authStore = useAuthStore()

  // Signed out because the account was deleted, back from Google without signing in, or signed in to an inactive
  // account (the store ended the session)
  const { error: googleError } = useRoute().query
  if (authStore.isAccountDeleted || googleError === ACCOUNT_DELETED_CODE) loginError.value = DELETED_ACCOUNT_MESSAGE
  else if (googleError) loginError.value = googleSignInErrorMessage(String(googleError))
  else if (authStore.isAccountInactive) loginError.value = INACTIVE_ACCOUNT_MESSAGE

  /** Leaves the page for Google, so the button stays disabled unless that failed */
  const handleGoogleLogin = async () => {
    if (isLoading.value) return
    loginError.value = ''
    isLoading.value = true
    try {
      await googleAuthService.signIn()
    } catch (error) {
      loginError.value = error instanceof Error ? error.message : googleSignInErrorMessage('')
      isLoading.value = false
    }
  }

  const handleLogin = async () => {
  // Enter pressed again while a login is under way
  if (isLoading.value) return
  loginError.value = ''

  if (!emailOrUsername.value.trim()) {
    emailError.value = 'Email is required.'
    return
  }
  if (!password.value) {
    passwordError.value = 'Password is required.'
    return
  }

  if (!captcha.isReady.value) {
    loginError.value = 'Complete the security check first.'
    return
  }

  isLoading.value = true
  try {
    const { user } = await authService.login({
      email: emailOrUsername.value.trim(),
      password: password.value,
      options: captcha.authOptions.value,
    })
    // Signing in already loaded the account (the store's SIGNED_IN listener, which login waits for): load it
    // again only if that failed
    await authStore.init(authStore.profile?.id !== user.id)
    await router.push(getDashboardRouteForRole(authStore.userRole))
  } catch (error: any) {
    loginError.value = error?.message || 'Invalid email or password.'
    // Turnstile tokens are single-use: get a fresh one for the next attempt
    captcha.reset()
  } finally {
    isLoading.value = false
  }
  }
    return {
        agsurlogo,
        pesologo,
        emailOrUsername,
        password,
        isLoading,
        loginError,
        emailError,
        passwordError,
        handleLogin,
        handleGoogleLogin,
        captchaToken: captcha.token,
        captchaResetKey: captcha.resetKey,
        isCaptchaReady: captcha.isReady,
        handleCreate,
        Card,
        CardContent,
        CardDescription,
        CardFooter,
        CardHeader,
        CardTitle,
        Avatar,
        AvatarFallback,
        AvatarImage,
        Label,
        Input,
        Button
    }
}