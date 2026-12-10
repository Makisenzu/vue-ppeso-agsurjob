import { computed, onMounted, toValue, type MaybeRefOrGetter } from 'vue'
import { storeToRefs } from 'pinia'
import { useSiteContentStore } from '@/stores/common/siteContentStore'
import { municipalityKeyFor } from '@/helpers/peso/pesoScopeHelper'

/**
 * The logo of a town, as set in Site Contents → Municipality logos (migration 050). Null while
 * loading, for a place outside the province, or when that town has no logo yet.
 */
export function useMunicipalityLogo(place: MaybeRefOrGetter<string | null | undefined>) {
  const store = useSiteContentStore()
  const { municipalityLogos } = storeToRefs(store)

  onMounted(() => {
    void store.loadMunicipalityLogos()
  })

  const logoUrl = computed<string | null>(() => {
    const key = municipalityKeyFor(toValue(place))
    return key ? (municipalityLogos.value[key] ?? null) : null
  })

  return { logoUrl }
}
