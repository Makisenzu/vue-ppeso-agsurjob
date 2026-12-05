import type { SearchSelectOption } from '@/types/common/searchSelect'
import type { SalaryGradeStepRow } from '@/types/common/referenceList'

const pesoFormat = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 })

/** Monthly salary as a vacancy's salary text, e.g. "₱42,178 / month" */
export const toMonthlySalaryText = (amount: number) => `${pesoFormat.format(amount)} / month`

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
