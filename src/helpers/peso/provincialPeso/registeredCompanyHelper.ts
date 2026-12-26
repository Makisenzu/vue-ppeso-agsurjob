import type { RegisteredCompanyListItem } from '@/types/peso/provincialPeso/registeredCompany'
import { formatDisplayDateInWords } from '@/helpers/common/dateFormatHelper'

/** A company account has at most one Form 2 (register_company_establishment, migration 074) */
export function getCompanyEstablishment<T>(row: { establishments: T[] }): T | null {
  return row.establishments?.[0] ?? null
}

/** Form 2 business name, falling back to the account's company name */
export function getCompanyDisplayName(
  row: Pick<RegisteredCompanyListItem, 'company_name' | 'establishments'>,
): string {
  return getCompanyEstablishment(row)?.business_name || row.company_name
}

export function getCompanyLocation(row: RegisteredCompanyListItem): string {
  const establishment = getCompanyEstablishment(row)
  return [establishment?.city_municipality, establishment?.province].filter(Boolean).join(', ')
}

/** "December 26, 2026": this page shows the month in words */
export function formatRegisteredDate(value: string): string {
  return formatDisplayDateInWords(value)
}

interface RegisteredCompanyRoutes {
  list: string
  review: string
  /** NSRP Form 2: the employer picker and the generate page; null for the admin, which doesn't print it */
  form2: { list: string; generate: string } | null
}

/** Route names of the Companies pages; the admin has the list and the review under its own layout */
export function getRegisteredCompanyRoutes(role: string | null | undefined): RegisteredCompanyRoutes {
  return role === 'admin'
    ? { list: 'company', review: 'admin-company-review', form2: null }
    : {
        list: 'provincial-peso-registered-companies',
        review: 'provincial-peso-registered-companies-review',
        form2: {
          list: 'provincial-peso-registered-companies-form2',
          generate: 'provincial-peso-registered-companies-form2-generate',
        },
      }
}
