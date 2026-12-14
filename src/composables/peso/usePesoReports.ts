import { computed, ref } from 'vue'
import { usePesoScope } from '@/composables/peso/usePesoScope'
import { reportsFor } from '@/helpers/peso/reportCatalog'
import type { ReportDefinition } from '@/types/peso/reports'

const ALL_CATEGORIES = 'All categories'

/**
 * The PESO Reports catalog (Provincial and Municipal): every report this office can generate, searchable
 * and grouped by category. The catalog is a fixed list in code (reportCatalog.ts), so it's filtered here.
 */
export function usePesoReports() {
  const { isMunicipal, pesoRoute } = usePesoScope()

  const reports = computed(() => reportsFor(isMunicipal.value ? 'municipal_peso' : 'provincial_peso'))

  const search = ref('')
  const category = ref(ALL_CATEGORIES)

  const categoryOptions = computed(() => [
    ALL_CATEGORIES,
    ...[...new Set(reports.value.map((report) => report.category))].sort((a, b) => a.localeCompare(b)),
  ])

  const filteredReports = computed(() => {
    const term = search.value.trim().toLowerCase()
    return reports.value.filter(
      (report) =>
        (category.value === ALL_CATEGORIES || report.category === category.value) &&
        (!term || `${report.title} ${report.description} ${report.category}`.toLowerCase().includes(term))
    )
  })

  /** Category headings with their reports, in catalog order */
  const groups = computed(() => {
    const byCategory = new Map<string, ReportDefinition[]>()
    for (const report of filteredReports.value) {
      byCategory.set(report.category, [...(byCategory.get(report.category) ?? []), report])
    }
    return [...byCategory.entries()].map(([name, items]) => ({ name, items }))
  })

  const hasFilters = computed(() => !!search.value.trim() || category.value !== ALL_CATEGORIES)
  function clearFilters() {
    search.value = ''
    category.value = ALL_CATEGORIES
  }

  /** The generate page of a report, inside this office's routes */
  const reportRoute = (report: ReportDefinition) => ({
    name: pesoRoute('provincial-peso-reports-generate'),
    params: { reportId: report.id },
  })

  return {
    subtitle: 'Pick a report to generate.',
    totalCount: computed(() => reports.value.length),
    search,
    category,
    categoryOptions,
    groups,
    resultCount: computed(() => filteredReports.value.length),
    hasFilters,
    clearFilters,
    reportRoute,
  }
}
