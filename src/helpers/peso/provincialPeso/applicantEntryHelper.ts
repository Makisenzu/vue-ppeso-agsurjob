import type {
  ExistingApplicantMatch,
  ApplicantEntryRecord,
  ApplicantEntrySource,
  ApplicantRow,
  EducationalBackgroundItem,
  EligibilityItem,
  LanguageProficiencyItem,
  ParsedAddress,
  VocationalTrainingItem,
  WorkExperienceItem,
} from '@/types/peso/provincialPeso/applicantEntry'
import { formatDisplayDate } from '@/helpers/common/dateFormatHelper'

// ─── Address Parsing ───
export function parseApplicantAddress(addressJson: any): ParsedAddress {
  if (!addressJson || typeof addressJson !== 'object') {
    return {
      barangay: 'N/A',
      municipality: 'Agusan del Sur',
      province: 'Agusan del Sur',
      region: 'Caraga (Region XIII)',
    }
  }

  const barangay = addressJson.barangay || addressJson.brgy || 'N/A'
  const municipality =
    addressJson.city_municipality ||
    addressJson.municipality ||
    addressJson.city ||
    addressJson.geographic ||
    'Agusan del Sur'
  const province = addressJson.province || 'Agusan del Sur'
  const region = addressJson.region || 'Caraga (Region XIII)'
  const street = addressJson.street || addressJson.street_address || ''
  const houseNumber = addressJson.house_no || addressJson.house_number || ''
  const village = addressJson.village || addressJson.subdivision || ''

  return {
    houseNumber: houseNumber || undefined,
    street: street || undefined,
    village: village || undefined,
    barangay,
    municipality,
    province,
    region,
  }
}

export function formatAddressString(address: ParsedAddress): string {
  const parts = [
    address.houseNumber,
    address.street,
    address.village,
    address.barangay && address.barangay !== 'N/A' ? `Brgy. ${address.barangay}` : null,
    address.municipality,
    address.province,
  ].filter(Boolean)

  return parts.length > 0 ? parts.join(', ') : 'Agusan del Sur'
}

// ─── Education Parsing ───
export function parseEducationalBackground(eduJson: any): EducationalBackgroundItem[] {
  if (!eduJson) return []
  if (Array.isArray(eduJson)) {
    return eduJson.map((item) => ({
      level: item.level || item.education_level || 'N/A',
      school: item.school || item.school_name || item.institution || 'N/A',
      course: item.course || item.degree || item.program || 'N/A',
      year_graduated: item.year_graduated || item.year_grad || item.year || 'N/A',
      awards: item.awards || item.honors || undefined,
      undergraduate_level_reached: item.undergraduate_level_reached || item.level_reached || undefined,
    }))
  }
  if (typeof eduJson === 'object') {
    return [
      {
        level: eduJson.level || 'N/A',
        school: eduJson.school || 'N/A',
        course: eduJson.course || 'N/A',
        year_graduated: eduJson.year_graduated || 'N/A',
        awards: eduJson.awards,
        undergraduate_level_reached: eduJson.undergraduate_level_reached,
      },
    ]
  }
  return []
}

/** Lowest to highest, 0 when unknown. Keep in step with applicants.highest_education_level (188) */
const EDUCATION_LEVEL_PATTERNS: readonly [RegExp, number][] = [
  [/post.*grad|master|doctor/i, 6],
  [/college|tertiary|bachelor/i, 5],
  [/vocational|tech.*voc|tvet|tesda/i, 4],
  [/senior *high/i, 3],
  [/secondary|high *school/i, 2],
  [/elementary|primary/i, 1],
]

function educationLevelRank(level: string | undefined): number {
  return EDUCATION_LEVEL_PATTERNS.find(([pattern]) => pattern.test(level ?? ''))?.[1] ?? 0
}

/** The course (or level) of the highest level on the record, whatever order the schools were entered in */
export function getHighestEducationalAttainment(eduList: EducationalBackgroundItem[]): string {
  if (!eduList || eduList.length === 0) return 'Not Specified'
  const highest = eduList.reduce((best, item) => (educationLevelRank(item.level) > educationLevelRank(best.level) ? item : best))
  if (highest.course && highest.course !== 'N/A') return highest.course
  if (highest.level && highest.level !== 'N/A') return highest.level
  return 'Not Specified'
}

