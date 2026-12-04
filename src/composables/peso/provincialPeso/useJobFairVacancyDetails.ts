import { computed, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute } from 'vue-router'
import { useJobFairParticipantStore } from '@/stores/peso/provincialPeso/jobFairParticipantStore'
import { useJobVacancyMatchingStore } from '@/stores/common/jobVacancyMatchingStore'
import { getVacancyStatusBadgeClass } from '@/helpers/peso/provincialPeso/jobFairHelper'
import type { JobVacancyMatching } from '@/types/common/jobVacancy'

/**
 * A job fair employer's vacancy on its own page (route provincial-peso-job-fair-vacancy).
 * Reuses the employer's vacancy list from the store (loading it after a reload or from a shared
 * link), then loads the vacancy's skills and related courses.
 */
export function useJobFairVacancyDetails() {
  const route = useRoute()
  const store = useJobFairParticipantStore()
  const { participant, vacancies, isVacanciesLoading, vacanciesErrorMessage } = storeToRefs(store)
  const matchingStore = useJobVacancyMatchingStore()

  const jobFairId = computed(() => String(route.params.jobFairId ?? ''))
  const participantId = computed(() => String(route.params.participantId ?? ''))
  const vacancyId = computed(() => String(route.params.vacancyId ?? ''))

  const vacancy = computed(() => vacancies.value.find((row) => row.id === vacancyId.value) ?? null)
  const statusClass = computed(() => getVacancyStatusBadgeClass(vacancy.value?.status))
  const isNotFound = computed(() => !isVacanciesLoading.value && !vacanciesErrorMessage.value && !!participant.value && !vacancy.value)

  const matching = ref<JobVacancyMatching | null>(null)

  async function loadVacancy() {
    if (!jobFairId.value || !participantId.value) return
    // Coming from the vacancies table the list is already loaded; after a reload it is not
    if (participant.value?.id !== participantId.value || !vacancy.value) {
      await store.loadParticipantVacancies(jobFairId.value, participantId.value)
    }
  }

  async function loadMatching(jobVacancyId: string | undefined) {
    matching.value = null
    if (!jobVacancyId) return
    const result = await matchingStore.loadMatching(jobVacancyId)
    // Ignore a late answer after the user moved to another vacancy
    if (vacancy.value?.job_vacancy_id === jobVacancyId) matching.value = result
  }

  watch([jobFairId, participantId, vacancyId], loadVacancy, { immediate: true })
  watch(() => vacancy.value?.job_vacancy_id, loadMatching, { immediate: true })

  return {
    jobFairId,
    participant,
    participantId,
    vacancy,
    matching,
    statusClass,
    isLoading: isVacanciesLoading,
    errorMessage: vacanciesErrorMessage,
    isNotFound,
  }
}
