import type { SearchSelectOption } from '@/types/common/searchSelect'
import type { SalaryGradeStepRow } from '@/types/common/referenceList'
import type { SalaryRate } from '@/types/common/jobVacancy'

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

export const SALARY_RATE_OPTIONS: SearchSelectOption[] = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'daily', label: 'Daily' },
  { value: 'hourly', label: 'Hourly' },
]

const RATE_UNIT: Record<SalaryRate, string> = { monthly: 'month', daily: 'day', hourly: 'hour' }

/** Digits and rate as the salary display text, e.g. "570", daily → "₱570 / day"; null when empty */
export const toSalaryText = (digits: string | null | undefined, rate: SalaryRate) =>
  digits ? `${pesoFormat.format(Number(digits))} / ${RATE_UNIT[rate]}` : null

/** The rate an older free-text salary names ("₱570 / day", "500 daily"); monthly otherwise */
export function parseSavedSalaryRate(text?: string | null): SalaryRate {
  if (/(day|daily)/i.test(text ?? '')) return 'daily'
  if (/(hour|hourly|hr)/i.test(text ?? '')) return 'hourly'
  return 'monthly'
}

type SavedSalary = { salary: string | null; salary_amount?: number | null; salary_rate?: string | null }

/** A saved vacancy's pay as form values; rows from before migration 135 are read from the `salary` text */
export function toSalaryFormValues(row: SavedSalary): { salary: string; salaryRate: SalaryRate } {
  if (row.salary_amount && row.salary_rate) {
    return { salary: toSalaryDigits(Math.round(row.salary_amount)), salaryRate: row.salary_rate as SalaryRate }
  }
  return { salary: parseSavedSalary(row.salary), salaryRate: parseSavedSalaryRate(row.salary) }
}

/** Form pay as job_vacancies columns: the amount, its rate and the display text (all null when empty) */
export function toSalaryColumns(digits: string | null | undefined, rate: SalaryRate) {
  return {
    salary: toSalaryText(digits, rate),
    salary_amount: digits ? Number(digits) : null,
    salary_rate: digits ? rate : null,
  }
}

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
