/** Free Wellness Services (migrations 140–145): esmdd.wellness_services, wellness_demonstrators, wellness_service_demonstrators */

export const WELLNESS_CATEGORIES = ['Massage', 'Manicure / Pedicure', 'Haircut', 'Rebond'] as const
export type WellnessCategory = (typeof WELLNESS_CATEGORIES)[number]

export interface WellnessDemonstrator {
  id: string
  /** Their NSRP record in the Entry of Applicants (migration 144); null for one typed in before it */
  applicant_id: string | null
  /** Copied from the applicant */
  full_name: string
  category: WellnessCategory
  contact_number: string | null
  remarks: string | null
  /** Inactive: kept on past services, no longer offered in the picker */
  is_active: boolean
  /** Services they are listed on */
  service_count: number
}

/** A demonstrator as listed on a service */
export type WellnessServiceDemonstrator = Pick<WellnessDemonstrator, 'id' | 'full_name' | 'category' | 'contact_number' | 'is_active'>

export interface WellnessService {
  id: string
  /** One or more, in WELLNESS_CATEGORIES order */
  categories: WellnessCategory[]
  title: string
  /** Where it is held: town, barangay (PSGC name and code), purok */
  municipality: string | null
  barangay: string | null
  barangay_code: string | null
  purok: string | null
  latitude: number | null
  longitude: number | null
  /** ISO timestamps */
  starts_at: string
  ends_at: string
  remarks: string | null
  demonstrators: WellnessServiceDemonstrator[]
  /** People who availed it */
  beneficiary_count: number
}

export interface WellnessServiceFormValues {
  categories: WellnessCategory[]
  title: string
  municipality: string
  barangay: string
  barangayCode: string
  purok: string
  latitude: number | null
  longitude: number | null
  /** datetime-local input values (yyyy-MM-ddTHH:mm, local time) */
  startsAt: string
  endsAt: string
  remarks: string
  demonstratorIds: string[]
}

export interface WellnessDemonstratorFormValues {
  /** Picked from the Entry of Applicants */
  applicantId: string
  /** The picked applicant's name (the database copies it from the applicant) */
  applicantName: string
  category: WellnessCategory | ''
  remarks: string
  isActive: boolean
}

export interface WellnessServiceFilters {
  search: string
  category: WellnessCategory | 'ALL'
  /** Upcoming (not ended yet) or past */
  when: 'ALL' | 'UPCOMING' | 'PAST'
}

export interface WellnessDemonstratorFilters {
  search: string
  category: WellnessCategory | 'ALL'
  status: 'ALL' | 'ACTIVE' | 'INACTIVE'
}

export const WELLNESS_SEXES = ['Male', 'Female'] as const
export type WellnessSex = (typeof WELLNESS_SEXES)[number]
export const WELLNESS_CIVIL_STATUSES = ['Single', 'Married', 'Widowed', 'Separated', 'Solo Parent'] as const

/** Someone who availed a service (migration 141): basic information, no NSRP record */
export interface WellnessBeneficiary {
  id: string
  service_id: string
  first_name: string
  middle_name: string | null
  last_name: string
  region: string
  province: string | null
  city_municipality: string
  barangay: string
  barangay_code: string | null
  /** ISO date; the page shows the age */
  birth_date: string
  sex: WellnessSex
  civil_status: (typeof WELLNESS_CIVIL_STATUSES)[number]
  religion: string | null
  contact_number: string | null
  /** Optional (migration 146): e.g. Barangay Captain */
  position: string | null
  /** Optional (migration 146): an NSRP disability type; null = none */
  disability: string | null
  /** Optional (migration 146): ethnicity / tribe */
  ethnicity: string | null
  /** What they availed: one or more of the service's categories (migration 145) */
  categories: WellnessCategory[]
}

export interface WellnessBeneficiaryFormValues {
  firstName: string
  middleName: string
  lastName: string
  /** PSGC names as picked, and the barangay's code */
  region: string
  province: string
  cityMunicipality: string
  barangay: string
  barangayCode: string
  /** yyyy-MM-dd */
  birthDate: string
  sex: WellnessBeneficiary['sex'] | ''
  civilStatus: WellnessBeneficiary['civil_status'] | ''
  religion: string
  contactNumber: string
  position: string
  /** '' = none */
  disability: string
  ethnicity: string
  categories: WellnessCategory[]
}
