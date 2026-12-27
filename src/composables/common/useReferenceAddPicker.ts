import { computed, ref } from 'vue'
import { resolveOptionName, searchOptions } from '@/helpers/common/jobPreferenceHelper'
import type { ReferenceOption } from '@/types/common/referenceList'

/** Options drawn at once: the occupation and town lists are long, typing narrows them */
const VISIBLE_LIMIT = 50

/** State for ReferenceAddPicker: each pick, or text typed under "Others", is emitted once as `add`. */
export function useReferenceAddPicker(
  props: { options: ReferenceOption[]; taken: readonly string[] },
  emit: (e: 'add', name: string) => void,
) {
  const searchTerm = ref('')
  const isSpecifying = ref(false)
  const otherText = ref('')
  const otherError = ref('')

  const othersOption = computed(() => props.options.find((option) => option.requiresSpecify) ?? null)
  const matches = computed(() => searchOptions(props.options, searchTerm.value, props.taken))
  const visibleOptions = computed(() => [
    ...matches.value.slice(0, VISIBLE_LIMIT),
    ...(othersOption.value ? [othersOption.value] : []),
  ])
  const hiddenCount = computed(() => Math.max(0, matches.value.length - VISIBLE_LIMIT))

  function closeOther() {
    isSpecifying.value = false
    otherText.value = ''
    otherError.value = ''
  }

  function onSelect(option: ReferenceOption | null) {
    if (!option) return
    if (option.requiresSpecify) {
      otherText.value = searchTerm.value.trim()
      otherError.value = ''
      isSpecifying.value = true
    } else {
      closeOther()
      emit('add', option.name)
    }
    searchTerm.value = ''
  }

  function addOther() {
    if (!otherText.value.trim()) return
    const name = resolveOptionName(props.options, otherText.value)
    if (props.taken.some((item) => item.toLowerCase() === name.toLowerCase())) {
      otherError.value = `${name} is already added.`
      return
    }
    closeOther()
    emit('add', name)
  }

  return { searchTerm, visibleOptions, hiddenCount, isSpecifying, otherText, otherError, onSelect, addOther, closeOther }
}
