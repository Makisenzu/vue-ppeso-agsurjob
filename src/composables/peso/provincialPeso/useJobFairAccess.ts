import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useJobFairParticipantStore } from '@/stores/peso/provincialPeso/jobFairParticipantStore'
import { usePesoScope } from '@/composables/peso/usePesoScope'
import { isSamePlace } from '@/helpers/peso/pesoScopeHelper'

/**
 * Whether the signed-in PESO may add, edit or delete anything in the open job fair, as the database allows
 * it (migrations 148, 149): a town's job fair (municipality set) only by that town's Municipal PESO;
 * Provincial PESO's own (municipality NULL) only by Provincial PESO. Everyone else only views it.
 */
export function useJobFairAccess() {
  const { isMunicipal, municipality } = usePesoScope()
  const { jobFair } = storeToRefs(useJobFairParticipantStore())

  const canManageJobFair = computed(() => {
    if (!jobFair.value) return false
    return isMunicipal.value ? isSamePlace(jobFair.value.municipality, municipality.value) : !jobFair.value.municipality
  })
  /** Who runs the job fair, for what a viewer who cannot change it is told ("San Francisco PESO") */
  const jobFairOwner = computed(() => (jobFair.value?.municipality ? `${jobFair.value.municipality} PESO` : 'Provincial PESO'))

  return { canManageJobFair, jobFairOwner }
}
