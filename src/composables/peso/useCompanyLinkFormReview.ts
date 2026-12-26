import { computed, onMounted, ref, shallowRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useToastAlert } from '@/composables/common/useToastAlert'
import { formatDisplayDateTime } from '@/helpers/common/dateFormatHelper'
import { describeEstablishmentForm } from '@/helpers/peso/companyLinkHelper'
import { getRegisteredCompanyRoutes } from '@/helpers/peso/provincialPeso/registeredCompanyHelper'
import { SUBMISSION_STATUS_BADGE, SUBMISSION_STATUS_LABELS } from '@/helpers/peso/registrationLinkHelper'
import { establishmentService } from '@/services/common/establishmentService'
import { companyLinkService } from '@/services/peso/companyLinkService'
import { useAuthStore } from '@/stores/common/auth'
import type { CompanyLinkFormDetail, EstablishmentMatch } from '@/types/peso/companyLink'

const messageOf = (error: unknown, fallback: string) => (error instanceof Error && error.message) || fallback

/**
 * Review one NSRP Form 2 sent through a company link (migration 184): accept it as a new company, use the record
 * of the same company when it is already registered, or reject it.
 */
export function useCompanyLinkFormReview() {
  const route = useRoute()
  const router = useRouter()
  const toastAlert = useToastAlert()
  const authStore = useAuthStore()
  const routes = computed(() => getRegisteredCompanyRoutes(authStore.userRole))

  const submissionId = String(route.params.submissionId ?? '')
  const form = shallowRef<CompanyLinkFormDetail | null>(null)
  const matches = ref<EstablishmentMatch[]>([])
  const isLoading = ref(true)
  const loadError = ref<string | null>(null)
  const isSaving = ref(false)

  async function load() {
    isLoading.value = true
    loadError.value = null
    try {
      const row = await companyLinkService.fetchForm(submissionId)
      if (!row) {
        loadError.value = 'This form was not found, or it was sent through another office’s link.'
        return
      }
      matches.value = row.status === 'pending' ? await establishmentService.findMatches(row) : []
      form.value = row
    } catch (error: unknown) {
      loadError.value = messageOf(error, 'Could not load the form.')
    } finally {
      isLoading.value = false
    }
  }
  onMounted(load)

  async function run(action: () => Promise<void>) {
    if (isSaving.value) return
    isSaving.value = true
    try {
      await action()
    } catch (error: unknown) {
      toastAlert.error('Not saved', messageOf(error, 'Could not update the form.'))
    } finally {
      isSaving.value = false
    }
  }

  const accept = (match?: EstablishmentMatch) =>
    run(async () => {
      await companyLinkService.acceptForm(submissionId, match?.id ?? null)
      toastAlert.success(match ? 'Matched to the registered company' : 'Company added', match?.business_name ?? form.value?.business_name)
      await router.push({ name: routes.value.list })
    })

  const setStatus = (status: 'rejected' | 'pending') =>
    run(async () => {
      await companyLinkService.setFormStatus(submissionId, status)
      toastAlert.success(status === 'rejected' ? 'Form rejected' : 'Back for review', form.value?.business_name)
      await load()
    })

  return {
    form,
    sections: computed(() => (form.value ? describeEstablishmentForm(form.value.payload) : [])),
    isLoading,
    loadError,
    isSaving,
    matches,
    /** Blocked only by a record in the same town; the same TIN elsewhere may be a branch */
    canAcceptAsNew: computed(() => !matches.value.some((row) => row.same_town)),
    accept,
    reject: () => setStatus('rejected'),
    reopen: () => setStatus('pending'),
    openCompany: (establishmentId: string) =>
      void router.push({ name: routes.value.edit, params: { establishmentId } }),
    formsRoute: computed(() => ({ name: routes.value.links?.forms ?? routes.value.list })),
    describeMatch: (match: EstablishmentMatch) =>
      [match.trade_name, match.city_municipality, match.province].filter(Boolean).join(' · '),
    statusLabel: SUBMISSION_STATUS_LABELS,
    statusBadge: SUBMISSION_STATUS_BADGE,
    formatDateTime: (value: string | null | undefined) => formatDisplayDateTime(value, '—'),
  }
}
