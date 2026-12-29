import { watch, type Ref } from 'vue'
import { useDebounceFn } from '@vueuse/core'
import type { ColumnFiltersState, PaginationState, SortingState } from '@tanstack/vue-table'

interface ServerTableState {
  /** The page on screen; a new array each time one is loaded */
  rows: Ref<unknown[]>
  columnFilters: Ref<ColumnFiltersState>
  sorting: Ref<SortingState>
  pagination: Ref<PaginationState>
}

/**
 * Loads the matching page of a table whose filters, order and paging run in the database. A new filter or order
 * starts again from the first page; typing in the search column waits for a pause. `load` drops older answers itself.
 */
export function useServerTablePaging(
  { rows, columnFilters, sorting, pagination }: ServerTableState,
  searchColumnId: string,
  load: () => Promise<void>,
) {
  const loadDebounced = useDebounceFn(load, 300)
  const valueOf = (filters: ColumnFiltersState | undefined, id: string) => filters?.find((filter) => filter.id === id)?.value

  /** A column filter as trimmed text, '' when not set */
  const filterText = (columnId: string) => {
    const value = valueOf(columnFilters.value, columnId)
    return typeof value === 'string' ? value.trim() : ''
  }

  watch([columnFilters, sorting], ([filters], [previousFilters]) => {
    if (pagination.value.pageIndex !== 0) {
      pagination.value = { ...pagination.value, pageIndex: 0 }
      return // the pagination watcher loads it
    }
    if (valueOf(filters, searchColumnId) !== valueOf(previousFilters, searchColumnId)) void loadDebounced()
    else void load()
  })
  watch(pagination, () => void load())

  // The last rows of the last page were removed: step back
  watch(rows, (page) => {
    if (page.length === 0 && pagination.value.pageIndex > 0) {
      pagination.value = { ...pagination.value, pageIndex: pagination.value.pageIndex - 1 }
    }
  })

  return { filterText }
}
