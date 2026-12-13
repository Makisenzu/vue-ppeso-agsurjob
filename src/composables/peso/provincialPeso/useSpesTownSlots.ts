import { computed, ref, watch, type Ref } from 'vue'
import { useToastAlert } from '@/composables/common/useToastAlert'
import { usePesoScope } from '@/composables/peso/usePesoScope'
import { spesSlotService } from '@/services/peso/provincialPeso/spesSlotService'
import type { SpesTownSlotUsage } from '@/types/peso/provincialPeso/spes'

/**
 * Municipal PESO → SPES dashboard: the town's slots for the selected year (migration 156). The town sets its own
 * slots; Provincial PESO may grant more. The database refuses an appointment past own + granted slots.
 */
export function useSpesTownSlots(selectedYear: Ref<number>, refreshOn?: () => unknown) {
  const { isMunicipal, municipality } = usePesoScope()
  const toastAlert = useToastAlert()

  const usage = ref<SpesTownSlotUsage | null>(null)
  const isLoading = ref(false)
  const isEditing = ref(false)
  const isSaving = ref(false)
  const ownSlotsInput = ref<number>(0)

  const remaining = computed(() => Math.max((usage.value?.total_slots ?? 0) - (usage.value?.used_slots ?? 0), 0))
  const usedPercent = computed(() => {
    const total = usage.value?.total_slots ?? 0
    return total ? Math.min(Math.round(((usage.value?.used_slots ?? 0) / total) * 100), 100) : 0
  })
  const isFull = computed(() => !!usage.value && usage.value.used_slots >= usage.value.total_slots)

  async function load() {
    if (!isMunicipal.value) return
    isLoading.value = true
    try {
      const rows = await spesSlotService.fetchUsage(selectedYear.value)
      usage.value = rows[0] ?? null
    } catch (err: unknown) {
      toastAlert.error('Could not load SPES slots', err instanceof Error ? err.message : String(err))
    } finally {
      isLoading.value = false
    }
  }

  function startEdit() {
    ownSlotsInput.value = usage.value?.own_slots ?? 0
    isEditing.value = true
  }

  function cancelEdit() {
    isEditing.value = false
  }

  async function saveOwnSlots() {
    const value = Math.floor(Number(ownSlotsInput.value))
    if (!Number.isFinite(value) || value < 0) {
      toastAlert.error('Enter a valid number', 'Slots must be 0 or more.')
      return
    }
    isSaving.value = true
    try {
      await spesSlotService.saveOwnSlots(municipality.value, selectedYear.value, value)
      isEditing.value = false
      toastAlert.success('SPES slots saved', `${value} slot${value === 1 ? '' : 's'} of your own for SPES ${selectedYear.value}.`)
      await load()
    } catch (err: unknown) {
      toastAlert.error('Could not save SPES slots', err instanceof Error ? err.message : String(err))
    } finally {
      isSaving.value = false
    }
  }

  watch(selectedYear, () => {
    isEditing.value = false
    void load()
  }, { immediate: true })

  // e.g. the year's appointment count: an appointment uses a slot
  if (refreshOn) watch(refreshOn, () => void load())

  return {
    showSlots: isMunicipal,
    usage,
    isLoading,
    isEditing,
    isSaving,
    ownSlotsInput,
    remaining,
    usedPercent,
    isFull,
    reloadSlots: load,
    startEdit,
    cancelEdit,
    saveOwnSlots,
  }
}
