import { computed } from 'vue'

interface PageNumbersSource {
  page: number
  pageSize: number
  total: number
}

/** Up to 5 page numbers around the current one */
export function pageWindow(page: number, pageCount: number): number[] {
  const size = Math.min(5, pageCount)
  const start = Math.min(Math.max(1, page - 2), pageCount - size + 1)
  return Array.from({ length: size }, (_, i) => start + i)
}

/** Page count, up to 5 page numbers around the current one, and the "Showing x to y" range */
export function usePageNumbers(source: PageNumbersSource) {
  const pageCount = computed(() => Math.max(Math.ceil(source.total / source.pageSize), 1))
  const visiblePages = computed<number[]>(() => pageWindow(source.page, pageCount.value))
  const firstShown = computed(() => (source.total === 0 ? 0 : (source.page - 1) * source.pageSize + 1))
  const lastShown = computed(() => Math.min(source.page * source.pageSize, source.total))

  return { pageCount, visiblePages, firstShown, lastShown }
}
