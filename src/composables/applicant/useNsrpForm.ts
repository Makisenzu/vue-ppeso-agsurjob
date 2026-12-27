import { computed, inject, provide, type InjectionKey, type Ref } from 'vue'
import { useFieldArray, useForm } from 'vee-validate'
import { toTypedSchema } from '@vee-validate/zod'
import { calculateAge, MIN_SIGNUP_AGE, todayIsoDate } from '@/helpers/common/signupHelper'
import { useReferenceLists } from '@/composables/common/useReferenceLists'
import {
  UNDEREMPLOYMENT_REASON_OPTIONS,
  UNDEREMPLOYMENT_WANT_OPTIONS,
  WEEKLY_HOURS_OPTIONS,
  YES_NO_OPTIONS,
} from '@/helpers/applicant/underemploymentHelper'
import { isNsrpListFull } from '@/helpers/common/nsrpLimits'
import { minBirthdateIso, yearsAgoIso } from '@/helpers/common/dateRuleHelper'
import {
  APPOINTMENT_STATUS_OPTIONS,
  COMPLETION_CIVIL_STATUS_OPTIONS,
  COMPLETION_SEX_OPTIONS,
  DISABILITY_OPTIONS,
  EDUCATION_LEVEL_OPTIONS,
  EMPLOYMENT_STATUS_OPTIONS,
  EMPLOYMENT_TYPE_OPTIONS,
  JOB_TYPE_OPTIONS,
  LANGUAGE_ABILITIES,
  SKILL_OPTIONS,
  UNEMPLOYED_REASON_OPTIONS,
  createEducationEntry,
  createEligibilityEntry,
  createLanguageEntry,
  createTrainingEntry,
  createWorkEntry,
  getCompletionStepSchema,
  toCompletionValues,
  toggleListValue,
} from '@/helpers/applicant/applicantCompletionHelper'
import type {
  ApplicantCompletionValues,
  CompletionPersonalField,
  CompletionStepKey,
  EducationEntryForm,
  EligibilityEntryForm,
  LanguageEntryForm,
  TrainingEntryForm,
  WorkEntryForm,
} from '@/types/applicant/applicantCompletion'

/**
 * Shared NSRP form wiring for `applicants.applicants` — used by the complete-profile wizard and the
 * profile page editor. The schema follows `stepKey`, so only the section being edited is validated.
 * Call it in the page component's setup; the field sections read it back with `useNsrpFormContext()`.
 */
