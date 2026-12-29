import { computed, nextTick, ref, shallowRef, watch, onMounted, type Ref } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { watchDebounced } from '@vueuse/core'
import {
  Briefcase,
  Compass,
  GraduationCap,
  Sparkles,
  User,
  Wrench,
} from '@lucide/vue'
import { useAuth } from '@/composables/common/useAuth'
import { useToastAlert } from '@/composables/common/useToastAlert'
import { usePsgc } from '@/composables/common/usePsgc'
import { useReferenceLists } from '@/composables/common/useReferenceLists'
import { formatDisplayDate } from '@/helpers/common/dateFormatHelper'
import { birthdateIssue, isFutureDay, todayIso } from '@/helpers/common/dateRuleHelper'
import { DEFAULT_LANGUAGES, JOB_TYPE_OPTIONS } from '@/helpers/common/jobPreferenceHelper'
import { isNsrpListFull } from '@/helpers/common/nsrpLimits'
import { useApplicantEntryStore } from '@/stores/peso/provincialPeso/applicantEntryStore'
import type {
  ApplicantInsert,
  EducationalBackgroundItem,
  EligibilityItem,
  LanguageProficiencyItem,
  VocationalTrainingItem,
  WorkExperienceItem,
  ExistingApplicantMatch,
  DuplicateResolutionChoice,
} from '@/types/peso/provincialPeso/applicantEntry'
import {
  maskDateOfBirthInput,
  isValidMMDDYYYY,
  parseMMDDYYYYToISO,
  parseISOToMMDDYYYY,
  calculateAgeFromDateString,
} from '@/helpers/peso/provincialPeso/applicantEntryHelper'
import { usePesoScope } from '@/composables/peso/usePesoScope'
import { useReferralTargets } from '@/composables/peso/useReferralTargets'
import { registeredElsewhereMessage } from '@/helpers/peso/pesoScopeHelper'
import type { RegistrationPayload } from '@/types/peso/registrationLink'

export interface PsgcLocationEntity {
  code: string
  name: string
}

export const DISABILITY_OPTIONS: readonly string[] = [
  'Visual',
  'Hearing',
  'Speech',
  'Physical / Orthopedic',
  'Mental / Psychosocial',
  'Chronic Illness / Learning Disability',
]

export { JOB_TYPE_OPTIONS }

const createDefaultLanguages = (): LanguageProficiencyItem[] =>
  DEFAULT_LANGUAGES.map((language) => ({ language, read: true, write: true, speak: true, understand: true }))

/** Not in a program: PESO collected their NSRP form to tag their skills */
export const OTHER_PROGRAM = 'Others'

export const PROGRAM_OPTIONS: readonly string[] = [
  'SPES',
  'GIP',
  'TUPAD',
  'JobStart',
  'DILEEP',
  'TESDA Training',
  OTHER_PROGRAM,
]

export const DOCUMENT_OPTIONS: readonly string[] = [
  'NSRP',
  'Resume',
  'Application Letter',
  'TOR/Form 137/Form 138/Diploma',
  'Certificates'
]

export const EDUCATION_LEVEL_OPTIONS: readonly string[] = [
  'Elementary',
  'Secondary / High School',
  'Senior High School',
  'Technical-Vocational',
  'College / Tertiary',
  'Post-Graduate / Masteral',
]

export const UNEMPLOYED_REASON_OPTIONS: readonly { value: string; label: string }[] = [
  { value: 'Fresh Graduate', label: 'Fresh Graduate' },
  { value: 'Finished Contract', label: 'Finished Contract' },
  { value: 'Resigned', label: 'Resigned' },
  { value: 'Laid Off / Terminated', label: 'Laid Off / Terminated' },
  { value: 'Retired', label: 'Retired' },
  { value: 'Family Responsibilities', label: 'Family Responsibilities' },
  { value: 'Other', label: 'Other Reasons' },
]

export const SKILL_OPTIONS: readonly string[] = [
  'Auto Mechanic',
  'Beautician',
  'Carpentry Work',
  'Computer Literate',
  'Domestic Chores',
  'Driver',
  'Electrician',
  'Embroidery',
  'Gardening',
  'Masonry',
  'Painter/Artist',
  'Painting Jobs',
  'Photography',
  'Plumbing',
  'Sewing Dresses',
  'Stenography',
  'Tailoring',
]

export interface UseApplicantNewEntryProps {
  isSubmitting?: boolean
}

export interface UseApplicantNewEntryOptions {
  props?: UseApplicantNewEntryProps
  emit?: {
    (e: 'back'): void
    (e: 'submit', payload: ApplicantInsert): void
  } | ((e: any, ...args: any[]) => void)
  /**
   * The public registration link form (migration 170): the jobseeker fills in their own details only. No staff
   * fields, no registry look-ups (the office checks duplicates when it reviews the form), and `onSubmit` sends it.
   */
  publicForm?: {
    onSubmit: (payload: RegistrationPayload) => Promise<void>
  }
}

/** The jobseeker's own fields of a payload: the staff-only ones dropped */
export function toRegistrationPayload(payload: ApplicantInsert): RegistrationPayload {
  const {
    referred_programs: _programs,
    documents_submitted: _documents,
    assessed_by_name: _assessedBy,
    assessment_date: _assessmentDate,
    profile_id: _profileId,
    ...own
  } = payload
  return own
}

