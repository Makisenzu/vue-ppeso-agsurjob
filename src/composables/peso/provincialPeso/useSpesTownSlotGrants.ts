import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useToastAlert } from '@/composables/common/useToastAlert'
import { spesSlotService } from '@/services/peso/provincialPeso/spesSlotService'
import type { SpesTownSlotUsage } from '@/types/peso/provincialPeso/spes'

/**
 * Provincial PESO → SPES → Town Slots (migration 156): every town's SPES slots for a year, and the slots Provincial
 * PESO grants a town when its department head decides to. Counts only: a town's beneficiaries stay the town's.
 * One town is granted at a time, in a Sheet on this page.
 */
export function useSpesTownSlotGrants() {
  const router = useRouter()
  const toastAlert = useToastAlert()

  const currentYear = new Date().getFullYear()
  const selectedYear = ref(currentYear)
  const yearOptions = computed(() =>
    [currentYear + 1, currentYear, currentYear - 1, currentYear - 2].map((y) => ({ value: String(y), label: `SPES ${y}` })),
  )

  const rows = ref<SpesTownSlotUsage[]>([])
  const isLoading = ref(false)
  const errorMessage = ref<string | null>(null)

  const totals = computed(() =>
    rows.value.reduce(
      (sum, r) => ({
        own: sum.own + r.own_slots,
        granted: sum.granted + r.granted_slots,
        total: sum.total + r.total_slots,
        used: sum.used + r.used_slots,
      }),
      { own: 0, granted: 0, total: 0, used: 0 },
    ),
  )

  async function load() {
    isLoading.value = true
    errorMessage.value = null
    try {
      rows.value = await spesSlotService.fetchUsage(selectedYear.value)
    } catch (err: unknown) {
      errorMessage.value = err instanceof Error ? err.message : String(err)
    } finally {
      isLoading.value = false
    }
  }

  const onYearChange = (value: string | number) => {
    const year = Number(value)
    if (Number.isFinite(year)) selectedYear.value = year
  }

  const remainingOf = (row: SpesTownSlotUsage) => Math.max(row.total_slots - row.used_slots, 0)

  // ─── Grant Sheet (one town) ───
  const grantRow = ref<SpesTownSlotUsage | null>(null)
  const grantedInput = ref<number>(0)
  const remarksInput = ref('')
  const isSaving = ref(false)

  const isGrantOpen = computed({
    get: () => grantRow.value !== null,
    set: (open: boolean) => {
      if (!open) grantRow.value = null
    },
  })

  function openGrant(row: SpesTownSlotUsage) {
    grantRow.value = row
    grantedInput.value = row.granted_slots
    remarksInput.value = row.grant_remarks ?? ''
  }

  async function saveGrant() {
    const row = grantRow.value
    if (!row) return
    const value = Math.floor(Number(grantedInput.value))
    if (!Number.isFinite(value) || value < 0) {
      toastAlert.error('Enter a valid number', 'Granted slots must be 0 or more.')
      return
    }
    isSaving.value = true
    try {
      await spesSlotService.grantSlots(row.municipality, selectedYear.value, value, remarksInput.value.trim() || null)
      toastAlert.success('Slots granted', `${row.municipality} now has ${row.own_slots + value} SPES slots for ${selectedYear.value}.`)
      grantRow.value = null
      await load()
    } catch (err: unknown) {
      toastAlert.error('Could not grant slots', err instanceof Error ? err.message : String(err))
    } finally {
      isSaving.value = false
    }
  }

  const goBack = () => router.push({ name: 'provincial-peso-spes' })

  watch(selectedYear, () => void load(), { immediate: true })

  return {
    selectedYear,
    yearOptions,
    rows,
    totals,
    isLoading,
    errorMessage,
    reload: load,
    onYearChange,
    remainingOf,
    grantRow,
    grantedInput,
    remarksInput,
    isSaving,
    isGrantOpen,
    openGrant,
    saveGrant,
    goBack,
  }
}