export function useNsrpForm(stepKey: Ref<CompletionStepKey>, requiredPersonal: Ref<CompletionPersonalField[]>) {
  const validationSchema = computed(() => toTypedSchema(getCompletionStepSchema(stepKey.value, requiredPersonal.value)))
  // The same lists as the PESO applicant entry form (core.religions, courses, eligibilities); "Others" lets the
  // applicant type one
  const { religionOptions, getCourseOptions, trainingOptions, eligibilityTitleOptions, isLoadingReferenceLists } =
    useReferenceLists()

  const { values: rawValues, errors, validate, resetForm, setFieldValue } = useForm<ApplicantCompletionValues>({
    validationSchema,
    initialValues: toCompletionValues(null),
    keepValuesOnUnmount: true,
  })

  /** Values with every key filled — vee-validate can report untouched / hidden fields as undefined. */
  const values = computed<ApplicantCompletionValues>(() => {
    const filled = toCompletionValues(null)
    for (const [key, value] of Object.entries(rawValues)) {
      if (value !== undefined && value !== null) Object.assign(filled, { [key]: value })
    }
    return filled
  })

  const { fields: educationFields, push: pushEducation, remove: removeEducation } =
    useFieldArray<EducationEntryForm>('educational_background')
  const { fields: trainingFields, push: pushTraining, remove: removeTraining } =
    useFieldArray<TrainingEntryForm>('vocational_trainings')
  const { fields: eligibilityFields, push: pushEligibility, remove: removeEligibility } =
    useFieldArray<EligibilityEntryForm>('eligibilities')
  const { fields: workFields, push: pushWork, remove: removeWork } = useFieldArray<WorkEntryForm>('work_experiences')
  const { fields: languageFields, push: pushLanguage, remove: removeLanguage } =
    useFieldArray<LanguageEntryForm>('language_proficiencies')

  const isEmployed = computed(() => values.value.employment_status === 'Employed')
  const isUnemployed = computed(() => values.value.employment_status === 'Unemployed')
  const isSelfEmployed = computed(() => isEmployed.value && values.value.employment_type === 'Self-employed')
  const isUnderemployed = computed(() => isEmployed.value && values.value.is_underemployed === 'Yes')
  const age = computed(() => calculateAge(values.value.date_of_birth))
  const needsPersonal = (field: CompletionPersonalField) => requiredPersonal.value.includes(field)

  /** List-level error (e.g. "Add at least one school"), shown above the entries. */
  const listError = (name: keyof ApplicantCompletionValues) => (errors.value as Record<string, string | undefined>)[name]

  // ─── Checkbox lists ───
  const toggleIn = (
    name: 'disabilities' | 'job_type_preference' | 'other_skills' | 'underemployment_wants' | 'underemployment_reasons',
  ) =>
    (item: string, checked: boolean | 'indeterminate') =>
      setFieldValue(name, toggleListValue(values.value[name], item, checked))

  // The printed form has room for only so many entries (nsrpLimits)
  const isTrainingsFull = computed(() => isNsrpListFull('trainings', trainingFields.value.length))
  const isEligibilitiesFull = computed(() => isNsrpListFull('eligibilities', eligibilityFields.value.length))
  const isWorkFull = computed(() => isNsrpListFull('workExperiences', workFields.value.length))

  /** Another level has another course list, so the picked course goes with it */
  const clearCourse = (index: number) =>
    setFieldValue(`educational_background[${index}].course` as never, '' as never)

  /** Sets (or clears) the supporting document of a training / eligibility entry. */
  const setEntryDocument = (
    list: 'vocational_trainings' | 'eligibilities',
    index: number,
    document: { path: string; name: string } | null,
  ) => {
    setFieldValue(`${list}[${index}].document_path` as never, (document?.path ?? '') as never)
    setFieldValue(`${list}[${index}].document_name` as never, (document?.name ?? '') as never)
  }

  return {
    // Form controls
    validate,
    resetForm,
    setEntryDocument,
    // State
    values,
    age,
    isEmployed,
    isUnemployed,
    isSelfEmployed,
    isUnderemployed,
    needsPersonal,
    listError,
    maxDate: todayIsoDate(),
    // Date of birth: at least MIN_SIGNUP_AGE and at most 100 years ago
    birthdateMin: minBirthdateIso(),
    birthdateMax: yearsAgoIso(MIN_SIGNUP_AGE),
    // Field arrays
    educationFields,
    addEducation: () => pushEducation(createEducationEntry()),
    removeEducation,
    trainingFields,
    isTrainingsFull,
    addTraining: () => {
      if (!isTrainingsFull.value) pushTraining(createTrainingEntry())
    },
    removeTraining,
    eligibilityFields,
    isEligibilitiesFull,
    addEligibility: () => {
      if (!isEligibilitiesFull.value) pushEligibility(createEligibilityEntry())
    },
    removeEligibility,
    workFields,
    isWorkFull,
    addWork: () => {
      if (!isWorkFull.value) pushWork(createWorkEntry())
    },
    removeWork,
    languageFields,
    /** Adds a language row by name (PESO entry style); returns false for a blank or duplicate name. */
    addLanguage: (name: string) => {
      const language = name.trim()
      const exists = values.value.language_proficiencies.some(
        (entry) => entry.language.trim().toLowerCase() === language.toLowerCase(),
      )
      if (!language || exists) return false
      pushLanguage(createLanguageEntry(language))
      return true
    },
    removeLanguage,
    // Checkbox lists
    toggleDisability: toggleIn('disabilities'),
    /** Multiple-choice questions after "underemployed? Yes" */
    underemploymentQuestions: [
      { name: 'underemployment_wants', label: 'What do you want?', options: UNDEREMPLOYMENT_WANT_OPTIONS, toggle: toggleIn('underemployment_wants') },
      { name: 'underemployment_reasons', label: 'Why?', options: UNDEREMPLOYMENT_REASON_OPTIONS, toggle: toggleIn('underemployment_reasons') },
    ] as const,
    toggleJobType: toggleIn('job_type_preference'),
    toggleSkill: toggleIn('other_skills'),
    // Options
    sexOptions: COMPLETION_SEX_OPTIONS,
    civilStatusOptions: COMPLETION_CIVIL_STATUS_OPTIONS,
    employmentStatusOptions: EMPLOYMENT_STATUS_OPTIONS,
    employmentTypeOptions: EMPLOYMENT_TYPE_OPTIONS,
    unemployedReasonOptions: UNEMPLOYED_REASON_OPTIONS,
    yesNoOptions: YES_NO_OPTIONS,
    weeklyHoursOptions: WEEKLY_HOURS_OPTIONS,
    educationLevelOptions: EDUCATION_LEVEL_OPTIONS,
    religionOptions,
    getCourseOptions,
    clearCourse,
    trainingOptions,
    appointmentStatusOptions: APPOINTMENT_STATUS_OPTIONS,
    disabilityOptions: DISABILITY_OPTIONS,
    jobTypeOptions: JOB_TYPE_OPTIONS,
    skillOptions: SKILL_OPTIONS,
    languageAbilities: LANGUAGE_ABILITIES,
    eligibilityTitleOptions,
    isLoadingReferenceLists,
  }
}

export type NsrpForm = ReturnType<typeof useNsrpForm>

const NSRP_FORM_KEY: InjectionKey<NsrpForm> = Symbol('nsrpForm')

/** Makes the form available to the NSRP field sections rendered below this component. */
export function provideNsrpForm(form: NsrpForm) {
  provide(NSRP_FORM_KEY, form)
}

/** Reads the form provided by the wizard or the profile editor. */
export function useNsrpFormContext(): NsrpForm {
  const form = inject(NSRP_FORM_KEY)
  if (!form) throw new Error('NSRP field sections must be rendered inside a component that calls provideNsrpForm().')
  return form
}

/** Scrolls the first invalid field into view — on phones it is often off-screen. */
export function focusFirstNsrpError() {
  const invalid = document.querySelector<HTMLElement>('[aria-invalid="true"], [data-list-error]')
  invalid?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  if (invalid instanceof HTMLInputElement || invalid instanceof HTMLSelectElement) invalid.focus({ preventScroll: true })
}
