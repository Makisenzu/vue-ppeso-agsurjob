import { reactive, ref } from 'vue'
import { defineStore } from 'pinia'
import { municipalVacancyService } from '@/services/peso/municipalPeso/municipalVacancyService'
import type { MunicipalVacancyFilters, MunicipalVacancyRow } from '@/types/peso/municipalPeso/vacancy'

export const DEFAULT_VACANCY_FILTERS: MunicipalVacancyFilters = {
  search: '',
  source: 'ALL',
  status: 'OPEN',
  town: 'ALL',
  supply: 'UNEMPLOYED',
}

/**
 * The Municipal PESO Vacancies list (migration 153), kept between the list and a vacancy's page so going
 * back keeps the filters and the details page can show the row's supply without loading it again.
 */
export const useMunicipalVacancyStore = defineStore('municipalVacancy', () => {
  const rows = ref<MunicipalVacancyRow[]>([])
  const isLoading = ref(false)
  const loadError = ref('')
  /** The supply the rows were counted with */
  const loadedSupply = ref<MunicipalVacancyFilters['supply'] | null>(null)
  const filters = reactive<MunicipalVacancyFilters>({ ...DEFAULT_VACANCY_FILTERS })
  /** The list's page (1-based), kept so going back from a vacancy returns to it */
  const page = ref(1)

  async function load() {
    isLoading.value = true
    loadError.value = ''
    try {
      rows.value = await municipalVacancyService.fetchVacancies(filters.supply)
      loadedSupply.value = filters.supply
    } catch (error: unknown) {
      loadError.value = error instanceof Error ? error.message : 'Failed to load the vacancies.'
    } finally {
      isLoading.value = false
    }
  }

  /** Loads only when nothing is loaded yet (a vacancy's page opened from a link or after a reload) */
  async function ensureLoaded() {
    if (loadedSupply.value === null && !isLoading.value) await load()
  }

  return { rows, isLoading, loadError, filters, page, load, ensureLoaded }
})