// ─── Work Experiences Parsing ───
export function parseWorkExperiences(workJson: any): WorkExperienceItem[] {
  if (!workJson) return []
  if (Array.isArray(workJson)) {
    return workJson.map((item) => ({
      company_name: item.company_name || item.employer || item.company || 'N/A',
      address: item.address || item.location || item.city || undefined,
      position: item.position || item.job_title || item.title || 'N/A',
      job_title: item.job_title || item.position || 'N/A',
      inclusive_dates: item.inclusive_dates || item.dates || (item.start_date ? `${item.start_date} - ${item.end_date || 'Present'}` : 'N/A'),
      number_of_months: item.number_of_months || item.months || undefined,
      monthly_salary: item.monthly_salary || item.salary || undefined,
      status_of_appointment: item.status_of_appointment || item.status || undefined,
      skills_acquired: item.skills_acquired || undefined,
    }))
  }
  return []
}

// ─── Vocational Trainings Parsing ───
export function parseVocationalTrainings(vocJson: any): VocationalTrainingItem[] {
  if (!vocJson) return []
  if (Array.isArray(vocJson)) {
    return vocJson.map((item) => ({
      course_training_title: item.course_training_title || item.course || item.title || 'N/A',
      duration: item.duration || item.hours || 'N/A',
      training_institution: item.training_institution || item.institution || item.school || 'N/A',
      skills_acquired: item.skills_acquired || item.skills || undefined,
      certificates_received: item.certificates_received || item.certificate || undefined,
      document_path: item.document_path || undefined,
      document_name: item.document_name || undefined,
    }))
  }
  return []
}

// ─── Eligibilities Parsing ───
export function parseEligibilities(elJson: any): EligibilityItem[] {
  if (!elJson) return []
  if (Array.isArray(elJson)) {
    return elJson.map((item) => ({
      eligibility_title: item.eligibility_title || item.title || item.name || 'N/A',
      rating: item.rating || item.score || undefined,
      date_of_examination: item.date_of_examination || item.exam_date || undefined,
      place_of_examination: item.place_of_examination || item.exam_place || undefined,
      document_path: item.document_path || undefined,
      document_name: item.document_name || undefined,
    }))
  }
  return []
}

// ─── Language Proficiencies Parsing ───
export function parseLanguageProficiencies(langJson: any): LanguageProficiencyItem[] {
  if (!langJson) return []
  if (Array.isArray(langJson)) {
    return langJson.map((item) => ({
      language: item.language || item.name || 'N/A',
      read: Boolean(item.read),
      write: Boolean(item.write),
      speak: Boolean(item.speak),
      understand: Boolean(item.understand),
    }))
  }
  return []
}

