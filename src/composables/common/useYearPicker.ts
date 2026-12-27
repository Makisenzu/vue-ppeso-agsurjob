import { computed, ref } from 'vue'

type YearPickerProps = { modelValue?: string | number | null; min?: number; max?: number }
type YearPickerEmit = (e: 'update:modelValue', value: string) => void

/** Years shown at once: a page of 4 columns by 5 rows */
const PAGE_SIZE = 20

/** State for YearPickerField. The model stays plain text ("2024"), blank when no year is picked. */
export function useYearPicker(props: YearPickerProps, emit: YearPickerEmit) {
  const maxYear = computed(() => props.max ?? new Date().getFullYear())
  const minYear = computed(() => props.min ?? maxYear.value - 80)

  const label = computed(() => String(props.modelValue ?? '').trim())

  // Pages count back from the latest year, so the newest years are on the first one
  const page = ref(0)
  const lastPage = computed(() => Math.floor((maxYear.value - minYear.value) / PAGE_SIZE))

  const years = computed(() => {
    const newest = maxYear.value - page.value * PAGE_SIZE
    return Array.from({ length: PAGE_SIZE }, (_, i) => newest - PAGE_SIZE + 1 + i).filter((year) => year >= minYear.value)
  })
  const rangeLabel = computed(() => `${years.value[0]} – ${years.value[years.value.length - 1]}`)

  /** Opens on the page holding the picked year */
  function onOpenChange(isOpen: boolean) {
    if (!isOpen) return
    const picked = Number(label.value)
    const isInRange = picked >= minYear.value && picked <= maxYear.value
    page.value = isInRange ? Math.floor((maxYear.value - picked) / PAGE_SIZE) : 0
  }

  return {
    label,
    years,
    rangeLabel,
    canGoOlder: computed(() => page.value < lastPage.value),
    canGoNewer: computed(() => page.value > 0),
    goOlder: () => page.value++,
    goNewer: () => page.value--,
    onOpenChange,
    select: (year: number) => emit('update:modelValue', String(year)),
    clear: () => emit('update:modelValue', ''),
  }
}
