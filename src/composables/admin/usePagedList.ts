import { computed, onMounted, watch, type Ref } from 'vue'
import { useDebounceFn } from '@vueuse/core'

interface PagedListOptions<Filters> {
  filters: Ref<Filters>
  page: Ref<number>
  defaults: Filters
  /** Loads the current page with the current filters from the database */
  load: () => Promise<unknown>
  isEmpty: () => boolean
}

/** Filters + pages of a list read from the database: search waits for a typing pause, a new filter starts at page 1 */
export function usePagedList<Filters extends { search: string; sort: string }>(options: PagedListOptions<Filters>) {
  const { filters, page, defaults } = options

  async function load() {
    await options.load()
    // The last row of the last page is gone (deleted): start over instead of showing an empty page
    if (options.isEmpty() && page.value > 1) page.value = 1
  }
  const loadDebounced = useDebounceFn(load, 300)

  watch(
    () => ({ ...filters.value }),
    (next, previous) => {
      if (page.value !== 1) page.value = 1 // the page watcher loads it
      else if (next.search !== previous.search) void loadDebounced()
      else void load()
    }
  )
  watch(page, () => void load())
  onMounted(() => void load())

  const hasFilters = computed(() =>
    (Object.keys(defaults) as (keyof Filters)[]).some((key) => key !== 'sort' && filters.value[key] !== defaults[key])
  )
  /** Clears the filters but keeps the sort order */
  function clearFilters() {
    filters.value = { ...defaults, sort: filters.value.sort }
  }

  return { hasFilters, clearFilters }
}
