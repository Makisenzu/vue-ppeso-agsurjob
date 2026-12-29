import { computed, reactive, ref, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { useToastAlert } from '@/composables/common/useToastAlert'
import { usePesoScope } from '@/composables/peso/usePesoScope'
import { useReferralTargets } from '@/composables/peso/useReferralTargets'
import { pesoReferralService } from '@/services/peso/pesoReferralService'
import { isSamePlace } from '@/helpers/peso/pesoScopeHelper'
import { PROVINCIAL_OFFICE, REFERRAL_NOTES_MAX, REFERRAL_PROGRAMS, listedProgram } from '@/helpers/peso/pesoReferralHelper'
import type { ApplicantProgramOffice, ApplicantReferral } from '@/types/peso/pesoReferral'

/**
 * One jobseeker's programs and referrals on their NSRP page. A Municipal PESO refers them from here to the
 * town they live in or to Provincial PESO; Provincial PESO refers them to the town they live in.
 */
export function useApplicantReferrals(
  applicantId: MaybeRefOrGetter<string | null | undefined>,
  homeTown: MaybeRefOrGetter<string | null | undefined>,
  signedUpOnline: MaybeRefOrGetter<boolean>,
) {
  const toastAlert = useToastAlert()
  const { isMunicipal, municipality } = usePesoScope()
  const targets = useReferralTargets({ homeTown, signedUpOnline })
  const canRefer = computed(() => targets.options.value.length > 0)
  const myOffice = computed(() => (isMunicipal.value ? `${municipality.value} PESO` : PROVINCIAL_OFFICE))

  const referrals = ref<ApplicantReferral[]>([])
  const programOffices = ref<ApplicantProgramOffice[]>([])
  let loadId = 0

  async function load() {
    const id = toValue(applicantId)
    const current = ++loadId
    referrals.value = []
    programOffices.value = []
    if (!id) return
    try {
      const [sent, offices] = await Promise.all([
        pesoReferralService.fetchForApplicant(id),
        pesoReferralService.fetchProgramOffices(id),
      ])
      if (current !== loadId) return
      referrals.value = sent
      programOffices.value = offices
    } catch (error: unknown) {
      // Extra information on the page: keep the page usable
      console.error('[useApplicantReferrals] load failed:', error)
    }
  }
  watch(() => toValue(applicantId), load, { immediate: true })

  // ─── Refer ───
  const isOpen = ref(false)
  const form = reactive({ program: '', notes: '' })
  const formError = ref('')
  const isSubmitting = ref(false)

  /** Why a program can't be picked: another office has it, or already referred. This office's own application moves when accepted */
  function takenReason(program: string): string | undefined {
    const office = programOffices.value.find((row) => row.program === listedProgram(program))?.office
    if (office && !isSamePlace(office, myOffice.value)) return `Already with ${office}`
    const waiting = referrals.value.find((row) => row.status === 'pending' && row.program.toLowerCase() === program.toLowerCase())
    return waiting && `Waiting for ${waiting.toOffice}`
  }
  const programOptions = computed(() =>
    REFERRAL_PROGRAMS.map((program) => {
      const description = takenReason(program)
      return { value: program, label: program, description, disabled: !!description }
    }),
  )

  function open() {
    form.program = ''
    form.notes = ''
    formError.value = ''
    isOpen.value = true
  }

  async function submit() {
    const id = toValue(applicantId)
    if (!id || isSubmitting.value) return
    if (!form.program) {
      formError.value = 'Pick a program.'
      return
    }
    isSubmitting.value = true
    formError.value = ''
    try {
      const office = await pesoReferralService.refer({
        applicantId: id,
        program: form.program,
        toProvincial: targets.target.value === 'provincial',
        notes: form.notes,
      })
      toastAlert.success(`Referred to ${office}`, `${form.program}: you'll be notified when they answer.`)
      isOpen.value = false
      await load()
    } catch (error: unknown) {
      formError.value = error instanceof Error ? error.message : 'Failed to refer the jobseeker.'
    } finally {
      isSubmitting.value = false
    }
  }

  return {
    canRefer,
    referrals,
    programOffices,
    isOpen,
    form,
    formError,
    isSubmitting,
    programOptions,
    targetOptions: targets.options,
    target: targets.target,
    notesMax: REFERRAL_NOTES_MAX,
    open,
    submit,
  }
}
