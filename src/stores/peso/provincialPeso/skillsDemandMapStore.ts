import { reactive, ref } from 'vue'
import { defineStore } from 'pinia'
import { skillsTrainingService } from '@/services/peso/provincialPeso/skillsTrainingService'
import { errorMessageOf } from '@/helpers/peso/provincialPeso/skillsTrainingHelper'
import type { SkillsDemandMapFilters, SkillsDemandMapRow } from '@/types/peso/provincialPeso/skillsTraining'

/**
 * Skills Demand → Map (migrations 126 skills, 127 courses): each municipality's demand, gap and the jobseekers it has to spare
 * for other municipalities. Counted in SQL; one row per municipality.
 */
export const useSkillsDemandMapStore = defineStore('pesoSkillsDemandMap', () => {
  const rows = ref<SkillsDemandMapRow[]>([])
  const filters = reactive<SkillsDemandMapFilters>({ view: 'skills', category: 'ALL', level: 'ALL', supply: 'UNEMPLOYED' })
  /** The municipality picked on the map or in the list ('' = none) */
  const selected = ref('')
  const isLoading = ref(false)
  const loadError = ref<string | null>(null)
  let request = 0

  async function loadAll(): Promise<void> {
    const current = ++request
    isLoading.value = true
    loadError.value = null
    try {
      const result = await skillsTrainingService.fetchDemandMap(filters)
      if (current === request) rows.value = result
    } catch (error) {
      if (current === request) loadError.value = errorMessageOf(error, 'Could not load the skills demand map.')
    } finally {
      if (current === request) isLoading.value = false
    }
  }

  return { rows, filters, selected, isLoading, loadError, loadAll }
})
