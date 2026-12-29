import { computed, onMounted, ref, shallowRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth } from '@/composables/common/useAuth'
import { useToastAlert } from '@/composables/common/useToastAlert'
import { usePesoScope } from '@/composables/peso/usePesoScope'
import { DOCUMENT_OPTIONS, PROGRAM_OPTIONS } from '@/composables/peso/provincialPeso/useApplicantNewEntry'
import { formatDisplayDate, formatDisplayDateTime } from '@/helpers/common/dateFormatHelper'
import { todayIso } from '@/helpers/common/dateRuleHelper'
import { isSamePersonMatch } from '@/helpers/peso/provincialPeso/applicantEntryHelper'
import { registeredElsewhereMessage } from '@/helpers/peso/pesoScopeHelper'
import {
  SUBMISSION_STATUS_BADGE,
  SUBMISSION_STATUS_LABELS,
  describeRegistrationPayload,
  submissionFullName,
  toApplicantInsert,
} from '@/helpers/peso/registrationLinkHelper'
import { registrationLinkService } from '@/services/peso/registrationLinkService'
import { useApplicantEntryStore } from '@/stores/peso/provincialPeso/applicantEntryStore'
import type { ExistingApplicantMatch } from '@/types/peso/provincialPeso/applicantEntry'
import type { RegistrationSubmissionDetail } from '@/types/peso/registrationLink'

/**
 * Review one form sent through a registration link (migration 170): read it, see whether the jobseeker is
 * already in the registry, add the office's fields, then accept it as a new record, match it to the existing
 * one, or reject it. An accepted form opens its registry record, where the NSRP is printed.
 */
