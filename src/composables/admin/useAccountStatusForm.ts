import { computed, ref, watch } from 'vue'
import { useStatusRemarks } from '@/composables/common/useStatusRemarks'

interface AccountStatusFormSource {
  status: string | null
  save: (status: string, remarks: string | null) => Promise<void>
}

/** Change an account's status; a rejection needs remarks, which the user gets in their notification */
export function useAccountStatusForm(source: AccountStatusFormSource) {
  const selectedStatus = ref(source.status || 'pending')
  const { remarks, remarksError, isRemarksRequired, remarksToSave, validateRemarks, resetRemarks } = useStatusRemarks(selectedStatus)

  watch(
    () => source.status,
    (status) => {
      selectedStatus.value = status || 'pending'
      resetRemarks()
    }
  )

  const isChanged = computed(() => selectedStatus.value !== source.status)

  async function submit() {
    if (!isChanged.value || !validateRemarks()) return
    try {
      await source.save(selectedStatus.value, remarksToSave.value)
    } catch {
      // The store already showed the error
    }
  }

  return { selectedStatus, remarks, remarksError, isRemarksRequired, isChanged, submit }
}
