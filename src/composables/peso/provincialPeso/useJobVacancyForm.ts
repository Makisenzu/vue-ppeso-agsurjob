import { computed, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute, useRouter, type RouteLocationRaw } from 'vue-router'
import { useForm } from 'vee-validate'
import { toTypedSchema } from '@vee-validate/zod'
import * as z from 'zod'
import { useJobFairParticipantStore } from '@/stores/peso/provincialPeso/jobFairParticipantStore'
import { useJobVacancyMatchingStore } from '@/stores/common/jobVacancyMatchingStore'
import { useSalaryGradeFields } from '@/composables/common/useSalaryGradeFields'
import { toSalaryColumns, toSalaryFormValues } from '@/helpers/common/salaryGradeHelper'
import { SALARY_RATES, type SalaryRate } from '@/types/common/jobVacancy'
import {
  jobVacancyRelatedCoursesSchema,
  jobVacancySkillsSchema,
  toJobVacancyMatching,
} from '@/helpers/common/jobVacancyHelper'
import type { JobVacancyMatching, JobVacancySkillValue } from '@/types/common/jobVacancy'
import {
  DISABILITY_TYPE_OPTIONS,
  NATURE_OF_WORK_OPTIONS,
  VACANCY_STATUSES,
  type DisabilityType,
  type JobFairVacancyDetails,
  type JobFairVacancyFormPayload,
  type JobVacancyDetailsFields,
} from '@/types/peso/provincialPeso/jobFair'
import { usePesoScope } from '@/composables/peso/usePesoScope'

const optionalText = z.string().trim().optional()

/** Plain text qualifications shown two per row */
const QUALIFICATION_FIELDS = [
  { name: 'educationalLevel', label: 'Educational Level', placeholder: 'e.g. College Graduate' },
  { name: 'eligibility', label: 'Eligibility', placeholder: 'e.g. CSC Professional' },
  { name: 'license', label: 'License', placeholder: 'e.g. Professional Driver’s License' },
  { name: 'certification', label: 'Certification', placeholder: 'e.g. TESDA NC II' },
] as const

const vacancySchema = toTypedSchema(
  z
    .object({
      positionTitle: z.string().trim().min(1, 'Position title is required.'),
      jobDescription: optionalText,
      natureOfWork: z.enum(NATURE_OF_WORK_OPTIONS),
      vacancyCount: z.coerce.number().int('Must be a whole number.').min(1, 'At least 1 opening.'),
      salary: z.string().trim().regex(/^\d*$/, 'Enter the salary as a number.').optional(),
      salaryRate: z.enum(SALARY_RATES),
      // Government positions only; '' = none. Picking one fills `salary` (migrations 132 / 133)
      salaryGrade: optionalText,
      salaryStep: optionalText,
      placeOfWork: optionalText,
      educationalLevel: optionalText,
      courseShsStrand: optionalText,
      workExperienceMonths: z.coerce.number().int('Must be a whole number.').min(0, 'Cannot be negative.'),
      eligibility: optionalText,
      license: optionalText,
      certification: optionalText,
      languages: optionalText,
      otherQualifications: optionalText,
      acceptsPwd: z.boolean(),
      pwdDisabilities: z.array(z.enum(DISABILITY_TYPE_OPTIONS)),
      pwdOtherDisability: optionalText,
      acceptsReturningOfw: z.boolean(),
      postingDate: optionalText,
      validUntil: optionalText,
      status: z.enum(VACANCY_STATUSES),
      // Every vacancy carries skills for applicant matching (migrations 084 / 085)
      skills: jobVacancySkillsSchema,
      relatedCourses: jobVacancyRelatedCoursesSchema,
    })
    // ISO yyyy-mm-dd strings compare correctly as plain strings
    .refine((v) => !v.salaryStep || !!v.salaryGrade, {
      message: 'Pick a salary grade first.',
      path: ['salaryStep'],
    })
    .refine((v) => !v.postingDate || !v.validUntil || v.validUntil >= v.postingDate, {
      message: 'Valid until cannot be before the posting date.',
      path: ['validUntil'],
    })
)

type VacancyFormValues = {
  positionTitle: string
  jobDescription: string
  natureOfWork: (typeof NATURE_OF_WORK_OPTIONS)[number]
  vacancyCount: number
  salary: string
  salaryRate: SalaryRate
  salaryGrade: string
  salaryStep: string
  placeOfWork: string
  educationalLevel: string
  courseShsStrand: string
  workExperienceMonths: number
  eligibility: string
  license: string
  certification: string
  languages: string
  otherQualifications: string
  acceptsPwd: boolean
  pwdDisabilities: DisabilityType[]
  pwdOtherDisability: string
  acceptsReturningOfw: boolean
  postingDate: string
  validUntil: string
  status: (typeof VACANCY_STATUSES)[number]
  skills: JobVacancySkillValue[]
  relatedCourses: string[]
}