export function useRegistrationSubmissionReview() {
  const route = useRoute()
  const router = useRouter()
  const toastAlert = useToastAlert()
  const { pesoRoute, isMunicipal } = usePesoScope()
  const { displayName } = useAuth()
  const entryStore = useApplicantEntryStore()

  const submissionId = String(route.params.submissionId ?? '')
  const submission = shallowRef<RegistrationSubmissionDetail | null>(null)
  const isLoading = ref(true)
  const loadError = ref<string | null>(null)

  // Already in the registry? (same check as Entry of Applicants)
  const duplicateMatch = shallowRef<ExistingApplicantMatch | null>(null)
  /** Home towns of records with this name a Municipal PESO doesn't serve yet: it takes the record on (171) */
  const registeredElsewhere = ref<string[]>([])
  const isCheckingDuplicates = ref(false)

  // The office's fields, which the public form leaves out
  const referredPrograms = ref<string[]>([])
  const documentsSubmitted = ref<string[]>(['NSRP'])
  const assessedByName = ref('')
  const assessmentDate = ref(todayIso())
  const todayMax = todayIso()

  const isSaving = ref(false)

  const sections = computed(() => (submission.value ? describeRegistrationPayload(submission.value.payload) : []))
  const isPending = computed(() => submission.value?.status === 'pending')
  /** Registered by another office: the towns, for "Already in the registry" */
  const elsewhereTowns = computed(() => registeredElsewhere.value.join(', '))

  function toggleIn(list: typeof referredPrograms, value: string) {
    list.value = list.value.includes(value) ? list.value.filter((v) => v !== value) : [...list.value, value]
  }
  const toggleProgram = (program: string) => toggleIn(referredPrograms, program)
  const toggleDocument = (doc: string) => {
    if (doc !== 'NSRP') toggleIn(documentsSubmitted, doc)
  }

  async function checkDuplicates(row: RegistrationSubmissionDetail) {
    isCheckingDuplicates.value = true
    try {
      const [match, towns] = await Promise.all([
        entryStore.checkApplicantDuplicate({
          firstName: row.first_name,
          surname: row.surname,
          middleName: row.middle_name || undefined,
          dateOfBirth: row.date_of_birth,
        }),
        isMunicipal.value
          ? entryStore.findRegisteredElsewhere(row.first_name, row.surname, row.date_of_birth)
          : Promise.resolve([] as string[]),
      ])
      duplicateMatch.value = match
      registeredElsewhere.value = towns
    } finally {
      isCheckingDuplicates.value = false
    }
  }

  async function load() {
    isLoading.value = true
    loadError.value = null
    try {
      const row = await registrationLinkService.fetchSubmission(submissionId)
      if (!row) {
        loadError.value = 'This form was not found, or it was sent through another office’s link.'
        return
      }
      submission.value = row
      if (row.status === 'pending') await checkDuplicates(row)
    } catch (error) {
      loadError.value = error instanceof Error ? error.message : 'Could not load the form.'
    } finally {
      isLoading.value = false
    }
  }

  function openRecord(applicantId: string) {
    router.push({ name: pesoRoute('provincial-peso-entry-details'), params: { id: applicantId } })
  }

  /** One person has one record: the form can't become a second one */
  const isSamePerson = computed(() => isSamePersonMatch(duplicateMatch.value, submission.value?.middle_name))

  /** A new registry record from the form plus the office's fields */
  async function acceptAsNew() {
    const row = submission.value
    if (!row || isSaving.value) return
    if (registeredElsewhere.value.length > 0) {
      toastAlert.error('Already registered', 'Use the existing record instead of adding a new one.')
      return
    }
    isSaving.value = true
    try {
      const created = await entryStore.createApplicant(
        toApplicantInsert(row.payload, {
          referredPrograms: referredPrograms.value,
          documentsSubmitted: documentsSubmitted.value,
          assessedByName: assessedByName.value || displayName.value || 'PESO Staff',
          assessmentDate: assessmentDate.value || todayIso(),
        }),
      )
      try {
        await registrationLinkService.setSubmissionStatus(row.id, 'accepted', created.id)
      } catch (error) {
        // The record exists; the form only failed to be marked. Reopening it finds the record as a match.
        toastAlert.error('Form not marked', error instanceof Error ? error.message : 'Mark it as accepted from this page.')
      }
      openRecord(created.id)
    } catch {
      // createApplicant shows its own error
    } finally {
      isSaving.value = false
    }
  }

  /** The person is already in the registry: the form is done, nothing new is created */
  async function acceptAsExisting() {
    const row = submission.value
    const existingId = duplicateMatch.value?.existingApplicant.id
    if (!row || !existingId || isSaving.value) return
    isSaving.value = true
    try {
      await registrationLinkService.setSubmissionStatus(row.id, 'accepted', existingId)
      toastAlert.success('Matched', 'The form was matched to the existing registry record.')
      openRecord(existingId)
    } catch (error) {
      toastAlert.error('Not saved', error instanceof Error ? error.message : 'Could not update the form.')
    } finally {
      isSaving.value = false
    }
  }

  /** Registered by another office: this office takes that record on and the form is matched to it */
  async function acceptAsRegisteredElsewhere() {
    const row = submission.value
    if (!row || isSaving.value) return
    isSaving.value = true
    try {
      const existingId = await entryStore.serveRegisteredApplicant(row.first_name, row.surname, row.date_of_birth)
      if (!existingId) {
        toastAlert.error('Not matched', registeredElsewhereMessage(registeredElsewhere.value))
        return
      }
      await registrationLinkService.setSubmissionStatus(row.id, 'accepted', existingId)
      toastAlert.success('Matched', 'The form was matched to the existing registry record, now one of your jobseekers.')
      openRecord(existingId)
    } catch (error) {
      toastAlert.error('Not saved', error instanceof Error ? error.message : 'Could not update the form.')
    } finally {
      isSaving.value = false
    }
  }

  async function setStatus(status: 'rejected' | 'pending') {
    const row = submission.value
    if (!row || isSaving.value) return
    isSaving.value = true
    try {
      await registrationLinkService.setSubmissionStatus(row.id, status)
      toastAlert.success(status === 'rejected' ? 'Form rejected' : 'Back for review', submissionFullName(row))
      await load()
    } catch (error) {
      toastAlert.error('Not saved', error instanceof Error ? error.message : 'Could not update the form.')
    } finally {
      isSaving.value = false
    }
  }

  function backToForms() {
    router.push({ name: pesoRoute('provincial-peso-entry-links-forms') })
  }

  onMounted(() => {
    assessedByName.value = displayName.value && displayName.value !== 'User' ? displayName.value : ''
    load()
  })

  return {
    submission,
    isLoading,
    loadError,
    sections,
    isPending,
    duplicateMatch,
    isSamePerson,
    isCheckingDuplicates,
    elsewhereTowns,
    referredPrograms,
    documentsSubmitted,
    assessedByName,
    assessmentDate,
    todayMax,
    programOptions: PROGRAM_OPTIONS,
    documentOptions: DOCUMENT_OPTIONS,
    toggleProgram,
    toggleDocument,
    isSaving,
    acceptAsNew,
    acceptAsExisting,
    acceptAsRegisteredElsewhere,
    reject: () => setStatus('rejected'),
    reopen: () => setStatus('pending'),
    openRecord,
    backToForms,
    fullName: submissionFullName,
    statusLabel: SUBMISSION_STATUS_LABELS,
    statusBadge: SUBMISSION_STATUS_BADGE,
    formatDate: (value: string | null | undefined) => formatDisplayDate(value, '—'),
    formatDateTime: (value: string | null | undefined) => formatDisplayDateTime(value, '—'),
  }
}
