import { computed, onMounted } from 'vue'
import { useJobPreferenceListStore } from '@/stores/common/jobPreferenceListStore'
import { toNamedOptions, toPlaceOptions } from '@/helpers/common/jobPreferenceHelper'

/** Occupation, language, country (migration 191) and town (PSGC) choices for the NSRP forms. */
export function useJobPreferenceLists() {
  const store = useJobPreferenceListStore()

  onMounted(() => store.loadLists())

  return {
    occupationOptions: computed(() => toNamedOptions(store.occupations.rows)),
    languageOptions: computed(() => toNamedOptions(store.languages.rows)),
    countryOptions: computed(() => toNamedOptions(store.countries.rows)),
    placeOptions: computed(() => toPlaceOptions(store.places.rows)),
    isLoadingOccupations: computed(() => store.occupations.isLoading),
    isLoadingLanguages: computed(() => store.languages.isLoading),
    isLoadingCountries: computed(() => store.countries.isLoading),
    isLoadingPlaces: computed(() => store.places.isLoading),
  }
}
