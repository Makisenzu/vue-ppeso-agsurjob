import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useForm } from 'vee-validate'
import { toTypedSchema } from '@vee-validate/zod'
import * as z from 'zod'
import { useCaptcha } from '@/composables/common/useCaptcha'
import {
  EMPTY_ESTABLISHMENT_FORM_VALUES,
  TIN_FORMAT_MESSAGE,
  TIN_PATTERN,
  establishmentFormShape,
  refineCompleteEstablishmentForm,
  toEstablishmentFormFields,
} from '@/helpers/common/establishmentHelper'
import { companyLinkService } from '@/services/peso/companyLinkService'
import type { EstablishmentFormValues } from '@/types/common/establishment'
import type { PublicRegistrationLink } from '@/types/peso/registrationLink'

// A complete NSRP Form 2, as a company account files it; the database checks the same fields again
const schema = toTypedSchema(
  z
    .object({
      ...establishmentFormShape,
      tin: z
        .string()
        .trim()
        .refine((value) => value === '' || TIN_PATTERN.test(value), TIN_FORMAT_MESSAGE)
        .optional(),
    })
    .superRefine((values, ctx) => refineCompleteEstablishmentForm(values, ctx)),
)

/**
 * /register-company/:token — a company that got a PESO office's link sends its NSRP Form 2 without an account, or
 * goes on to create a company account that joins that office's list (migration 184).
 */
export function useCompanyLinkRegistration() {
  const route = useRoute()
  const token = String(route.params.token ?? '')

  const link = ref<PublicRegistrationLink | null>(null)
  const isLoadingLink = ref(true)
  const linkError = ref<string | null>(null)
  const officeLabel = computed(() => {
    if (!link.value || link.value.isProvincial) return 'Provincial PESO'
    const name = link.value.officeName.trim()
    return /\bpeso\b/i.test(name) ? name : `${name} PESO`
  })

  const view = ref<'choose' | 'form' | 'sent'>('choose')
  const sentName = ref('')
  /** Why the form wasn't sent, shown in red above the Send button (no pop-ups on this page) */
  const sendError = ref<string | null>(null)
  const isSending = ref(false)
  /** Privacy Notice consent (RA 10173): the form can't be sent without it */
  const consent = ref(false)
  /** Hidden from people; bots fill it in and their form is dropped (Edge Function) */
  const website = ref('')
  const captcha = useCaptcha()

  const { handleSubmit, resetForm } = useForm<EstablishmentFormValues>({
    validationSchema: schema,
    initialValues: EMPTY_ESTABLISHMENT_FORM_VALUES,
  })

  async function loadLink() {
    isLoadingLink.value = true
    linkError.value = null
    try {
      link.value = await companyLinkService.fetchPublicLink(token)
      const officeTown = link.value.isProvincial ? '' : link.value.officeName
      resetForm({ values: { ...EMPTY_ESTABLISHMENT_FORM_VALUES, cityMunicipality: officeTown } })
    } catch (error: unknown) {
      linkError.value = error instanceof Error ? error.message : 'Could not load the registration link.'
    } finally {
      isLoadingLink.value = false
    }
  }
  onMounted(loadLink)

  function show(next: typeof view.value) {
    view.value = next
    window.scrollTo({ top: 0 })
  }

  const send = handleSubmit(
    async (values) => {
      sendError.value = null
      if (!consent.value) {
        sendError.value = 'Please agree to the Privacy Notice to send your form.'
        return
      }
      if (!captcha.isEnabled) {
        sendError.value = 'Online registration is not set up yet. Please register at the PESO office.'
        return
      }
      if (!captcha.token.value) {
        sendError.value = 'Please complete the security check.'
        return
      }
      isSending.value = true
      try {
        await companyLinkService.submitPublicForm({
          token,
          payload: toEstablishmentFormFields(values),
          captchaToken: captcha.token.value,
          consent: consent.value,
          website: website.value,
        })
        sentName.value = values.businessName.trim()
        show('sent')
      } catch (error: unknown) {
        sendError.value = error instanceof Error ? error.message : 'The form could not be sent. Please try again.'
      } finally {
        // A security check token works once
        captcha.reset()
        isSending.value = false
      }
    },
    () => {
      sendError.value = 'Some details are missing or invalid. Please check the fields marked in red.'
    },
  )

  return {
    link,
    isLoadingLink,
    linkError,
    officeLabel,
    view,
    openForm: () => show('form'),
    backToChoice: () => show('choose'),
    signupRoute: { name: 'signup', query: { company_link: token } },
    sentName,
    sendError,
    isSending,
    consent,
    website,
    isCaptchaEnabled: captcha.isEnabled,
    captchaToken: captcha.token,
    captchaResetKey: captcha.resetKey,
    send,
  }
}
