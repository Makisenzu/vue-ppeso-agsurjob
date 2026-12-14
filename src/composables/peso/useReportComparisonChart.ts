import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { countAxis, formatShare } from '@/helpers/peso/reportAnalysisHelper'
import type { ReportAnalysis } from '@/types/peso/reports'

/**
 * The report's comparison chart: horizontal grouped bars, one group per area, the two series side by side on
 * one count axis that starts at zero. Only layout numbers live here; the component draws them.
 */
export function useReportComparisonChart(analysis: MaybeRefOrGetter<ReportAnalysis | null | undefined>) {
  const scale = computed(() => {
    const bars = toValue(analysis)?.bars ?? []
    return countAxis(Math.max(0, ...bars.flatMap((bar) => [bar.a, bar.b])))
  })

  const width = (value: number) => `${(value / scale.value.max) * 100}%`

  const rows = computed(() => {
    const current = toValue(analysis)
    if (!current) return []
    const [a, b] = current.series
    return current.bars.map((bar) => ({
      area: bar.area,
      aWidth: width(bar.a),
      bWidth: width(bar.b),
      // Hover / focus card: the counts and their share of the area
      tooltip: [
        { key: 'a', label: a.label, value: bar.a.toLocaleString('en-PH'), share: formatShare(bar.a, bar.total) },
        { key: 'b', label: b.label, value: bar.b.toLocaleString('en-PH'), share: formatShare(bar.b, bar.total) },
      ],
      total: bar.total.toLocaleString('en-PH'),
      ariaLabel: `${bar.area}: ${a.label} ${bar.a}, ${b.label} ${bar.b}, total ${bar.total}`,
    }))
  })

  const ticks = computed(() =>
    scale.value.ticks.map((value) => ({ label: value.toLocaleString('en-PH'), left: width(value) }))
  )

  return { rows, ticks }
}
