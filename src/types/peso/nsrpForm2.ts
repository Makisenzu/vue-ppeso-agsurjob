import type { EstablishmentRow } from '@/types/common/establishment'
import type { JobVacancyRow } from '@/types/peso/provincialPeso/jobFair'

/** A row of the NSRP Form 2 employer list */
export type NsrpForm2Employer = Pick<
  EstablishmentRow,
  'id' | 'business_name' | 'trade_name' | 'tin' | 'industry_line' | 'city_municipality' | 'province' | 'contact_person_name'
>

export interface NsrpForm2EmployerQuery {
  search: string
  /** A municipality, or 'ALL' */
  municipality: string
  /** From 1 */
  page: number
  pageSize: number
}

export interface NsrpForm2EmployerPage {
  rows: NsrpForm2Employer[]
  total: number
}

/** The vacancy columns page 2 of the form asks for */
export type NsrpForm2Vacancy = Pick<
  JobVacancyRow,
  | 'id'
  | 'establishment_id'
  | 'position_title'
  | 'job_description'
  | 'nature_of_work'
  | 'place_of_work'
  | 'salary'
  | 'vacancy_count'
  | 'work_experience_months'
  | 'other_qualifications'
  | 'accepts_pwd'
  | 'pwd_disabilities'
  | 'pwd_other_disability'
  | 'educational_level'
  | 'course_shs_strand'
  | 'license'
  | 'eligibility'
  | 'certification'
  | 'language_dialect_spoken'
  | 'posting_date'
  | 'valid_until'
>

/** One employer's form: page 1, and a page 2 per vacancy */
export interface NsrpForm2Entry {
  establishment: EstablishmentRow
  vacancies: NsrpForm2Vacancy[]
}
