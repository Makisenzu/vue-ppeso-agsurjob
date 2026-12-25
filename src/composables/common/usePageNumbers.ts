import { computed } from 'vue'

interface PageNumbersSource {
  page: number
  pageSize: number
  total: number
}

/** Page count, up to 5 page numbers around the current one, and the "Showing x to y" range */
export function usePageNumbers(source: PageNumbersSource) {
  const pageCount = computed(() => Math.max(Math.ceil(source.total / source.pageSize), 1))
  const visiblePages = computed<number[]>(() => {
    const windowSize = Math.min(5, pageCount.value)
    const start = Math.min(Math.max(1, source.page - 2), pageCount.value - windowSize + 1)
    return Array.from({ length: windowSize }, (_, i) => start + i)
  })
  const firstShown = computed(() => (source.total === 0 ? 0 : (source.page - 1) * source.pageSize + 1))
  const lastShown = computed(() => Math.min(source.page * source.pageSize, source.total))

  return { pageCount, visiblePages, firstShown, lastShown }
}
