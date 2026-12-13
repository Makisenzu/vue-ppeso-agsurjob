import { computed } from 'vue'
import { usePesoScope } from '@/composables/peso/usePesoScope'
import { LANDING_MUNICIPALITIES } from '@/types/common/siteContent'
import { matchesGeographicLabel } from '@/helpers/peso/provincialPeso/skillRepositoryHelper'

/**
 * Where the signed-in office works. A Municipal PESO runs its programs (GIP, SPES, TUPAD, trainings, wellness)
 * for its own town only (migrations 155 / 156 limit the rows), so its pages drop municipality columns and filters,
 * name the town instead of the province, and fix town pickers to its town.
 */
export function useTownScope() {
  const { isMunicipal, municipality } = usePesoScope()

  /** True for a Municipal PESO: one town, so no municipality columns or filters */
  const isTownOffice = computed(() => isMunicipal.value)

  /** The Municipal PESO's town as the app's town list spells it ('' for Provincial PESO) */
  const townName = computed(() => {
    if (!isMunicipal.value) return ''
    return LANDING_MUNICIPALITIES.find((town) => matchesGeographicLabel(town.name, municipality.value))?.name ?? municipality.value
  })

  /** The area the office covers: the town for a Municipal PESO, the province for Provincial PESO */
  const areaLabel = computed(() => (isMunicipal.value ? townName.value || 'your town' : 'Agusan del Sur'))

  /** The office's name in page text */
  const officeLabel = computed(() => (isMunicipal.value ? 'Municipal PESO' : 'Provincial PESO'))

  /** A town picker's options: a Municipal PESO gets its own town only */
  const townOptions = <T extends { value: unknown }>(options: readonly T[]): T[] =>
    isMunicipal.value && townName.value ? options.filter((option) => option.value === townName.value) : [...options]

  return { isTownOffice, townName, areaLabel, officeLabel, townOptions }
}
