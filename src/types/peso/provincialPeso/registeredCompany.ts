import type { EstablishmentRow } from '@/types/common/establishment'
import type { CompanyReviewStatus } from '@/types/employer/companyRequirement'
import type { Database } from '@/types/database.types'

type CompanyRow = Database['employers']['Tables']['companies']['Row']

/** A company's status as its PESO office set it (verification_remarks: migration 079) */
export interface CompanyVerification {
  verification_status: CompanyRow['verification_status']
  verification_remarks: string | null
}

/** One company on the review page: its whole profile and Form 2 */
export type RegisteredCompanyProfile = CompanyRow & { establishments: EstablishmentRow[] }

/**
 * A row of the Companies list (employers.company_directory_page, migration 184): an NSRP Form 2, with or
 * without an account, or an account that has not filed one yet (establishment_id null).
 */
export interface CompanyDirectoryRow {
  establishment_id: string | null
  company_id: string | null
  business_name: string
  trade_name: string | null
  tin: string | null
  industry_line: string | null
  city_municipality: string | null
  province: string | null
  contact_person_name: string | null
  contact_email: string | null
  contact_number: string | null
  /** The account's verification, or the Form 2's own review for a company without an account */
  status: CompanyReviewStatus
  registered_at: string
}

export type CompanyDirectorySort = 'newest' | 'oldest' | 'name' | 'name_desc'

export interface CompanyDirectoryQuery {
  search: string
  /** A municipality name or key, or 'ALL' */
  municipality: string
  status: CompanyReviewStatus | 'ALL'
  sort: CompanyDirectorySort
  /** Leaves out accounts that have not filed a Form 2 */
  withForm2Only?: boolean
  /** From 1 */
  page: number
  pageSize: number
}

export interface CompanyTown {
  town_key: string
  town: string
  companies: number
}