// ─── Record Mapping ───
export function mapToApplicantEntryRecord(row: ApplicantRow): ApplicantEntryRecord {
  const address = parseApplicantAddress(row.address)
  const fullAddressString = formatAddressString(address)
  const educationalBackground = parseEducationalBackground(row.educational_background)
  const highestEducationalAttainment = getHighestEducationalAttainment(educationalBackground)
  const workExperiences = parseWorkExperiences(row.work_experiences)
  const vocationalTrainings = parseVocationalTrainings(row.vocational_trainings)
  const eligibilities = parseEligibilities(row.eligibilities)
  const languageProficiencies = parseLanguageProficiencies(row.language_proficiencies)

  const nameParts = [
    row.first_name,
    row.middle_name ? `${row.middle_name.charAt(0)}.` : '',
    row.surname,
    row.suffix,
  ].filter(Boolean)

  const fullName = nameParts.length > 0 ? nameParts.join(' ') : 'Unnamed Applicant'
  const contactNumber =
    (row.contact_numbers && row.contact_numbers.length > 0 ? row.contact_numbers[0] : null) ||
    row.email ||
    'N/A'

  return {
    id: row.id,
    enteredBy: (row.entered_by || 'provincial_peso') as ApplicantEntrySource,
    enteredByOffice: row.entered_by_office ?? null,
    profileId: row.profile_id,
    firstName: row.first_name || '',
    middleName: row.middle_name,
    surname: row.surname || '',
    suffix: row.suffix,
    fullName,
    email: row.email,
    contactNumber,
    allContactNumbers: row.contact_numbers || [],
    dateOfBirth: row.date_of_birth,
    age: row.age,
    sex: row.sex || 'Not Specified',
    civilStatus: row.civil_status || 'Single',
    religion: row.religion,
    heightFt: row.height_ft,
    tin: row.tin,
    address,
    fullAddressString,
    employmentStatus:
      row.employment_status === 'Employed' && row.employment_type === 'Self-employed'
        ? 'Self-Employed'
        : (row.employment_status || 'Unemployed'),
    employmentType: row.employment_type,
    unemployedReason: row.unemployed_reason,
    selfEmployedType: row.self_employed_type,
    isUnderemployed: row.is_underemployed ?? null,
    underemployment: row.underemployment ?? null,
    weeklyWorkHours: row.weekly_work_hours ?? null,
    underemploymentWants: row.underemployment_wants || [],
    underemploymentReasons: row.underemployment_reasons || [],
    monthsLookingForWork: row.months_looking_for_work,
    is4psBeneficiary: Boolean(row.is_4ps_beneficiary),
    householdId4ps: row.household_id_4ps,
    hasDisability: Boolean(row.has_disability),
    disabilities: row.disabilities || [],
    disabilityOthers: row.disability_others,
    isOfw: Boolean(row.is_ofw),
    ofwCountry: row.ofw_country,
    isFormerOfw: Boolean(row.is_former_ofw),
    formerOfwCountry: row.former_ofw_country,
    formerOfwReturnDate: row.former_ofw_return_date,
    currentlyInSchool: Boolean(row.currently_in_school),
    highestEducationalAttainment,
    educationalBackground,
    workExperiences,
    vocationalTrainings,
    eligibilities,
    languageProficiencies,
    preferredOccupations: row.preferred_occupations || [],
    preferredLocalLocations: row.preferred_local_locations || [],
    preferredOverseasLocations: row.preferred_overseas_locations || [],
    jobTypePreference: row.job_type_preference || [],
    otherSkills: row.other_skills || [],
    otherSkillsSpecified: row.other_skills_specified,
    referredPrograms: row.referred_programs || [],
    assessedByName: row.assessed_by_name,
    assessmentDate: row.assessment_date,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

// ─── Entry Source ───
export const ENTRY_SOURCE_LABELS: Record<ApplicantEntrySource, string> = {
  provincial_peso: 'PPESO',
  municipal_peso: 'MPESO',
  applicant: 'Applicant',
}

// ─── Utility Helpers ───
export function getInitials(fullName: string): string {
  if (!fullName) return 'NA'
  return fullName
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

export function formatDateDisplay(dateStr: string | null | undefined): string {
  return formatDisplayDate(dateStr, dateStr || 'N/A')
}

// ─── CSV Export Utility ───
export function exportApplicantsToCsv(applicants: ApplicantEntryRecord[], filterSummary: string = 'All'): void {
  const headers = [
    'ID',
    'Surname',
    'First Name',
    'Middle Name',
    'Suffix',
    'Sex',
    'Date of Birth',
    'Age',
    'Civil Status',
    'Contact Number',
    'Email',
    'Municipality',
    'Barangay',
    'Complete Address',
    'Employment Status',
    'Employment Type',
    'Highest Education / Degree',
    'Referred Programs',
    '4Ps Beneficiary',
    'PWD Status',
    'Disabilities',
    'OFW Status',
    'Preferred Occupations',
    'Preferred Locations',
    'Entered By',
    'Registered Date',
  ]

  const rows = applicants.map((a) => [
    `"${a.id}"`,
    `"${a.surname}"`,
    `"${a.firstName}"`,
    `"${a.middleName || ''}"`,
    `"${a.suffix || ''}"`,
    `"${a.sex}"`,
    `"${a.dateOfBirth}"`,
    a.age ?? 'N/A',
    `"${a.civilStatus}"`,
    `"${a.contactNumber}"`,
    `"${a.email || ''}"`,
    `"${a.address.municipality}"`,
    `"${a.address.barangay}"`,
    `"${a.fullAddressString}"`,
    `"${a.employmentStatus}"`,
    `"${a.employmentType || ''}"`,
    `"${a.highestEducationalAttainment}"`,
    `"${a.referredPrograms.join(', ')}"`,
    a.is4psBeneficiary ? 'Yes' : 'No',
    a.hasDisability ? 'Yes' : 'No',
    `"${a.disabilities.join(', ')}"`,
    a.isOfw ? 'Current OFW' : a.isFormerOfw ? 'Former OFW' : 'No',
    `"${a.preferredOccupations.join(', ')}"`,
    `"${a.preferredLocalLocations.join(', ')}"`,
    `"${ENTRY_SOURCE_LABELS[a.enteredBy]}"`,
    a.createdAt ? a.createdAt.slice(0, 10) : 'N/A',
  ])

  const csvContent =
    'data:text/csv;charset=utf-8,\uFEFF' +
    [headers.join(','), ...rows.map((e) => e.join(','))].join('\n')
  const encodedUri = encodeURI(csvContent)
  const link = document.createElement('a')
  link.setAttribute('href', encodedUri)
  link.setAttribute(
    'download',
    `Applicants_Registry_${filterSummary}_${new Date().toISOString().slice(0, 10)}.csv`
  )
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}

// ─── Fast Encoding Date Helpers (MM/DD/YYYY) ───

/**
 * Auto-masks user input into MM/DD/YYYY format for high-speed numeric data entry.
 * Progressive formatting allows typing 8 continuous digits on the numpad (e.g. 10241998 -> 10/24/1998).
 */
export function maskDateOfBirthInput(raw: string): string {
  if (!raw) return ''

  // Support pasted ISO YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) {
    const [y, m, d] = raw.split('-')
    return `${m}/${d.slice(0, 2)}/${y}`
  }

  const digits = raw.replace(/\D/g, '').slice(0, 8)
  if (!digits) return ''

  if (digits.length <= 2) {
    return raw.endsWith('/') && digits.length === 2 ? `${digits}/` : digits
  }

  if (digits.length <= 4) {
    const mm = digits.slice(0, 2)
    const dd = digits.slice(2)
    return raw.endsWith('/') && digits.length === 4 ? `${mm}/${dd}/` : `${mm}/${dd}`
  }

  const mm = digits.slice(0, 2)
  const dd = digits.slice(2, 4)
  const yyyy = digits.slice(4, 8)
  return `${mm}/${dd}/${yyyy}`
}

/**
 * Validates whether an MM/DD/YYYY string is a valid historical calendar date.
 */
export function isValidMMDDYYYY(dateStr: string): boolean {
  if (!dateStr || dateStr.length !== 10) return false
  const match = dateStr.match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
  if (!match) return false

  const month = parseInt(match[1], 10)
  const day = parseInt(match[2], 10)
  const year = parseInt(match[3], 10)

  if (month < 1 || month > 12) return false
  if (year < 1900) return false

  const currentYear = new Date().getFullYear()
  if (year > currentYear) return false

  const daysInMonth = new Date(year, month, 0).getDate()
  if (day < 1 || day > daysInMonth) return false

  const birthDate = new Date(year, month - 1, day)
  const today = new Date()
  today.setHours(23, 59, 59, 999)
  if (birthDate > today) return false

  return true
}

/**
 * Converts an MM/DD/YYYY string to ISO YYYY-MM-DD for PostgreSQL storage.
 */
export function parseMMDDYYYYToISO(dateStr: string): string | null {
  if (!dateStr) return null
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr
  const match = dateStr.match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
  if (!match) return null
  if (!isValidMMDDYYYY(dateStr)) return null
  const [, mm, dd, yyyy] = match
  return `${yyyy}-${mm}-${dd}`
}

/**
 * Converts an ISO YYYY-MM-DD string to MM/DD/YYYY format.
 */
export function parseISOToMMDDYYYY(isoStr: string): string {
  if (!isoStr) return ''
  const clean = isoStr.split('T')[0]
  const match = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return isoStr
  const [, yyyy, mm, dd] = match
  return `${mm}/${dd}/${yyyy}`
}

/**
 * Computes exact chronological age in years from MM/DD/YYYY or YYYY-MM-DD date string.
 */
export function calculateAgeFromDateString(dateStr: string): number | undefined {
  if (!dateStr) return undefined
  let birthDate: Date | null = null

  if (/^\d{2}\/\d{2}\/\d{4}$/.test(dateStr)) {
    if (!isValidMMDDYYYY(dateStr)) return undefined
    const [mm, dd, yyyy] = dateStr.split('/').map(Number)
    birthDate = new Date(yyyy, mm - 1, dd)
  } else if (/^\d{4}-\d{2}-\d{2}/.test(dateStr)) {
    const [yyyy, mm, dd] = dateStr.split('T')[0].split('-').map(Number)
    birthDate = new Date(yyyy, mm - 1, dd)
  }

  if (!birthDate || isNaN(birthDate.getTime())) return undefined

  const today = new Date()
  let calculatedAge = today.getFullYear() - birthDate.getFullYear()
  const m = today.getMonth() - birthDate.getMonth()
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
    calculatedAge--
  }

  if (calculatedAge >= 0 && calculatedAge < 125) {
    return calculatedAge
  }
  return undefined
}

/** Same name and birthdate, and no different middle name: one person, one record (guard_one_record_per_person, migration 199) */
export function isSamePersonMatch(match: ExistingApplicantMatch | null | undefined, middleName?: string | null): boolean {
  if (match?.confidence !== 'exact') return false
  const typed = (middleName ?? '').trim().toLowerCase()
  const existing = (match.existingApplicant.middle_name ?? '').trim().toLowerCase()
  return !typed || !existing || typed === existing
}
