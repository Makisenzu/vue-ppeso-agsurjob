import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useForm } from 'vee-validate'
import { toTypedSchema } from '@vee-validate/zod'
import { useAuthStore } from '@/stores/common/auth'
import { authService } from '@/services/common/authService'
import { useToastAlert } from '@/composables/common/useToastAlert'
import { MIN_PASSWORD_LENGTH, newPasswordSchema } from '@/helpers/common/signupHelper'
import { getDashboardRouteForRole } from '@/router'

/** /reset-password: the emailed link signed the person in, so only the new password is asked */
export function useResetPassword() {
  const router = useRouter()
  const authStore = useAuthStore()
  const toastAlert = useToastAlert()

  /** False when the link expired or was already used */
  const isLinkValid = computed(() => authStore.isAuthenticated)
  const email = computed(() => authStore.userEmail)
  const isSaving = ref(false)
  const saveError = ref('')

  const { handleSubmit } = useForm({
    validationSchema: toTypedSchema(newPasswordSchema),
    initialValues: { password: '', confirm_password: '' },
  })

  const save = handleSubmit(async ({ password }) => {
    if (isSaving.value) return
    isSaving.value = true
    saveError.value = ''
    try {
      await authService.changePassword(password)
      toastAlert.success('Password changed')
      await router.replace(getDashboardRouteForRole(authStore.userRole))
    } catch (error) {
      saveError.value = (error instanceof Error && error.message) || 'The password could not be changed. Please try again.'
    } finally {
      isSaving.value = false
    }
  })

  return { isLinkValid, email, isSaving, saveError, save, minPasswordLength: MIN_PASSWORD_LENGTH }
}
