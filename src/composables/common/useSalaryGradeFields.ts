import { computed, type Ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useReferenceListStore } from '@/stores/common/referenceListStore'
import {
  findSalaryGradeStep,
  toSalaryDigits,
  toSalaryGradeOptions,
  toSalaryStepOptions,
} from '@/helpers/common/salaryGradeHelper'

type SalaryGradeField = 'salary' | 'salaryStep'

/**
 * Salary Grade / Step pickers of a vacancy form (migrations 132 / 133). Picking a grade or step fills
 * the salary (digits, see SalaryInput) with that step's monthly amount from the schedule in effect today. Call the select
 * handlers after the field itself is updated (e.g. alongside vee-validate's `componentField`).
 */
export function useSalaryGradeFields(
  grade: Ref<string | undefined>,
  step: Ref<string | undefined>,
  setField: (field: SalaryGradeField, value: string) => void,
) {
  const store = useReferenceListStore()
  const { salaryGradeSteps } = storeToRefs(store)
  void store.loadReferenceLists()

  const salaryGradeOptions = computed(() => toSalaryGradeOptions(salaryGradeSteps.value))
  const salaryStepOptions = computed(() => toSalaryStepOptions(salaryGradeSteps.value, grade.value ?? ''))
  const hasSalaryGrade = computed(() => !!grade.value)

  function applyScheduledSalary(gradeValue: string, stepValue: string) {
    const row = findSalaryGradeStep(salaryGradeSteps.value, gradeValue, stepValue)
    if (row) setField('salary', toSalaryDigits(Math.round(row.monthly_salary)))
  }

  // Keeps the step if the new grade has it, else Step 1; "None" clears the step
  function selectSalaryGrade(value: unknown) {
    const nextGrade = String(value ?? '')
    const current = step.value ?? ''
    const nextStep = !nextGrade ? '' : findSalaryGradeStep(salaryGradeSteps.value, nextGrade, current) ? current : '1'
    setField('salaryStep', nextStep)
    applyScheduledSalary(nextGrade, nextStep)
  }

  function selectSalaryStep(value: unknown) {
    applyScheduledSalary(grade.value ?? '', String(value ?? ''))
  }

  return { salaryGradeOptions, salaryStepOptions, hasSalaryGrade, selectSalaryGrade, selectSalaryStep }
}
