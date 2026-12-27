import { defineStore } from 'pinia'
import { ref } from 'vue'
import { signupService } from '@/services/common/signupService'
import { useToastAlert } from '@/composables/common/useToastAlert'
import { useAuthStore } from '@/stores/common/auth'
import type { SignupFormValues, SignupRole } from '@/types/common/signup'
import { PRIVACY_NOTICE_VERSION, type PrivacyPurpose, type SignupPrivacyConsent } from '@/types/common/privacy'
import { buildProfileInsert, buildApplicantInsert } from '@/helpers/common/signupHelper'

const errorMessageOf = (error: unknown, fallback: string) => (error instanceof Error && error.message) || fallback

/**
 * Signup submission state. The form values (including the password) live only in the
 * vee-validate form inside `useSignup` — never in Pinia (SECURITY.md §6).
 */
export const useSignupStore = defineStore('signup', () => {
  const toastAlert = useToastAlert()
  const authStore = useAuthStore()

  // ─── State ───
  const isSubmitting = ref(false)
  const isCheckingEmail = ref(false)
  const submitError = ref('')

  // ─── Actions ───

  /** True when an account already uses this email; errors are treated as "not taken" so signup can still try. */
  async function isEmailTaken(email: string): Promise<boolean> {
    isCheckingEmail.value = true
    try {
      return await signupService.checkEmailExists(email)
    } catch {
      return false
    } finally {
      isCheckingEmail.value = false
    }
  }

  /**
   * `consentPurposes` are the Privacy Notice purposes the user ticked. They travel in the auth
   * metadata and the database stores them with the server's time when the profile is created
   * (core.record_signup_privacy_consent, migration 073).
   */
  async function submitSignup(
    role: SignupRole,
    values: SignupFormValues,
    consentPurposes: PrivacyPurpose[],
    /** Turnstile token (useCaptcha); omitted while CAPTCHA is off */
    captchaToken?: string,
    /** The PESO office's company link the owner came from; the database reads it when their Form 2 is filed (184) */
    companyLinkToken?: string | null,
  ): Promise<void> {
    isSubmitting.value = true
    submitError.value = ''

    try {
      const metadata = {
        role,
        firstname: values.first_name.trim(),
        middlename: values.middle_name.trim(),
        lastname: values.surname.trim(),
        birthdate: values.date_of_birth,
        contact_number: values.contact_number.trim(),
        username: values.username.trim(),
        ...(role === 'company_owner' && companyLinkToken ? { company_link: companyLinkToken } : {}),
        privacy_consent: { version: PRIVACY_NOTICE_VERSION, purposes: consentPurposes } satisfies SignupPrivacyConsent,
      }

      // 1. Create the auth user; signing in with Google already did
      const isGoogleSignup = authStore.needsSignup
      const result = isGoogleSignup
        ? await signupService.completeGoogleUser(metadata)
        : await signupService.signUp({
            email: values.email.trim(),
            password: values.password,
            options: { captchaToken, data: metadata },
          })

      const userId = result.user?.id
      if (!userId) {
        throw new Error('No user ID returned from signup.')
      }

      // 2. core.profiles
      await signupService.insertProfile(buildProfileInsert(values, userId, role))

      // 3. Role-specific record. A company owner's company and NSRP Form 2 are filled after signing
      // in (employer complete-profile page), so signup only creates their profile.
      if (role === 'applicant') {
        await signupService.insertApplicant(buildApplicantInsert(values, userId))
      }

      // signUp() fires SIGNED_IN before the rows above exist, so the auth store hydrated an empty
      // profile. Reload it now so the role (and the complete-profile gates) apply.
      // No-op when email confirmation is on: there is no session yet.
      if (isGoogleSignup || ('session' in result && result.session)) await authStore.init(true)

      toastAlert.success(
        'Account created',
        role === 'applicant'
          ? 'Next, complete your NSRP profile to start using AGSURJOBS.'
          : 'Next, register your establishment (NSRP Form 2) to start using AGSURJOBS.',
      )
    } catch (error: unknown) {
      submitError.value = errorMessageOf(error, 'Signup failed. Please try again.')
      throw error
    } finally {
      isSubmitting.value = false
    }
  }

  function clearSignupState(): void {
    isSubmitting.value = false
    isCheckingEmail.value = false
    submitError.value = ''
  }

  return {
    // State
    isSubmitting,
    isCheckingEmail,
    submitError,
    // Actions
    isEmailTaken,
    submitSignup,
    clearSignupState,
  }
})
