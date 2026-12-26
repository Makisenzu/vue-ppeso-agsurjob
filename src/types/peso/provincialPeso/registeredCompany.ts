import type { EstablishmentRow } from '@/types/common/establishment'
import type { Database } from '@/types/database.types'

type CompanyRow = Database['employers']['Tables']['companies']['Row']

/** A company's status as Provincial PESO set it (verification_remarks: migration 079) */
export interface CompanyVerification {
  verification_status: CompanyRow['verification_status']
  verification_remarks: string | null
}

/** One company on the review page: its whole profile and Form 2 */
export type RegisteredCompanyProfile = CompanyRow & { establishments: EstablishmentRow[] }

/** The Form 2 columns the Registered Companies list shows */
export type RegisteredCompanyEstablishment = Pick<
  EstablishmentRow,
  | 'id'
  | 'business_name'
  | 'trade_name'
  | 'tin'
  | 'industry_line'
  | 'city_municipality'
  | 'province'
>

/** A company account (employers.companies) that signed up through the system, with its linked Form 2 */
export type RegisteredCompanyListItem = Pick<
  CompanyRow,
  'id' | 'company_name' | 'company_email' | 'company_contact' | 'created_at' | 'verification_status'
> & {
  establishments: RegisteredCompanyEstablishment[]
}
