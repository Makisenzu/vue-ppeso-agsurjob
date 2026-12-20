import type { ReportCellValue } from '@/types/peso/reports'

/** The sum of one count column over a report's finished rows */
export function sumOf<K extends string>(rows: Record<K, number>[], key: K): number {
  return rows.reduce((total, row) => total + row[key], 0)
}

/** A report's "Total" row: the first column says Total, each count column is summed; null when there are no rows */
export function totalsRow<K extends string>(
  rows: Record<K, number>[],
  labelKey: string,
  keys: readonly K[]
): Record<string, ReportCellValue> | null {
  if (!rows.length) return null
  const totals: Record<string, ReportCellValue> = { [labelKey]: 'Total' }
  for (const key of keys) totals[key] = sumOf(rows, key)
  return totals
}

/** part ÷ whole as a percent with one decimal (62.4), or null when there is nothing to divide */
export function percentOf(part: number, whole: number): number | null {
  return whole ? Math.round((part / whole) * 1000) / 10 : null
}

/** "1 applicant has" / "3 applicants have": for notes */
export function countPhrase(count: number, singular: string, plural: string): string {
  return `${count.toLocaleString('en-PH')} ${count === 1 ? singular : plural}`
}
