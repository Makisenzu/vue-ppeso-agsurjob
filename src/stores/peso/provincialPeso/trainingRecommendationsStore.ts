import { reactive, ref } from 'vue'
import { defineStore } from 'pinia'
import { skillsTrainingService } from '@/services/peso/provincialPeso/skillsTrainingService'
import { errorMessageOf } from '@/helpers/peso/provincialPeso/skillsTrainingHelper'
import type { TrainingRecommendation, TrainingRecommendationFilters } from '@/types/peso/provincialPeso/skillsTraining'

/**
 * Skills Training → Recommended Trainings (migration 128): the skills employers required in the period, with
 * the trainees still missing. Counted in SQL; the list is small (one row per skill), so it is filtered here.
 */
export const useTrainingRecommendationsStore = defineStore('pesoTrainingRecommendations', () => {
  const rows = ref<TrainingRecommendation[]>([])
  const filters = reactive<TrainingRecommendationFilters>({ period: '6M', supply: 'UNEMPLOYED', search: '', category: 'ALL', action: 'TRAIN' })
  /** Trainees per batch: depends on the training provider, so PESO types it (null = not shown) */
  const batchSize = ref<number | null>(null)
  const isLoading = ref(false)
  const loadError = ref<string | null>(null)
  let request = 0

  async function load(): Promise<void> {
    const current = ++request
    isLoading.value = true
    loadError.value = null
    try {
      const result = await skillsTrainingService.fetchTrainingRecommendations(filters.period, filters.supply)
      if (current === request) rows.value = result
    } catch (error) {
      if (current === request) loadError.value = errorMessageOf(error, 'Could not load the recommended trainings.')
    } finally {
      if (current === request) isLoading.value = false
    }
  }

  return { rows, filters, batchSize, isLoading, loadError, load }
})