export function useApplicantNewEntry(options?: UseApplicantNewEntryOptions) {
  const router = useRouter()
  const { pesoRoute, isMunicipal } = usePesoScope()
  const store = useApplicantEntryStore()
  const toastAlert = useToastAlert()
  const { isSubmitting: storeSubmitting } = storeToRefs(store)

  const isPublicForm = Boolean(options?.publicForm)
  const isPublicSubmitting = ref(false)
  const isFormSubmitting = computed(() =>
    isPublicForm ? isPublicSubmitting.value : (options?.props?.isSubmitting ?? storeSubmitting.value),
  )

  // ─── Steps Definition ───
  const steps = [
    {
      step: 1,
      title: 'Personal Info',
      icon: User,
    },
    {
      step: 2,
      title: 'DOLE Status',
      icon: Briefcase,
    },
    {
      step: 3,
      title: 'Education',
      icon: GraduationCap,
    },
    {
      step: 4,
      title: 'Work & Training',
      icon: Wrench,
    },
    {
      step: 5,
      title: 'Skills & Languages',
      icon: Sparkles,
    },
    {
      step: 6,
      title: 'Preferences & Review',
      icon: Compass,
    },
  ]

  const currentStep = ref(1)
  const currentStepTitle = computed(() => steps[currentStep.value - 1]?.title ?? '')
  const isLastStep = computed(() => currentStep.value === steps.length)

  // ─── PSGC Cascading Address ───
  const {
    provinces: psgcProvinces,
    cities: psgcCities,
    barangays: psgcBarangays,
    selectedRegion,
    selectedProvince,
    selectedCity,
    selectedBarangay,
    initialize: initPsgc,
  } = usePsgc()

  onMounted(() => {
    // Auto-initialize to Region XIII (Caraga) → Agusan del Sur
    initPsgc('Region XIII (Caraga)', 'Agusan del Sur')
  })

  // Pick lists for the searchable address dropdowns
  const toOptions = (list: unknown) => (list as PsgcLocationEntity[]).map((p) => ({ value: p.code, label: p.name }))
  const provinceOptions = computed(() => toOptions(psgcProvinces.value))
  const cityOptions = computed(() => toOptions(psgcCities.value))
  const barangayOptions = computed(() => toOptions(psgcBarangays.value))

  const onProvinceChange = (code: string) => {
    const province = (psgcProvinces.value as PsgcLocationEntity[]).find((p) => p.code === code)
    if (province) selectedProvince.value = province
  }

  const onCityChange = (code: string) => {
    const city = (psgcCities.value as PsgcLocationEntity[]).find((c) => c.code === code)
    if (city) selectedCity.value = city
  }

  const onBarangayChange = (code: string) => {
    const barangay = (psgcBarangays.value as PsgcLocationEntity[]).find((b) => b.code === code)
    if (barangay) selectedBarangay.value = barangay
  }

  // ─── STEP 1: Personal Information Form State ───
  const surname = ref('')
  const firstName = ref('')
  const middleName = ref('')
  const suffix = ref('')
  const dateOfBirthFormatted = ref('')
  const dateOfBirth = ref('')
  const age = ref<number | undefined>(undefined)
  const sex = ref('Male')
  const civilStatus = ref('Single')
  const religion = ref('')

  // Religion / course pick lists (core.religions, core.courses); values are still saved as text
  const { religionOptions, getCourseOptions, trainingOptions, eligibilityTitleOptions, isLoadingReferenceLists } =
    useReferenceLists()
  // Bumped on reset so the pick lists forget a chosen "Others"
  const formResetCount = ref(0)
  const heightFt = ref<number | undefined>(undefined)
  const tin = ref('')
  const primaryContactNumber = ref('')
  const additionalContactNumbers = ref<string[]>([])
  const newAdditionalContact = ref('')
  const email = ref('')

  // Address
  const houseNumber = ref('')
  const street = ref('')
  const village = ref('')

  // Fast MM/DD/YYYY input handler with progressive numeric masking
  const onDobInput = (eventOrVal: string | Event) => {
    let raw = ''
    if (typeof eventOrVal === 'string') {
      raw = eventOrVal
    } else if (eventOrVal && (eventOrVal.target as HTMLInputElement)) {
      raw = (eventOrVal.target as HTMLInputElement).value
    }
    const masked = maskDateOfBirthInput(raw)
    dateOfBirthFormatted.value = masked

    if (isValidMMDDYYYY(masked)) {
      const iso = parseMMDDYYYYToISO(masked)
      dateOfBirth.value = iso || ''
      const calculatedAge = calculateAgeFromDateString(masked)
      if (calculatedAge !== undefined) {
        age.value = calculatedAge
      }
    } else {
      dateOfBirth.value = ''
      age.value = undefined
    }
  }

  // Watch for external / ISO changes to dateOfBirth (e.g. from template or hydration)
  watch(dateOfBirth, (val) => {
    if (!val) {
      if (!dateOfBirthFormatted.value) {
        age.value = undefined
      }
      return
    }
    if (/^\d{4}-\d{2}-\d{2}/.test(val)) {
      const formatted = parseISOToMMDDYYYY(val)
      if (dateOfBirthFormatted.value !== formatted) {
        dateOfBirthFormatted.value = formatted
      }
      const calculatedAge = calculateAgeFromDateString(val)
      if (calculatedAge !== undefined) {
        age.value = calculatedAge
      }
    }
  })

  const addContactNumber = () => {
    const val = newAdditionalContact.value.trim()
    if (val && !additionalContactNumbers.value.includes(val)) {
      additionalContactNumbers.value.push(val)
      newAdditionalContact.value = ''
    }
  }

  const removeContactNumber = (idx: number) => {
    additionalContactNumbers.value.splice(idx, 1)
  }

  // ─── STEP 2: DOLE Status & Classifications ───
  const employmentStatus = ref('Unemployed')
  const employmentType = ref<'Wage employed' | 'Self-employed'>('Wage employed')
  const unemployedReason = ref('Fresh Graduate')
  const monthsLookingForWork = ref<number | undefined>(undefined)
  const selfEmployedType = ref('')

  // Beneficiary flags
  const is4psBeneficiary = ref(false)
  const householdId4ps = ref('')
  const hasDisability = ref(false)
  const selectedDisabilities = ref<string[]>([])
  const disabilityOthers = ref('')
  const isOfw = ref(false)
  const ofwCountry = ref('')
  const isFormerOfw = ref(false)
  const formerOfwCountry = ref('')
  const formerOfwReturnDate = ref('')

  const toggleDisability = (opt: string) => {
    const idx = selectedDisabilities.value.indexOf(opt)
    if (idx >= 0) {
      selectedDisabilities.value.splice(idx, 1)
    } else {
      selectedDisabilities.value.push(opt)
    }
  }

  // ─── STEP 3: Educational Background ───
  const currentlyInSchool = ref(false)
  const educationalBackground = ref<EducationalBackgroundItem[]>([
    {
      level: 'College / Tertiary',
      school: '',
      course: '',
      year_graduated: '',
      awards: '',
      undergraduate_level_reached: '',
    },
  ])

  const addEducationRow = () => {
    educationalBackground.value.push({
      level: 'College / Tertiary',
      school: '',
      course: '',
      year_graduated: '',
      awards: '',
      undergraduate_level_reached: '',
    })
  }

  const removeEducationRow = (index: number) => {
    if (educationalBackground.value.length > 1) {
      educationalBackground.value.splice(index, 1)
    }
  }

  // ─── STEP 4: Work Experience & Vocational Trainings ───
  const workExperiences = ref<WorkExperienceItem[]>([
    {
      company_name: '',
      address: '',
      position: '',
      job_title: '',
      number_of_months: '',
      status_of_appointment: '',
      skills_acquired: '',
    },
  ])

  const addWorkRow = () => {
    if (isNsrpListFull('workExperiences', workExperiences.value.length)) return
    workExperiences.value.push({
      company_name: '',
      address: '',
      position: '',
      job_title: '',
      number_of_months: '',
      status_of_appointment: '',
      skills_acquired: '',
    })
  }

  const removeWorkRow = (index: number) => {
    workExperiences.value.splice(index, 1)
  }

  const vocationalTrainings = ref<VocationalTrainingItem[]>([])

  const addVocationalRow = () => {
    if (isNsrpListFull('trainings', vocationalTrainings.value.length)) return
    vocationalTrainings.value.push({
      course_training_title: '',
      duration: '',
      training_institution: '',
      skills_acquired: '',
      certificates_received: '',
    })
  }

  const removeVocationalRow = (index: number) => {
    vocationalTrainings.value.splice(index, 1)
  }

  // ─── STEP 5: Eligibilities, Skills & Languages ───
  const eligibilities = ref<EligibilityItem[]>([])

  const addEligibilityRow = () => {
    if (isNsrpListFull('eligibilities', eligibilities.value.length)) return
    eligibilities.value.push({
      eligibility_title: '',
      date_of_examination: '',
    })
  }

  const removeEligibilityRow = (index: number) => {
    eligibilities.value.splice(index, 1)
  }

  const otherSkills = ref<string[]>([])
  const otherSkillsSpecified = ref('')

  const toggleSkillOption = (skill: string) => {
    const idx = otherSkills.value.indexOf(skill)
    if (idx >= 0) {
      otherSkills.value.splice(idx, 1)
    } else {
      otherSkills.value.push(skill)
    }
  }

  // Language proficiencies
  const languageProficiencies = ref<LanguageProficiencyItem[]>(createDefaultLanguages())

  /** Adds a language picked from the list (or typed under "Others") */
  const addLanguage = (language: string) => {
    languageProficiencies.value.push({ language, read: true, write: false, speak: true, understand: true })
  }

  const removeLanguage = (index: number) => {
    languageProficiencies.value.splice(index, 1)
  }

  // ─── STEP 6: Job Preferences & PESO Assessment ───
  const preferredOccupations = ref<string[]>([])
  const preferredLocalLocations = ref<string[]>([])
  const preferredOverseasLocations = ref<string[]>([])
  const jobTypePreference = ref<string[]>(['Full-Time'])

  const toggleJobType = (opt: string) => {
    const idx = jobTypePreference.value.indexOf(opt)
    if (idx >= 0) {
      jobTypePreference.value.splice(idx, 1)
    } else {
      jobTypePreference.value.push(opt)
    }
  }

  const referredPrograms = ref<string[]>([])

  const toggleProgram = (p: string) => {
    const idx = referredPrograms.value.indexOf(p)
    if (idx >= 0) {
      referredPrograms.value.splice(idx, 1)
    } else {
      referredPrograms.value.push(p)
    }
  }

  // For someone from another town, a Municipal PESO picks who handles the program: itself (usual) or by referral
  const referralTargets = useReferralTargets({ homeTown: () => selectedCity.value?.name, includeOwn: true })
  const showReferralTarget = computed(
    () => !isPublicForm && referralTargets.livesElsewhere.value && referredPrograms.value.some((p) => p !== OTHER_PROGRAM),
  )

  // Documents submitted (NSRP is always auto-checked since it's integrated)
  const documentsSubmitted = ref<string[]>(['NSRP'])

  const toggleDocument = (doc: string) => {
    // NSRP cannot be unchecked — it's always submitted via the integrated system
    if (doc === 'NSRP') return
    const idx = documentsSubmitted.value.indexOf(doc)
    if (idx >= 0) {
      documentsSubmitted.value.splice(idx, 1)
    } else {
      documentsSubmitted.value.push(doc)
    }
  }

  // Starts as the signed-in staff member ('User' is the auth store's stand-in for no name)
  const { displayName } = useAuth()
  const staffName = () => (displayName.value === 'User' ? '' : displayName.value)
  const assessedByName = ref(staffName())
  const assessmentDate = ref(todayIso())

  // ─── Field errors ───
  // Every problem shows on its field, in red
  const fieldErrors = ref<Record<string, string>>({})

  const clearFieldError = (key: string) => {
    if (!(key in fieldErrors.value)) return
    const next = { ...fieldErrors.value }
    delete next[key]
    fieldErrors.value = next
  }

  /** Scrolls to the first red field and puts the cursor in it */
  const focusFirstFieldError = () =>
    nextTick(() => {
      const field = document.querySelector<HTMLElement>('[aria-invalid="true"]')
      field?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      field?.focus({ preventScroll: true })
    })

  /** True when there is nothing to report */
  const reportErrors = (errors: Record<string, string>): boolean => {
    if (Object.keys(errors).length === 0) return true
    fieldErrors.value = { ...fieldErrors.value, ...errors }
    focusFirstFieldError()
    return false
  }

  // A field's error goes away as soon as it is changed
  const clearedOnChange: [Ref<unknown>, string][] = [
    [firstName, 'firstName'],
    [surname, 'surname'],
    [dateOfBirthFormatted, 'dateOfBirth'],
    [selectedCity, 'city'],
    [selectedBarangay, 'barangay'],
    [primaryContactNumber, 'primaryContactNumber'],
    [formerOfwReturnDate, 'formerOfwReturnDate'],
    [assessmentDate, 'assessmentDate'],
  ]
  for (const [source, key] of clearedOnChange) watch(source, () => clearFieldError(key))
  watch(
    () => eligibilities.value.map((el) => el.date_of_examination),
    (dates) => dates.forEach((_, idx) => clearFieldError(`eligibilityDate-${idx}`)),
  )

  // ─── Step Navigation & Validation ───
  const validateStep = (stepNum: number): boolean => {
    if (stepNum !== 1) return true
    const errors: Record<string, string> = {}
    if (!firstName.value.trim()) errors.firstName = 'First Name is required.'
    if (!surname.value.trim()) errors.surname = 'Surname is required.'
    if (!dateOfBirthFormatted.value && !dateOfBirth.value) {
      errors.dateOfBirth = 'Date of Birth (MM/DD/YYYY) is required.'
    } else if (dateOfBirthFormatted.value && !isValidMMDDYYYY(dateOfBirthFormatted.value)) {
      errors.dateOfBirth = 'Please enter a valid Date of Birth in MM/DD/YYYY format.'
    } else {
      if (!dateOfBirth.value && dateOfBirthFormatted.value) {
        const iso = parseMMDDYYYYToISO(dateOfBirthFormatted.value)
        if (iso) dateOfBirth.value = iso
        else errors.dateOfBirth = 'Please enter a valid Date of Birth in MM/DD/YYYY format.'
      }
      const birthIssue = errors.dateOfBirth ? null : birthdateIssue(dateOfBirth.value)
      if (birthIssue) errors.dateOfBirth = birthIssue
    }
    if (!selectedCity.value) errors.city = 'Municipality / City is required.'
    if (!selectedBarangay.value) errors.barangay = 'Barangay is required.'
    if (!primaryContactNumber.value.trim()) errors.primaryContactNumber = 'Primary Contact Number is required.'
    return reportErrors(errors)
  }

  const nextStep = async () => {
    if (currentStep.value < steps.length && validateStep(currentStep.value)) await leaveStepTo(currentStep.value + 1)
  }

  const prevStep = () => {
    if (currentStep.value > 1) {
      currentStep.value--
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  const goToStep = async (stepNum: number) => {
    if (stepNum < currentStep.value) {
      currentStep.value = stepNum
    } else if (stepNum > currentStep.value && validateStep(currentStep.value)) {
      await leaveStepTo(stepNum)
    }
  }

  /** Moves forward; leaving step 1 first settles whether the jobseeker is already registered */
  const leaveStepTo = async (stepNum: number) => {
    if (currentStep.value === 1 && !(await settleDuplicate(stepNum))) return
    currentStep.value = stepNum
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // ─── Final Payload Construction ───
  const buildPayload = (): ApplicantInsert | null => {
    if (!validateStep(1)) {
      currentStep.value = 1
      return null
    }

    // Compile contact numbers
    const allContacts: string[] = []
    if (primaryContactNumber.value.trim()) {
      allContacts.push(primaryContactNumber.value.trim())
    }
    for (const c of additionalContactNumbers.value) {
      if (c.trim() && !allContacts.includes(c.trim())) {
        allContacts.push(c.trim())
      }
    }

    // Compile structured address
    const addressPayload = {
      houseNumber: houseNumber.value.trim() || undefined,
      street: street.value.trim() || undefined,
      village: village.value.trim() || undefined,
      barangay: selectedBarangay.value?.name?.trim() || '',
      municipality: selectedCity.value?.name?.trim() || '',
      province: selectedProvince.value?.name?.trim() || 'Agusan del Sur',
      region: selectedRegion.value?.name?.trim() || 'Region XIII (Caraga)',
    }

    // Clean arrays
    const cleanEducation = educationalBackground.value
      .filter((e) => e.school?.trim() || e.course?.trim())
      .map((e) => ({
        level: e.level?.trim() || 'Education',
        school: e.school?.trim() || '',
        course: e.course?.trim() || 'N/A',
        year_graduated: e.year_graduated || '',
        awards: e.awards?.trim() || '',
        undergraduate_level_reached: e.undergraduate_level_reached?.trim() || '',
      }))

    const cleanWork = workExperiences.value
      .filter((w) => w.company_name?.trim() || w.position?.trim() || w.job_title?.trim())
      .map((w) => ({
        company_name: w.company_name?.trim() || '',
        address: w.address?.trim() || '',
        position: w.position?.trim() || w.job_title?.trim() || 'Staff',
        job_title: w.job_title?.trim() || w.position?.trim() || 'Staff',
        number_of_months: w.number_of_months ? Number(w.number_of_months) : null,
        status_of_appointment: w.status_of_appointment?.trim() || '',
        skills_acquired: w.skills_acquired?.trim() || '',
      }))

    const cleanVocational = vocationalTrainings.value
      .filter((v) => v.course_training_title?.trim())
      .map((v) => ({
        course_training_title: v.course_training_title?.trim() || '',
        duration: v.duration?.trim() || '',
        training_institution: v.training_institution?.trim() || '',
        skills_acquired: v.skills_acquired?.trim() || '',
        certificates_received: v.certificates_received?.trim() || '',
      }))

    const cleanEligibilities = eligibilities.value
      .filter((el) => el.eligibility_title?.trim())
      .map((el) => ({
        eligibility_title: el.eligibility_title?.trim() || '',
        date_of_examination: el.date_of_examination || '',
      }))

    const cleanOtherSkills = otherSkills.value.map((s) => s.trim()).filter(Boolean)
    const cleanPreferredOccupations = preferredOccupations.value.map((s) => s.trim()).filter(Boolean)
    const cleanPreferredLocalLocations = preferredLocalLocations.value.map((s) => s.trim()).filter(Boolean)
    const cleanPreferredOverseasLocations = preferredOverseasLocations.value.map((s) => s.trim()).filter(Boolean)

    return {
      // Identity & Demographics
      first_name: firstName.value.trim(),
      middle_name: middleName.value.trim() || null,
      surname: surname.value.trim(),
      suffix: suffix.value.trim() || null,
      date_of_birth: dateOfBirth.value,
      age: age.value ?? null,
      sex: sex.value || null,
      civil_status: civilStatus.value || null,
      religion: religion.value.trim() || null,
      height_ft: heightFt.value ?? null,
      tin: tin.value.trim() || null,
      contact_numbers: allContacts.length > 0 ? allContacts : null,
      email: email.value.trim() || null,

      // Address
      address: addressPayload,

      // DOLE Employment Classification
      // Database check constraint "applicants_employment_status_check" strictly requires 'Employed' | 'Unemployed'
      employment_status:
        employmentStatus.value === 'Self-Employed' || employmentStatus.value === 'Employed'
          ? 'Employed'
          : 'Unemployed',
      employment_type:
        employmentStatus.value === 'Self-Employed'
          ? 'Self-employed'
          : employmentStatus.value === 'Employed'
            ? (employmentType.value || 'Wage employed')
            : null,
      unemployed_reason: employmentStatus.value === 'Unemployed' ? unemployedReason.value || null : null,
      months_looking_for_work: employmentStatus.value === 'Unemployed' ? (monthsLookingForWork.value ?? null) : null,
      self_employed_type:
        employmentStatus.value === 'Self-Employed' ||
        (employmentStatus.value === 'Employed' && employmentType.value === 'Self-employed')
          ? selfEmployedType.value.trim() || null
          : null,

      // Special Categories
      is_4ps_beneficiary: is4psBeneficiary.value,
      household_id_4ps: is4psBeneficiary.value ? householdId4ps.value.trim() || null : null,
      has_disability: hasDisability.value,
      disabilities: hasDisability.value ? selectedDisabilities.value : null,
      disability_others: hasDisability.value && disabilityOthers.value.trim() ? disabilityOthers.value.trim() : null,
      is_ofw: isOfw.value,
      ofw_country: isOfw.value ? ofwCountry.value.trim() || null : null,
      is_former_ofw: isFormerOfw.value,
      former_ofw_country: isFormerOfw.value ? formerOfwCountry.value.trim() || null : null,
      former_ofw_return_date: isFormerOfw.value && formerOfwReturnDate.value ? formerOfwReturnDate.value : null,

      // Education
      currently_in_school: currentlyInSchool.value,
      educational_background: cleanEducation.length > 0 ? cleanEducation : null,

      // Experience & Trainings
      work_experiences: cleanWork.length > 0 ? cleanWork : null,
      vocational_trainings: cleanVocational.length > 0 ? cleanVocational : null,

      // Eligibilities & Skills
      eligibilities: cleanEligibilities.length > 0 ? cleanEligibilities : null,
      language_proficiencies: languageProficiencies.value.length > 0 ? languageProficiencies.value : null,
      other_skills: cleanOtherSkills.length > 0 ? cleanOtherSkills : null,
      other_skills_specified: otherSkillsSpecified.value.trim() || null,

      // Preferences & Programs
      preferred_occupations: cleanPreferredOccupations.length > 0 ? cleanPreferredOccupations : null,
      preferred_local_locations: cleanPreferredLocalLocations.length > 0 ? cleanPreferredLocalLocations : null,
      preferred_overseas_locations: cleanPreferredOverseasLocations.length > 0 ? cleanPreferredOverseasLocations : null,
      job_type_preference: jobTypePreference.value.length > 0 ? jobTypePreference.value : null,
      referred_programs: referredPrograms.value.length > 0 ? referredPrograms.value : null,
      documents_submitted: documentsSubmitted.value.length > 0 ? documentsSubmitted.value : null,

      // Assessment & Metadata
      assessed_by_name: assessedByName.value.trim() || staffName() || 'PESO Staff',
      assessment_date: assessmentDate.value || new Date().toISOString().split('T')[0],
    }
  }

  const resetForm = () => {
    formResetCount.value++
    currentStep.value = 1
    firstName.value = ''
    middleName.value = ''
    surname.value = ''
    suffix.value = ''
    dateOfBirth.value = ''
    dateOfBirthFormatted.value = ''
    age.value = undefined
    sex.value = 'Male'
    civilStatus.value = 'Single'
    religion.value = ''
    heightFt.value = undefined
    tin.value = ''
    primaryContactNumber.value = ''
    additionalContactNumbers.value = []
    newAdditionalContact.value = ''
    email.value = ''
    houseNumber.value = ''
    street.value = ''
    village.value = ''

    employmentStatus.value = 'Unemployed'
    employmentType.value = 'Wage employed'
    unemployedReason.value = 'Fresh Graduate / First Time Jobseeker'
    monthsLookingForWork.value = undefined
    selfEmployedType.value = ''
    is4psBeneficiary.value = false
    householdId4ps.value = ''
    hasDisability.value = false
    selectedDisabilities.value = []
    disabilityOthers.value = ''
    isOfw.value = false
    ofwCountry.value = ''
    isFormerOfw.value = false
    formerOfwCountry.value = ''
    formerOfwReturnDate.value = ''

    currentlyInSchool.value = false
    educationalBackground.value = [
      {
        level: 'College / Tertiary',
        school: '',
        course: '',
        year_graduated: '',
        awards: '',
        undergraduate_level_reached: '',
      },
    ]

    workExperiences.value = []
    vocationalTrainings.value = []
    eligibilities.value = []
    otherSkills.value = []
    otherSkillsSpecified.value = ''
    languageProficiencies.value = createDefaultLanguages()

    preferredOccupations.value = []
    preferredLocalLocations.value = []
    preferredOverseasLocations.value = []
    jobTypePreference.value = ['Full-Time']
    referredPrograms.value = []
    documentsSubmitted.value = ['NSRP']
    assessedByName.value = staffName()
    assessmentDate.value = todayIso()
    duplicateMatch.value = null
    pendingPayload.value = null
    pendingStep.value = null
    clearedKey.value = ''
    earlyCheck.value = null
    isDuplicateModalOpen.value = false
  }

  // ─── Duplicate Checker State ───
  const duplicateMatch = shallowRef<ExistingApplicantMatch | null>(null)
  const isDuplicateModalOpen = ref<boolean>(false)
  // What the match dialog holds back until staff decide: saving the form, or opening a step
  const pendingPayload = shallowRef<ApplicantInsert | null>(null)
  const pendingStep = ref<number | null>(null)

  const duplicateCriteria = computed(() => ({
    firstName: firstName.value.trim(),
    surname: surname.value.trim(),
    middleName: middleName.value.trim() || undefined,
    dateOfBirth: dateOfBirth.value || undefined,
  }))
  /** Same person typed the same way; case is ignored because fields are re-cased on blur */
  const criteriaKey = computed(() => {
    const { firstName: first, surname: last, middleName: middle, dateOfBirth: birthdate } = duplicateCriteria.value
    return first && last ? [first, last, middle, birthdate].join('|').toLowerCase() : ''
  })
  // Staff said the typed person is not the match, so Next and Save don't ask again
  const clearedKey = ref('')

  const isCheckingDuplicate = ref(false)
  const earlyCheck = shallowRef<{ key: string; match: ExistingApplicantMatch | null; towns: string[] } | null>(null)
  let earlyCheckId = 0

  /** Looks the name up while staff type it. Read only: a jobseeker of another office is taken on in findDuplicate */
  const checkWhileEncoding = async () => {
    const key = criteriaKey.value
    if (isPublicForm || !key || key === earlyCheck.value?.key) return
    const checkId = ++earlyCheckId
    const criteria = duplicateCriteria.value
    const match = await store.checkApplicantDuplicate(criteria)
    const towns =
      !match && isMunicipal.value && criteria.dateOfBirth
        ? await store.findRegisteredElsewhere(criteria.firstName, criteria.surname, criteria.dateOfBirth)
        : []
    if (checkId === earlyCheckId) earlyCheck.value = { key, match, towns }
  }
  watchDebounced(criteriaKey, checkWhileEncoding, { debounce: 500 })

  /** The notice under the name fields; gone once the name changes or staff say it is someone else */
  const duplicateNotice = computed(() => {
    const check = earlyCheck.value
    if (!check || check.key !== criteriaKey.value || check.key === clearedKey.value) return null
    if (check.match) {
      const found = check.match.existingApplicant
      return {
        title: 'This applicant is already registered',
        name: [found.first_name, found.middle_name, found.surname, found.suffix].filter(Boolean).join(' '),
        birthdate: formatDisplayDate(found.date_of_birth, 'No birthdate'),
        recordLink: { name: pesoRoute('provincial-peso-entry-details'), params: { id: found.id } },
      }
    }
    if (check.towns.length > 0) {
      return { title: `This applicant is already registered in ${check.towns.join(', ')}`, name: '', birthdate: '', recordLink: null }
    }
    return null
  })

  /** The registered jobseeker who matches; 'unresolved' when there is one this office can't open (staff are told) */
  const findDuplicate = async (
    criteria: { firstName: string; surname: string; middleName?: string; dateOfBirth?: string },
  ): Promise<ExistingApplicantMatch | 'unresolved' | null> => {
    const match = await store.checkApplicantDuplicate(criteria)
    if (match || !isMunicipal.value || !criteria.dateOfBirth) return match

    // A Municipal PESO serves anyone who comes to its office (migration 171). Someone already in the registry that
    // it doesn't serve yet is taken on, then shown like any other match, so no second record is made.
    const { firstName: first, surname: last, dateOfBirth: birthdate } = criteria
    const towns = await store.findRegisteredElsewhere(first, last, birthdate)
    if (towns.length === 0) return null
    const servedId = await store.serveRegisteredApplicant(first, last, birthdate).catch(() => null)
    const served = servedId ? await store.checkApplicantDuplicate(criteria) : null
    if (served) return served
    toastAlert.error('Already registered', registeredElsewhereMessage(towns))
    return 'unresolved'
  }

  const askAboutDuplicate = (match: ExistingApplicantMatch, pending: { payload?: ApplicantInsert; step?: number }) => {
    pendingPayload.value = pending.payload ?? null
    pendingStep.value = pending.step ?? null
    duplicateMatch.value = match
    isDuplicateModalOpen.value = true
  }

  /** True when step 1 may be left; otherwise the match dialog is open, or staff were told why not */
  const settleDuplicate = async (stepNum: number): Promise<boolean> => {
    const key = criteriaKey.value
    if (isPublicForm || key === clearedKey.value) return true
    if (isCheckingDuplicate.value) return false
    isCheckingDuplicate.value = true
    try {
      const found = await findDuplicate(duplicateCriteria.value)
      if (found === 'unresolved' || key !== criteriaKey.value) return false
      if (!found) return true
      askAboutDuplicate(found, { step: stepNum })
      return false
    } finally {
      isCheckingDuplicate.value = false
    }
  }

  /** "Use this record" on the notice */
  const reviewDuplicate = async () => {
    if (isCheckingDuplicate.value) return
    isCheckingDuplicate.value = true
    try {
      const found = earlyCheck.value?.match ?? (await findDuplicate(duplicateCriteria.value))
      if (found && found !== 'unresolved') askAboutDuplicate(found, {})
    } finally {
      isCheckingDuplicate.value = false
    }
  }

  /** Dates of things that already happened can't be in the future */
  const futureDateError = (): { key: string; step: number; message: string } | null => {
    if (isFormerOfw.value && isFutureDay(formerOfwReturnDate.value)) {
      return { key: 'formerOfwReturnDate', step: 2, message: 'Date of return to the Philippines cannot be in the future.' }
    }
    const eligibilityIdx = eligibilities.value.findIndex((el) => isFutureDay(el.date_of_examination))
    if (eligibilityIdx >= 0) {
      return { key: `eligibilityDate-${eligibilityIdx}`, step: 5, message: 'Date of examination cannot be in the future.' }
    }
    if (!isPublicForm && isFutureDay(assessmentDate.value)) {
      return { key: 'assessmentDate', step: 6, message: 'Assessment date cannot be in the future.' }
    }
    return null
  }

  const handleSubmit = async () => {
    const dateError = futureDateError()
    if (dateError) {
      currentStep.value = dateError.step
      reportErrors({ [dateError.key]: dateError.message })
      return null
    }
    const payload = buildPayload()
    if (!payload) return null

    if (options?.publicForm) return await submitPublicForm(payload, options.publicForm)

    // Checked again unless staff already answered for this person: someone may have been registered meanwhile
    if (criteriaKey.value !== clearedKey.value) {
      const found = await findDuplicate(duplicateCriteria.value)
      if (found === 'unresolved') return null
      if (found) {
        askAboutDuplicate(found, { payload })
        return null
      }
    }

    return await executeSubmission(payload)
  }

  /** The registration link form: the page sends it (the database checks it again) */
  const submitPublicForm = async (
    payload: ApplicantInsert,
    publicForm: NonNullable<UseApplicantNewEntryOptions['publicForm']>,
  ) => {
    isPublicSubmitting.value = true
    try {
      await publicForm.onSubmit(toRegistrationPayload(payload))
    } finally {
      isPublicSubmitting.value = false
    }
    return payload
  }

  const executeSubmission = async (payload: ApplicantInsert) => {
    if (options?.emit) {
      options.emit('submit', payload)
    }
    try {
      await store.createApplicant(payload, showReferralTarget.value ? referralTargets.target.value : 'own')
      router.push({ name: pesoRoute('provincial-peso-entry') })
    } catch {
      // Toast error handled in store
    }
    return payload
  }

  const handleDuplicateResolution = async (choice: DuplicateResolutionChoice) => {
    if (choice.action === 'link_program') {
      try {
        // The store tells staff why when it fails; the dialog stays open
        const linked = await store.linkApplicantToProgram(choice.existingApplicantId, choice.targetProgram, choice.target)
        if (!linked) return
        isDuplicateModalOpen.value = false
        router.push({ name: pesoRoute('provincial-peso-entry') })
      } catch {
        // Error toast handled in store
      }
    } else if (choice.action === 'create_new') {
      isDuplicateModalOpen.value = false
      clearedKey.value = criteriaKey.value
      if (pendingPayload.value) {
        await executeSubmission(pendingPayload.value)
      } else if (pendingStep.value) {
        await leaveStepTo(pendingStep.value)
      }
    } else {
      isDuplicateModalOpen.value = false
    }
  }

  const handleCancel = () => {
    resetForm()
    if (options?.emit) {
      options.emit('back')
    }
    router.push({ name: pesoRoute('provincial-peso-entry') })
  }

  return {
    fieldErrors,
    provinceOptions,
    cityOptions,
    barangayOptions,
    educationLevelOptions: EDUCATION_LEVEL_OPTIONS,
    unemployedReasonOptions: UNEMPLOYED_REASON_OPTIONS,
    isPublicForm,
    isFormSubmitting,
    handleCancel,
    steps,
    currentStep,
    currentStepTitle,
    isLastStep,
    nextStep,
    prevStep,
    goToStep,
    validateStep,
    buildPayload,
    handleSubmit,
    resetForm,

    // PSGC
    psgcProvinces,
    psgcCities,
    psgcBarangays,
    selectedRegion,
    selectedProvince,
    selectedCity,
    selectedBarangay,
    onProvinceChange,
    onCityChange,
    onBarangayChange,

    // Step 1
    firstName,
    middleName,
    surname,
    suffix,
    dateOfBirth,
    dateOfBirthFormatted,
    onDobInput,
    age,
    sex,
    civilStatus,
    religion,
    religionOptions,
    getCourseOptions,
    trainingOptions,
    eligibilityTitleOptions,
    isLoadingReferenceLists,
    formResetCount,
    heightFt,
    tin,
    primaryContactNumber,
    additionalContactNumbers,
    newAdditionalContact,
    email,
    houseNumber,
    street,
    village,
    addContactNumber,
    removeContactNumber,

    // Step 2
    employmentStatus,
    employmentType,
    unemployedReason,
    monthsLookingForWork,
    selfEmployedType,
    is4psBeneficiary,
    householdId4ps,
    hasDisability,
    selectedDisabilities,
    disabilityOthers,
    isOfw,
    ofwCountry,
    isFormerOfw,
    formerOfwCountry,
    formerOfwReturnDate,
    // Pickers of past events stop at today
    todayMax: todayIso(),
    toggleDisability,
    disabilityOptions: DISABILITY_OPTIONS,

    // Step 3
    currentlyInSchool,
    educationalBackground,
    addEducationRow,
    removeEducationRow,

    // Step 4
    workExperiences,
    addWorkRow,
    removeWorkRow,
    vocationalTrainings,
    addVocationalRow,
    removeVocationalRow,

    // Step 5
    eligibilities,
    addEligibilityRow,
    removeEligibilityRow,
    otherSkills,
    otherSkillsSpecified,
    toggleSkillOption,
    skillOptions: SKILL_OPTIONS,
    languageProficiencies,
    addLanguage,
    removeLanguage,

    // Step 6
    preferredOccupations,
    preferredLocalLocations,
    preferredOverseasLocations,
    jobTypePreference,
    toggleJobType,
    jobTypeOptions: JOB_TYPE_OPTIONS,
    referredPrograms,
    toggleProgram,
    programOptions: PROGRAM_OPTIONS,
    showReferralTarget,
    referralTarget: referralTargets.target,
    referralTargetOptions: referralTargets.options,
    documentsSubmitted,
    toggleDocument,
    documentOptions: DOCUMENT_OPTIONS,
    assessedByName,
    assessmentDate,

    // Duplicate Check & Resolution
    duplicateMatch,
    isDuplicateModalOpen,
    pendingPayload,
    isCheckingDuplicate,
    duplicateNotice,
    reviewDuplicate,
    handleDuplicateResolution,
  }
}
