import { computed } from 'vue'
import { usePesoScope } from '@/composables/peso/usePesoScope'

export type GipFund = 'PGAS' | 'DOLE'

/**
 * Which GIP funds the signed-in office uses. Every Municipal PESO intern is funded by DOLE (migration 156 sets it
 * in the database too); only Provincial PESO has two funds, PGAS and DOLE.
 */
export function useGipFunding() {
  const { isMunicipal } = usePesoScope()

  /** True when the office has DOLE only: no PGAS choices, charts or filters */
  const isDoleOnly = computed(() => isMunicipal.value)

  /** The fund a new deployment starts with */
  const defaultFund = computed<GipFund>(() => (isMunicipal.value ? 'DOLE' : 'PGAS'))

  const allowsFund = (fund: string) => !isMunicipal.value || fund === 'DOLE'

  /** Keeps only the options the office may pick */
  const fundOptions = <T extends { value: string }>(options: readonly T[]): T[] => options.filter((o) => allowsFund(o.value))

  return { isDoleOnly, defaultFund, allowsFund, fundOptions }
}
