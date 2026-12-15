import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useCaptcha } from '@/composables/common/useCaptcha'
import { useApplicantNewEntryPage } from '@/composables/peso/provincialPeso/useApplicantNewEntryPage'
import { isSamePlace } from '@/helpers/peso/pesoScopeHelper'
import { registrationLinkService } from '@/services/peso/registrationLinkService'
import type { PublicRegistrationLink, RegistrationPayload } from '@/types/peso/registrationLink'

/**
 * /register/:token — a jobseeker without an account fills in the NSRP form (the Entry of Applicants form
 * without the staff fields) and sends it to the PESO office that shared the link (migration 170).
 */
export function useLinkRegistration() {
  const route = useRoute()
  const token = String(route.params.token ?? '')

  const link = ref<PublicRegistrationLink | null>(null)
  const isLoadingLink = ref(true)
  const linkError = ref<string | null>(null)
  const isSubmitted = ref(false)
  /** Why the form wasn't sent, shown in red above the Send button (no pop-ups on this page) */
  const sendError = ref<string | null>(null)

  /** Privacy Notice consent (RA 10173): the form can't be sent without it */
  const consent = ref(false)
  /** Hidden from people; bots fill it in and their form is dropped (Edge Function) */
  const website = ref('')

  // Cloudflare Turnstile, the same widget as sign-in; the Edge Function checks the token
  const { isEnabled: isCaptchaEnabled, token: captchaToken, resetKey: captchaResetKey, reset: resetCaptcha } = useCaptcha()

  /** A Municipal PESO's link is for its own town: its name, as the office account has it */
  const requiredTown = computed(() => (link.value && !link.value.isProvincial ? link.value.officeName : null))

  async function sendForm(payload: RegistrationPayload) {
    sendError.value = null
    if (!consent.value) {
      sendError.value = 'Please agree to the Privacy Notice to send your form.'
      return
    }
    if (!isCaptchaEnabled) {
      sendError.value = 'Online registration is not set up yet. Please register at the PESO office.'
      return
    }
    if (!captchaToken.value) {
      sendError.value = 'Please complete the security check.'
      return
    }
    try {
      await registrationLinkService.submitPublicForm({
        token,
        payload,
        captchaToken: captchaToken.value,
        consent: consent.value,
        website: website.value,
      })
      isSubmitted.value = true
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (error) {
      sendError.value = error instanceof Error ? error.message : 'The form could not be sent. Please try again.'
    } finally {
      resetCaptcha()
    }
  }

  const page = useApplicantNewEntryPage({
    publicForm: { requiredTown: () => requiredTown.value, onSubmit: sendForm },
  })

  // Phones show the open step and a progress bar instead of the full step list
  const currentStepTitle = computed(() => page.steps.find((s) => s.step === page.currentStep.value)?.title ?? '')
  const progressPercent = computed(() => Math.round((page.currentStep.value / page.steps.length) * 100))

  // A town's link: start the address on that town
  watch(
    [requiredTown, page.psgcCities],
    ([town, cities]) => {
      if (!town || page.selectedCity.value) return
      const match = (cities as { code: string; name: string }[]).find((city) => isSamePlace(city.name, town))
      if (match) page.onCityChange(match.code)
    },
    { immediate: true },
  )

  async function loadLink() {
    isLoadingLink.value = true
    linkError.value = null
    try {
      link.value = await registrationLinkService.fetchPublicLink(token)
    } catch (error) {
      linkError.value = error instanceof Error ? error.message : 'Could not load the registration link.'
    } finally {
      isLoadingLink.value = false
    }
  }

  /** After sending: a fresh form for the next person on the same device */
  function registerAnother() {
    page.resetForm()
    consent.value = false
    website.value = ''
    sendError.value = null
    isSubmitted.value = false
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  onMounted(loadLink)

  return {
    page,
    link,
    isLoadingLink,
    linkError,
    isSubmitted,
    sendError,
    consent,
    website,
    isCaptchaEnabled,
    captchaToken,
    captchaResetKey,
    requiredTown,
    registerAnother,
    currentStepTitle,
    progressPercent,
  }
}
