import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { FileBarChart } from '@lucide/vue'
import type { SwipeAction } from '@/components/SwipeRow.vue'
import type { SwipeCard } from '@/types/common/swipeCard'
import { usePesoScope } from '@/composables/peso/usePesoScope'
import { REPORT_GROUPS, reportsFor } from '@/helpers/peso/reportCatalog'
import type { ReportDefinition } from '@/types/peso/reports'

/**
 * The PESO Reports catalog (Provincial and Municipal): one table per group (Applicant Reports, Employer
 * Reports, ...) listing the reports this office can generate. The catalog is a fixed list in code
 * (reportCatalog.ts), so it's searched here.
 */
export function usePesoReports() {
  const router = useRouter()
  const { isMunicipal, pesoRoute } = usePesoScope()

  const reports = computed(() => reportsFor(isMunicipal.value ? 'municipal_peso' : 'provincial_peso'))

  const search = ref('')
  const term = computed(() => search.value.trim().toLowerCase())

  /** Every group with its matching reports; while searching, groups without a match are hidden */
  const groups = computed(() =>
    REPORT_GROUPS.map((group) => ({
      ...group,
      reports: reports.value.filter(
        (report) =>
          report.group === group.id && (!term.value || `${report.title} ${group.title}`.toLowerCase().includes(term.value))
      ),
    })).filter((group) => !term.value || group.reports.length > 0)
  )

  /** The generate page of a report, inside this office's routes */
  const reportRoute = (report: ReportDefinition) => ({
    name: pesoRoute('provincial-peso-reports-generate'),
    params: { reportId: report.id },
  })

  // Each group's table folds away; all start closed, and a search opens every group so its matches show
  const opened = ref<Set<string>>(new Set())
  const isGroupOpen = (id: string) => !!term.value || opened.value.has(id)
  function setGroupOpen(id: string, open: boolean) {
    const next = new Set(opened.value)
    if (open) next.add(id)
    else next.delete(id)
    opened.value = next
  }

  const periodLabel = (report: ReportDefinition) => (report.usesDateRange === false ? 'As of today' : 'Date range')

  // Mobile cards (DESIGN.md 13.2): swipe left to generate
  const getCard = (report: ReportDefinition): SwipeCard => ({ title: report.title, subtitle: periodLabel(report) })
  const getSwipeActions = (report: ReportDefinition): SwipeAction[] => [
    { id: 'generate', label: 'Generate', icon: FileBarChart, onSelect: () => router.push(reportRoute(report)) },
  ]

  return {
    search,
    groups,
    noMatches: computed(() => !!term.value && groups.value.length === 0),
    reportRoute,
    isGroupOpen,
    setGroupOpen,
    periodLabel,
    getCard,
    getSwipeActions,
  }
}