const INITIAL_VALUES: VacancyFormValues = {
  positionTitle: '',
  jobDescription: '',
  natureOfWork: 'Permanent',
  vacancyCount: 1,
  salary: '',
  salaryRate: 'monthly',
  salaryGrade: '',
  salaryStep: '',
  placeOfWork: '',
  educationalLevel: '',
  courseShsStrand: '',
  workExperienceMonths: 0,
  eligibility: '',
  license: '',
  certification: '',
  languages: '',
  otherQualifications: '',
  acceptsPwd: false,
  pwdDisabilities: [],
  pwdOtherDisability: '',
  acceptsReturningOfw: false,
  postingDate: '',
  validUntil: '',
  status: 'open',
  skills: [],
  relatedCourses: [],
}

const joinList = (items?: string[] | null) => (items ?? []).join(', ')
const splitList = (value?: string) => {
  const items = (value ?? '').split(',').map((item) => item.trim()).filter(Boolean)
  return items.length ? items : null
}
const orNull = (value?: string | null) => (value && value.trim() ? value.trim() : null)

function toFormValues(row: JobFairVacancyDetails, matching: JobVacancyMatching): VacancyFormValues {
  const status = row.status
  return {
    positionTitle: row.position_title,
    jobDescription: row.job_description ?? '',
    natureOfWork: row.nature_of_work,
    vacancyCount: row.vacancy_count ?? 1,
    ...toSalaryFormValues(row),
    salaryGrade: row.salary_grade ? String(row.salary_grade) : '',
    salaryStep: row.salary_grade && row.salary_step ? String(row.salary_step) : '',
    placeOfWork: row.place_of_work ?? '',
    educationalLevel: row.educational_level ?? '',
    courseShsStrand: row.course_shs_strand ?? '',
    workExperienceMonths: row.work_experience_months ?? 0,
    eligibility: row.eligibility ?? '',
    license: row.license ?? '',
    certification: row.certification ?? '',
    languages: joinList(row.language_dialect_spoken),
    otherQualifications: joinList(row.other_qualifications),
    acceptsPwd: row.accepts_pwd ?? false,
    pwdDisabilities: row.pwd_disabilities ?? [],
    pwdOtherDisability: row.pwd_other_disability ?? '',
    acceptsReturningOfw: row.accepts_returning_ofw ?? false,
    postingDate: row.posting_date?.slice(0, 10) ?? '',
    validUntil: row.valid_until?.slice(0, 10) ?? '',
    status,
    skills: matching.skills.map((skill) => ({ name: skill.skill_name, isRequired: skill.is_required })),
    relatedCourses: [...matching.related_courses],
  }
}

/**
 * Add / Edit Vacancy page for a job fair employer (routes provincial-peso-job-fair-vacancy-new / -edit).
 * The vacancy comes from the route, so the page also works after a reload; saving returns to the
 * employer's vacancies.
 */
