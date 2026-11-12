import { computed, reactive, ref, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { useToastAlert } from '@/composables/common/useToastAlert'
import { usePesoScope } from '@/composables/peso/usePesoScope'
import { pesoEndorsementService } from '@/services/peso/pesoEndorsementService'
import { ENDORSEMENT_NOTES_MAX, ENDORSEMENT_PROGRAMS } from '@/helpers/peso/pesoEndorsementHelper'
import type { PesoEndorsementRow } from '@/types/peso/pesoEndorsement'

/**
 * One jobseeker's endorsements on their NSRP page: both PESOs see the history; Municipal PESO endorses
 * them to a program from here (one pending endorsement per program, enforced by the database).
 */
export function useApplicantEndorsements(applicantId: MaybeRefOrGetter<string | null | undefined>) {
  const toastAlert = useToastAlert()
  const { isMunicipal } = usePesoScope()

  const endorsements = ref<PesoEndorsementRow[]>([])
  const isLoading = ref(false)

  async function load() {
    const id = toValue(applicantId)
    if (!id) {
      endorsements.value = []
      return
    }
    isLoading.value = true
    try {
      endorsements.value = await pesoEndorsementService.fetchForApplicant(id)
    } catch (error: unknown) {
      // The history is extra information on the page: keep the page usable
      console.error('[useApplicantEndorsements] load failed:', error)
      endorsements.value = []
    } finally {
      isLoading.value = false
    }
  }
  watch(() => toValue(applicantId), load, { immediate: true })

  // ─── Municipal PESO: endorse ───
  const isOpen = ref(false)
  const form = reactive({ program: '', notes: '' })
  const formError = ref('')
  const isSubmitting = ref(false)

  const pendingPrograms = computed(
    () => new Set(endorsements.value.filter((row) => row.status === 'pending').map((row) => row.program.toLowerCase())),
  )
  const programOptions = computed(() =>
    ENDORSEMENT_PROGRAMS.map((program) => ({
      value: program,
      label: program,
      description: pendingPrograms.value.has(program.toLowerCase()) ? 'Already endorsed, waiting for review' : undefined,
      disabled: pendingPrograms.value.has(program.toLowerCase()),
    })),
  )

  function open() {
    form.program = ''
    form.notes = ''
    formError.value = ''
    isOpen.value = true
  }

  async function submit() {
    const id = toValue(applicantId)
    if (!id) return
    if (!form.program) {
      formError.value = 'Pick the program to endorse the jobseeker to.'
      return
    }
    if (form.notes.length > ENDORSEMENT_NOTES_MAX) {
      formError.value = `Keep the note under ${ENDORSEMENT_NOTES_MAX} characters.`
      return
    }
    isSubmitting.value = true
    formError.value = ''
    try {
      await pesoEndorsementService.endorseApplicant({ applicantId: id, program: form.program, notes: form.notes })
      toastAlert.success('Endorsed to Provincial PESO', `${form.program}: you'll be notified when it is reviewed.`)
      isOpen.value = false
      await load()
    } catch (error: unknown) {
      formError.value = error instanceof Error ? error.message : 'Failed to endorse the jobseeker.'
    } finally {
      isSubmitting.value = false
    }
  }

  return {
    canEndorse: isMunicipal,
    endorsements,
    isLoading,
    isOpen,
    form,
    formError,
    isSubmitting,
    programOptions,
    notesMax: ENDORSEMENT_NOTES_MAX,
    open,
    submit,
  }
}
