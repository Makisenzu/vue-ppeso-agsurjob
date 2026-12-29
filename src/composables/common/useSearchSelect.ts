import { computed, ref, watch } from 'vue'
import {
  SEARCH_SELECT_RENDER_LIMIT,
  SEARCH_SELECT_SHORT_LIST_MAX,
  filterSearchSelectOptions,
  groupSearchSelectOptions,
  isSameSearchSelectValue,
  normalizeSearchSelectOptions,
  toSearchSelectKey,
} from '@/helpers/common/searchSelectHelper'
import type { SearchSelectOptionInput, SearchSelectValue } from '@/types/common/searchSelect'

type SearchSelectProps = {
  modelValue?: SearchSelectValue | null
  options: readonly SearchSelectOptionInput[]
  placeholder?: string
  limit?: number
  remote?: boolean
}
type SearchSelectEmit = {
  (e: 'update:modelValue', value: SearchSelectValue): void
  (e: 'search', term: string): void
}

/**
 * State for SearchSelect: filters the options by the typed search and renders at most `limit`
 * matches, so long lists (municipalities, barangays, applicants) never render in full.
 */
export function useSearchSelect(props: SearchSelectProps, emit: SearchSelectEmit) {
  const searchTerm = ref('')
  watch(searchTerm, (term) => emit('search', term))

  const allOptions = computed(() => normalizeSearchSelectOptions(props.options))

  /** 5 or fewer options: rendered as a plain Select with no search bar (never when more can be searched for) */
  const isShortList = computed(() => !props.remote && allOptions.value.length <= SEARCH_SELECT_SHORT_LIST_MAX)
  /** Every option, grouped, for the short-list Select */
  const allGroups = computed(() => groupSearchSelectOptions(allOptions.value))

  const selectedOption = computed(
    () => allOptions.value.find((option) => isSameSearchSelectValue(props.modelValue, option.value)) ?? null
  )

  const matches = computed(() => filterSearchSelectOptions(allOptions.value, searchTerm.value))
  const visibleGroups = computed(() =>
    groupSearchSelectOptions(matches.value.slice(0, props.limit ?? SEARCH_SELECT_RENDER_LIMIT))
  )
  /** Matches left out by the render limit */
  const hiddenCount = computed(() => Math.max(0, matches.value.length - (props.limit ?? SEARCH_SELECT_RENDER_LIMIT)))

  /**
   * A filter squeezed by a full-width search box beside it still shows its longest option
   * ("All Types", not "All..."): the trigger is at least that wide, up to 13rem and never past its container.
   */
  const triggerStyle = computed(() => {
    const longest = Math.max(props.placeholder?.length ?? 0, ...allOptions.value.map((option) => option.label.length))
    return { minWidth: `min(calc(${longest}ch + 3rem), 13rem, 100%)` }
  })

  /** Combobox items carry this key instead of the value: reka rejects '' and it unifies 1 / '1' */
  const selectedKey = computed(() => (selectedOption.value ? toSearchSelectKey(selectedOption.value.value) : undefined))

  function onSelect(key: unknown) {
    const option = allOptions.value.find((candidate) => toSearchSelectKey(candidate.value) === key)
    if (!option) return
    searchTerm.value = ''
    emit('update:modelValue', option.value)
  }

  /** A closed dropdown opens again with the full list */
  function onOpenChange(open: boolean) {
    if (!open) searchTerm.value = ''
  }

  return {
    isShortList,
    allGroups,
    searchTerm,
    selectedOption,
    selectedKey,
    visibleGroups,
    hiddenCount,
    triggerStyle,
    onSelect,
    onOpenChange,
  }
}