export function useJobVacancyForm() {
  const { pesoRoute } = usePesoScope()
  const route = useRoute()
  const router = useRouter()
  const store = useJobFairParticipantStore()
  const matchingStore = useJobVacancyMatchingStore()
  const { participant, vacancies, isVacanciesLoading, isSubmitting } = storeToRefs(store)
  const { loadParticipantVacancies, createVacancy, updateVacancy } = store

  const jobFairId = computed(() => String(route.params.jobFairId ?? ''))
  const participantId = computed(() => String(route.params.participantId ?? ''))
  const vacancyId = computed(() => (route.params.vacancyId ? String(route.params.vacancyId) : null))
  const backTo = computed<RouteLocationRaw>(() => ({
    name: pesoRoute('provincial-peso-job-fair-participant-vacancies'),
    params: { jobFairId: jobFairId.value, participantId: participantId.value },
  }))
  const editingVacancy = computed(() =>
    vacancyId.value ? (vacancies.value.find((row) => row.id === vacancyId.value) ?? null) : null
  )
  const isNotFound = computed(() => vacancyId.value !== null && !isVacanciesLoading.value && !editingVacancy.value)

  const { handleSubmit, resetForm, values, setFieldValue } = useForm({
    validationSchema: vacancySchema,
    initialValues: INITIAL_VALUES,
  })

  const isEditMode = computed(() => vacancyId.value !== null)
  const acceptsPwd = computed(() => values.acceptsPwd === true)
  const hasOtherDisability = computed(() => values.pwdDisabilities?.includes('Others') ?? false)

  /** Loads the employer and its vacancies when they are not in the store yet (reload, shared link) */
  async function ensureVacancies() {
    if (!jobFairId.value || !participantId.value) return
    if (participant.value?.id !== participantId.value || (vacancyId.value && !editingVacancy.value)) {
      await loadParticipantVacancies(jobFairId.value, participantId.value)
    }
  }

  // Fill the form with the vacancy in the route and its skills (or blank values) once it is available
  async function fillForm() {
    const editing = editingVacancy.value
    if (!editing) {
      resetForm({ values: INITIAL_VALUES })
      return
    }
    resetForm({ values: toFormValues(editing, { skills: [], related_courses: [] }) })
    const matching = await matchingStore.loadMatching(editing.job_vacancy_id)
    if (editingVacancy.value?.id === editing.id) resetForm({ values: toFormValues(editing, matching) })
  }

  watch([jobFairId, participantId, vacancyId], () => void ensureVacancies(), { immediate: true })
  watch(() => editingVacancy.value?.id, () => void fillForm(), { immediate: true })

  const cancel = () => router.push(backTo.value)

  // ─── Salary Grade ───
  const salaryGradeFields = useSalaryGradeFields(
    computed(() => values.salaryGrade),
    computed(() => values.salaryStep),
    (field, value) => setFieldValue(field, value),
  )

  const toggleDisability = (option: DisabilityType, checked: boolean) => {
    const current = values.pwdDisabilities ?? []
    setFieldValue(
      'pwdDisabilities',
      checked ? [...new Set([...current, option])] : current.filter((item) => item !== option)
    )
  }

  const submitVacancy = handleSubmit(async (formValues) => {
    if (!participant.value) return

    const vacancy: JobVacancyDetailsFields = {
      position_title: formValues.positionTitle,
      job_description: orNull(formValues.jobDescription),
      nature_of_work: formValues.natureOfWork,
      ...toSalaryColumns(formValues.salary, formValues.salaryRate),
      salary_grade: formValues.salaryGrade ? Number(formValues.salaryGrade) : null,
      salary_step: formValues.salaryGrade && formValues.salaryStep ? Number(formValues.salaryStep) : null,
      place_of_work: orNull(formValues.placeOfWork),
      educational_level: orNull(formValues.educationalLevel),
      course_shs_strand: orNull(formValues.courseShsStrand),
      work_experience_months: formValues.workExperienceMonths,
      eligibility: orNull(formValues.eligibility),
      license: orNull(formValues.license),
      certification: orNull(formValues.certification),
      language_dialect_spoken: splitList(formValues.languages),
      other_qualifications: splitList(formValues.otherQualifications),
      accepts_pwd: formValues.acceptsPwd,
      // PWD details only apply when the vacancy accepts PWD applicants.
      pwd_disabilities: formValues.acceptsPwd && formValues.pwdDisabilities.length ? formValues.pwdDisabilities : null,
      pwd_other_disability:
        formValues.acceptsPwd && formValues.pwdDisabilities.includes('Others') ? orNull(formValues.pwdOtherDisability) : null,
      accepts_returning_ofw: formValues.acceptsReturningOfw,
      posting_date: orNull(formValues.postingDate),
      valid_until: orNull(formValues.validUntil),
    }
    // Openings and status belong to this job fair's offer of the vacancy
    const payload: JobFairVacancyFormPayload = {
      vacancy,
      vacancy_count: formValues.vacancyCount,
      status: formValues.status,
      matching: toJobVacancyMatching({ ...formValues, courseShsStrand: formValues.courseShsStrand ?? '' }),
    }

    const saved = editingVacancy.value
      ? await updateVacancy(editingVacancy.value, payload)
      : await createVacancy(participant.value.id, payload)
    if (saved) await router.push(backTo.value)
  })

  return {
    backTo,
    participant,
    isLoading: isVacanciesLoading,
    isNotFound,
    cancel,
    qualificationFields: QUALIFICATION_FIELDS,
    isSubmitting,
    isLoadingSkills: computed(() => matchingStore.isLoading),
    isEditMode,
    acceptsPwd,
    hasOtherDisability,
    formValues: values,
    toggleDisability,
    submitVacancy,
    natureOfWorkOptions: NATURE_OF_WORK_OPTIONS,
    ...salaryGradeFields,
    disabilityOptions: DISABILITY_TYPE_OPTIONS,
    statusOptions: VACANCY_STATUSES,
  }
}
