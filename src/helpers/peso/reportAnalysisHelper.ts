import type { ReportAnalysis, ReportBar } from '@/types/peso/reports'

/** Areas smaller than this are left out of the highest / lowest rate findings, so 1 of 1 isn't "100%" */
const MIN_AREA_SIZE_FOR_RATES = 5

const count = (value: number) => value.toLocaleString('en-PH')

/** 'Municipality', 3 → 'municipalities'; 'Barangay', 1 → 'barangay' */
function areaNoun(label: string, n: number): string {
  const noun = label.toLowerCase()
  if (n === 1) return noun
  return /[^aeiou]y$/.test(noun) ? `${noun.slice(0, -1)}ies` : `${noun}s`
}

/** A count axis from zero: 4 round steps (1, 2, 2.5 or 5 × 10ⁿ) that reach the largest bar; screen and PDF */
export function countAxis(largest: number, tickCount = 4): { max: number; ticks: number[] } {
  const raw = Math.ceil(Math.max(0, largest) / tickCount)
  const power = raw > 0 ? 10 ** Math.floor(Math.log10(raw)) : 1
  const step = Math.max(1, ([1, 2, 2.5, 5, 10].find((multiple) => multiple * power >= raw) ?? 10) * power)
  const max = Math.max(step, Math.ceil(largest / step) * step)
  return { max, ticks: Array.from({ length: Math.round(max / step) + 1 }, (_, index) => index * step) }
}

/** 62.4% (one decimal, none when whole); 0% when there is nothing to divide */
export function formatShare(part: number, whole: number): string {
  if (!whole) return '0%'
  return `${(Math.round((part / whole) * 1000) / 10).toLocaleString('en-PH')}%`
}

interface ComparisonOptions {
  /** e.g. 'Municipality' or 'Barangay' */
  areaLabel: string
  /** The two counts compared, in chart order (blue, then orange) */
  a: { label: string }
  b: { label: string }
  /** Which series the rate findings are about, with their wording */
  focus: 'a' | 'b'
  highestRate: string
  lowestRate: string
  /** How a count of the focus series reads in a sentence, e.g. 'unemployed applicants' */
  focusNoun: string
  /** What is counted, plural: 'applicants' when left out ('employers', 'vacancy slots') */
  countNoun?: string
}

/**
 * The analysis of a report that compares two counts per area (employed vs unemployed, male vs female):
 * overall shares, the areas that stand out, and the bars of the chart. Works on the report's finished rows
 * (one per municipality / barangay), never on applicant records.
 */
export function buildComparisonAnalysis(bars: ReportBar[], options: ComparisonOptions): ReportAnalysis | null {
  const total = bars.reduce((sum, bar) => sum + bar.total, 0)
  if (!total) return null
  const noun = options.countNoun ?? 'applicants'

  const a = bars.reduce((sum, bar) => sum + bar.a, 0)
  const b = bars.reduce((sum, bar) => sum + bar.b, 0)
  const focusTotal = options.focus === 'a' ? a : b
  const focusOf = (bar: ReportBar) => (options.focus === 'a' ? bar.a : bar.b)

  const findings = [
    `${formatShare(a, total)} are ${options.a.label.toLowerCase()} and ${formatShare(b, total)} are ${options.b.label.toLowerCase()} (${count(total)} ${noun}).`,
  ]

  // Named areas only: "Barangay not set" and "Other courses" aren't one place or course to compare
  const named = bars.filter((bar) => !/not set$|^other courses$/i.test(bar.area))
  if (named.length > 1) {
    const mostFocus = [...named].sort((x, y) => focusOf(y) - focusOf(x))[0]
    if (mostFocus && focusOf(mostFocus) > 0) {
      findings.push(`Most ${options.focusNoun}: ${mostFocus.area} (${count(focusOf(mostFocus))}).`)
    }

    const sizable = named.filter((bar) => bar.total >= MIN_AREA_SIZE_FOR_RATES)
    const rated = (sizable.length > 1 ? sizable : named).map((bar) => ({ bar, rate: focusOf(bar) / bar.total }))
    if (rated.length > 1) {
      rated.sort((x, y) => y.rate - x.rate)
      const highest = rated[0]!
      const lowest = rated[rated.length - 1]!
      if (highest.rate !== lowest.rate) {
        findings.push(
          `${options.highestRate}: ${highest.bar.area} (${formatShare(focusOf(highest.bar), highest.bar.total)}, ${count(focusOf(highest.bar))} of ${count(highest.bar.total)}).`,
          `${options.lowestRate}: ${lowest.bar.area} (${formatShare(focusOf(lowest.bar), lowest.bar.total)}, ${count(focusOf(lowest.bar))} of ${count(lowest.bar.total)}).`
        )
      }
    }
  }

  return {
    series: [
      { key: 'a', label: options.a.label },
      { key: 'b', label: options.b.label },
    ],
    highlights: [
      { label: `Total ${noun}`, value: count(total), detail: `${count(bars.length)} ${areaNoun(options.areaLabel, bars.length)}` },
      { label: options.a.label, value: formatShare(a, total), detail: `${count(a)} of ${count(total)}` },
      { label: options.b.label, value: formatShare(b, total), detail: `${count(b)} of ${count(total)}` },
    ],
    findings: focusTotal ? findings : findings.slice(0, 1),
    bars,
    areaLabel: options.areaLabel,
    chartTitle: `${noun.charAt(0).toUpperCase()}${noun.slice(1)} per ${options.areaLabel.toLowerCase()}`,
  }
}
