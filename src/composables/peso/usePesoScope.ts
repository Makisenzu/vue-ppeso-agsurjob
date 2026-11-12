import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useAuthStore } from '@/stores/common/auth'

const PROVINCIAL_PREFIX = 'provincial-peso-'
const MUNICIPAL_PREFIX = 'municipal-peso-'

/**
 * Which PESO is using a shared page. Municipal PESO reuses Provincial PESO pages for its own town
 * (migration 125): the database already limits the rows, this only adapts the page around them —
 * links stay inside /municipal-peso, the town filter is fixed, and province-only actions are hidden.
 */
export function usePesoScope() {
  const { userRole, profile } = storeToRefs(useAuthStore())

  const isMunicipal = computed(() => userRole.value === 'municipal_peso')

  /** The Municipal PESO's town as admin set it on the account ('' for Provincial PESO or a town-less account) */
  const municipality = computed(() => (isMunicipal.value ? profile.value?.geographic?.trim() ?? '' : ''))

  /** Provincial PESO only: deleting registry records, program slots, province-wide views */
  const isProvincial = computed(() => !isMunicipal.value)

  /** 'provincial-peso-entry' → 'municipal-peso-entry' for a Municipal PESO; unchanged otherwise */
  function pesoRoute(name: string): string {
    return isMunicipal.value && name.startsWith(PROVINCIAL_PREFIX)
      ? MUNICIPAL_PREFIX + name.slice(PROVINCIAL_PREFIX.length)
      : name
  }

  return { isMunicipal, isProvincial, municipality, pesoRoute }
}
