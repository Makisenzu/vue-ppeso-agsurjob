import type { ReferralTarget } from '@/helpers/peso/pesoReferralHelper'
import type { Database } from '@/types/database.types'

export type ApplicantRow = Database['applicants']['Tables']['applicants']['Row']
export type ApplicantInsert = Database['applicants']['Tables']['applicants']['Insert']
export type ApplicantUpdate = Database['applicants']['Tables']['applicants']['Update']

export interface ParsedAddress {
  houseNumber?: string
  street?: string
  village?: string
  barangay: string
  municipality: string
  province: string
  region?: string
}

export interface EducationalBackgroundItem {
  level?: string
  school?: string
  course?: string
  year_graduated?: string | number
  awards?: string
  undergraduate_level_reached?: string
}

export interface WorkExperienceItem {
  company_name?: string
  address?: string
  position?: string
  job_title?: string
  inclusive_dates?: string
  number_of_months?: string | number
  monthly_salary?: string | number
  status_of_appointment?: string
  skills_acquired?: string
}

export interface VocationalTrainingItem {
  course_training_title?: string
  duration?: string
  training_institution?: string
  skills_acquired?: string
  certificates_received?: string
  document_path?: string
  document_name?: string
}

export interface EligibilityItem {
  eligibility_title?: string
  rating?: string | number
  date_of_examination?: string
  place_of_examination?: string
  document_path?: string
  document_name?: string
}

export interface LanguageProficiencyItem {
  language?: string
  read?: boolean
  write?: boolean
  speak?: boolean
  understand?: boolean
}

/** Who put the jobseeker in the registry (applicants.applicants.entered_by, migration 147) */
export type ApplicantEntrySource = 'provincial_peso' | 'municipal_peso' | 'applicant'

export interface ApplicantEntryRecord {
  id: string
  enteredBy: ApplicantEntrySource
  /** The Municipal PESO that entered them, normalized town (applicants.entered_by_office, migration 171) */
  enteredByOffice: string | null
  profileId: string | null
  firstName: string
  middleName: string | null
  surname: string
  suffix: string | null
  fullName: string
  email: string | null
  contactNumber: string
  allContactNumbers: string[]
  dateOfBirth: string
  age: number | null
  sex: string
  civilStatus: string
  religion: string | null
  heightFt: number | null
  tin: string | null
  address: ParsedAddress
  fullAddressString: string
  employmentStatus: string
  employmentType: string | null
  unemployedReason: string | null
  selfEmployedType: string | null
  /** The applicant's own answer; null = not asked (migration 190) */
  isUnderemployed: boolean | null
  /** By the PSA's definition: 'Visible' (under 40 hours a week) or 'Invisible' */
  underemployment: string | null
  weeklyWorkHours: string | null
  underemploymentWants: string[]
  underemploymentReasons: string[]
  monthsLookingForWork: number | null
  is4psBeneficiary: boolean
  householdId4ps: string | null
  hasDisability: boolean
  disabilities: string[]
  disabilityOthers: string | null
  isOfw: boolean
  ofwCountry: string | null
  isFormerOfw: boolean
  formerOfwCountry: string | null
  formerOfwReturnDate: string | null
  currentlyInSchool: boolean
  highestEducationalAttainment: string
  educationalBackground: EducationalBackgroundItem[]
  workExperiences: WorkExperienceItem[]
  vocationalTrainings: VocationalTrainingItem[]
  eligibilities: EligibilityItem[]
  languageProficiencies: LanguageProficiencyItem[]
  preferredOccupations: string[]
  preferredLocalLocations: string[]
  preferredOverseasLocations: string[]
  jobTypePreference: string[]
  otherSkills: string[]
  otherSkillsSpecified: string | null
  referredPrograms: string[]
  assessedByName: string | null
  assessmentDate: string | null
  createdAt: string | null
  updatedAt: string | null
}

export interface ApplicantRegistryFilters {
  search: string
  gender: string
  employmentStatus: string
  program: string
  municipality: string
  /** 'ALL' or an ApplicantEntrySource */
  enteredBy: string
}

export interface ApplicantStatsSummary {
  total: number
  gip: number
  tupad: number
  spes: number
  byProvincialPeso: number
  byMunicipalPeso: number
  byApplicant: number
}

export interface ProgramReferralSummary {
  program: string
  success: boolean
  /** The office it was referred to ("Prosperidad PESO"); unset when added to this office's own list */
  referredTo?: string
  recordId?: string
  error?: string
  gipRow?: any
}

export interface ApplicantMatchProfile {
  id: string
  surname: string
  first_name: string
  middle_name?: string | null
  suffix?: string | null
  sex?: string | null
  date_of_birth?: string | null
  age?: number | null
  civil_status?: string | null
  address?: any
  contact_numbers?: any
  email?: string | null
  referred_programs?: string[] | null
  created_at?: string | null
  updated_at?: string | null
  [key: string]: any
}

export interface ExistingApplicantMatch {
  existingApplicant: ApplicantMatchProfile
  matchedBy: 'name_and_dob' | 'name_only'
  confidence: 'exact' | 'high' | 'possible'
  existingPrograms: string[]
}

export type DuplicateResolutionAction = 'link_program' | 'create_new' | 'skip'

export interface DuplicateResolutionChoice {
  applicantIndex?: number
  action: DuplicateResolutionAction
  targetProgram: string
  updateProfileInfo?: boolean
  existingApplicantId: string
  /** The office that handles the program; this one by default */
  target?: ReferralTarget
}
