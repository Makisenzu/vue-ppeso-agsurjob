import type { SearchSelectOption } from '@/types/common/searchSelect'
import type { SalaryGradeStepRow } from '@/types/common/referenceList'

const pesoFormat = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 })

const groupFormat = new Intl.NumberFormat('en-PH', { maximumFractionDigits: 0 })

/** Longest salary the input takes (₱999,999,999) */
export const SALARY_MAX_DIGITS = 9

/** Whole pesos as digits only ('' when empty); a typed salary keeps no letters or symbols */
export const toSalaryDigits = (value?: string | number | null) =>
  String(value ?? '').replace(/\D/g, '').replace(/^0+/, '').slice(0, SALARY_MAX_DIGITS)

/** Digits shown with thousands separators while typing: "15000" → "15,000" */
export const formatSalaryDigits = (digits?: string | null) => (digits ? groupFormat.format(Number(digits)) : '')

/**
 * A saved salary as the input's digits. Older vacancies stored free text (e.g. "₱15,000 – ₱18,000"),
 * so only the first amount is kept, without its centavos.
 */
export const parseSavedSalary = (text?: string | null) => toSalaryDigits(text?.match(/\d[\d,]*/)?.[0])

/** Digits as the saved salary text, e.g. "42178" → "₱42,178 / month"; null when empty */
export const toMonthlySalaryText = (digits?: string | null) =>
  digits ? `${pesoFormat.format(Number(digits))} / month` : null

/** "None" first, then each Salary Grade with its Step 1 amount */
export function toSalaryGradeOptions(rows: readonly SalaryGradeStepRow[]): SearchSelectOption[] {
  const firstSteps = rows.filter((row) => row.step === 1)
  return [
    { value: '', label: 'None' },
    ...firstSteps.map((row) => ({
      value: String(row.salary_grade),
      label: `SG ${row.salary_grade}`,
      description: `from ${pesoFormat.format(row.monthly_salary)}`,
    })),
  ]
}

/** Steps of one grade (SG 33 has two) with their monthly amounts */
export function toSalaryStepOptions(rows: readonly SalaryGradeStepRow[], grade: string): SearchSelectOption[] {
  return rows
    .filter((row) => String(row.salary_grade) === grade)
    .map((row) => ({ value: String(row.step), label: `Step ${row.step}`, description: pesoFormat.format(row.monthly_salary) }))
}

export function findSalaryGradeStep(rows: readonly SalaryGradeStepRow[], grade: string, step: string) {
  return rows.find((row) => String(row.salary_grade) === grade && String(row.step) === step) ?? null
}
