import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { format } from 'date-fns'
import { useSkillsTrainingStore } from '@/stores/peso/provincialPeso/skillsTrainingStore'
import {
  BULK_COMPLETION_OPTIONS,
  BULK_EMPLOYMENT_OPTIONS,
  NO_CHANGE,
  errorMessageOf,
  hasBulkStatusErrors,
  toBulkStatusForm,
  toBulkStatusUpdates,
  validateBulkStatusForm,
  type BulkStatusFormErrors,
} from '@/helpers/peso/provincialPeso/skillsTrainingHelper'
import { usePesoScope } from '@/composables/peso/usePesoScope'

const todayIso = () => format(new Date(), 'yyyy-MM-dd')

/**
 * Skills Training → one training → Update Status: the participants selected on the training's page
 * (?ids=a,b,c), updated at once. Only the fields changed are saved; Hired lists each one with their own
 * employer and date hired. One participant is updated in a Sheet on the training's page instead.
 */
export function useSkillsTrainingBulkStatus() {
  const { pesoRoute } = usePesoScope()
  const route = useRoute()
  const router = useRouter()
  const store = useSkillsTrainingStore()
  const { training, isSavingParticipants } = storeToRefs(store)

  const trainingId = computed(() => (typeof route.params.id === 'string' ? route.params.id : ''))
  const ids = computed(() =>
    (typeof route.query.ids === 'string' ? route.query.ids : '')
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean),
  )

  const backTo = computed(() => ({ name: pesoRoute('provincial-peso-skills-training-details'), params: { id: trainingId.value } }))

  const form = reactive({
    values: toBulkStatusForm([]),
    errors: {} as BulkStatusFormErrors,
    /** Fills every row's company / date hired at once */
    fillCompany: '',
    fillDateHired: '',
  })

  const isLoading = ref(false)
  const loadError = ref<string | null>(null)

  async function load() {
    if (!trainingId.value) return
    isLoading.value = true
    loadError.value = null
    try {
      if (training.value?.id !== trainingId.value) await store.loadTraining(trainingId.value)
      const participants = await store.fetchParticipantsByIds(trainingId.value, ids.value)
      if (participants.length === 0) loadError.value = 'None of the selected participants were found. Go back and select them again.'
      Object.assign(form, { values: toBulkStatusForm(participants), errors: {}, fillCompany: '', fillDateHired: '' })
    } catch (error) {
      loadError.value = errorMessageOf(error, 'Could not load the selected participants.')
    } finally {
      isLoading.value = false
    }
  }

  watch([trainingId, ids], () => void load(), { immediate: true })

  const participantCount = computed(() => form.values.hires.length)
  const isHired = computed(() => form.values.employmentStatus === 'Hired')
  const hireError = (id: string) => form.errors.hires?.[id]

  /** "Apply to all": fills the company and / or date hired typed above the list */
  function applyFill() {
    const company = form.fillCompany.trim()
    for (const row of form.values.hires) {
      if (company) row.employerName = company
      if (form.fillDateHired) row.dateHired = form.fillDateHired
    }
    if (form.errors.hires) form.errors = { ...form.errors, hires: undefined }
  }

  /**
   * To the training's page: back through history when that is where we came from (so it isn't left in
   * history twice and its Back button isn't sent here), else replace this page with it
   */
  function goBack() {
    if (window.history.state?.back === router.resolve(backTo.value).fullPath) router.back()
    else void router.replace(backTo.value)
  }

  async function save() {
    form.errors = validateBulkStatusForm(form.values, todayIso())
    if (hasBulkStatusErrors(form.errors)) return
    const { employmentStatus, completionStatus } = form.values
    const changedTo = employmentStatus !== NO_CHANGE ? employmentStatus : completionStatus !== NO_CHANGE ? completionStatus : null
    const saved = await store.saveParticipantStatuses(toBulkStatusUpdates(form.values), (updated) =>
      changedTo
        ? `${updated.toLocaleString()} participant${updated === 1 ? ' is' : 's are'} now ${changedTo}.`
        : `${updated.toLocaleString()} participant${updated === 1 ? '' : 's'} updated.`,
    )
    if (saved) goBack()
  }

  return {
    training,
    backTo,
    form,
    isLoading,
    loadError,
    participantCount,
    isHired,
    hireError,
    applyFill,
    completionOptions: BULK_COMPLETION_OPTIONS,
    employmentOptions: BULK_EMPLOYMENT_OPTIONS,
    todayMax: todayIso(),
    isSaving: isSavingParticipants,
    goBack,
    save,
  }
}
