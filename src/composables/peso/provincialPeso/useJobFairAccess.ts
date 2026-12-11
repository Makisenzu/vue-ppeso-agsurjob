import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useJobFairParticipantStore } from '@/stores/peso/provincialPeso/jobFairParticipantStore'
import { usePesoScope } from '@/composables/peso/usePesoScope'

/**
 * Whether the signed-in PESO may add, edit or delete anything in the open job fair. A town's job fair
 * (municipality set) is run by its Municipal PESO: Provincial PESO only views it (migration 149).
 */
export function useJobFairAccess() {
  const { isMunicipal } = usePesoScope()
  const { jobFair } = storeToRefs(useJobFairParticipantStore())

  const canManageJobFair = computed(() => !!jobFair.value && (isMunicipal.value || !jobFair.value.municipality))

  return { canManageJobFair }
}
