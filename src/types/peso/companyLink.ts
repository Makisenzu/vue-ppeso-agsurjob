import type { EstablishmentFormFields, EstablishmentRow } from '@/types/common/establishment'
import type { RegistrationLinkRow, RegistrationSubmissionStatus } from '@/types/peso/registrationLink'

/** Which registration links a links page manages: jobseekers (migration 170) or companies (184) */
export type LinkKind = 'jobseeker' | 'company'

/** A link of either kind; account_count (companies that signed up through it) is on company links only */
export type SharedLinkRow = RegistrationLinkRow & { account_count?: number }

/** An already registered company that matches the details typed in (employers.find_matching_establishments) */
export type EstablishmentMatch = Pick<
  EstablishmentRow,
  'id' | 'business_name' | 'trade_name' | 'city_municipality' | 'province'
> & {
  /** False for a branch: the same TIN in another town */
  same_town: boolean
  /** Already in this office's list (always true for Provincial PESO, which sees every company) */
  is_mine: boolean
}

/** One NSRP Form 2 sent through a company link, as the review list shows it (no payload) */
export interface CompanyLinkFormListItem {
  id: string
  link_id: string
  business_name: string
  trade_name: string | null
  tin: string | null
  city_municipality: string
  contact_person_name: string | null
  contact_number: string | null
  status: RegistrationSubmissionStatus
  establishment_id: string | null
  submitted_at: string
  company_links: { label: string } | null
}

export interface CompanyLinkFormDetail extends CompanyLinkFormListItem {
  payload: Partial<EstablishmentFormFields>
  reviewed_at: string | null
}
