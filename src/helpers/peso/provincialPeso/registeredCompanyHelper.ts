import type { RouteLocationRaw } from 'vue-router'
import type { CompanyDirectoryRow } from '@/types/peso/provincialPeso/registeredCompany'
import { formatDisplayDateInWords } from '@/helpers/common/dateFormatHelper'

/** A company account has at most one Form 2 (register_company_establishment, migration 074) */
export function getCompanyEstablishment<T>(row: { establishments: T[] }): T | null {
  return row.establishments?.[0] ?? null
}

/** Form 2 business name, falling back to the account's company name */
export function getCompanyDisplayName(row: { company_name: string; establishments: { business_name: string }[] }): string {
  return getCompanyEstablishment(row)?.business_name || row.company_name
}

export function getCompanyLocation(row: Pick<CompanyDirectoryRow, 'city_municipality' | 'province'>): string {
  return [row.city_municipality, row.province].filter(Boolean).join(', ')
}

/** "December 26, 2026": this page shows the month in words */
export function formatRegisteredDate(value: string): string {
  return formatDisplayDateInWords(value)
}

interface RegisteredCompanyRoutes {
  list: string
  review: string
  add: string
  edit: string
  /** Links companies register through, and the forms sent with them; null for the admin, which has no office */
  links: { list: string; forms: string; form: string } | null
  /** NSRP Form 2: the employer picker and the generate page; null for the admin, which doesn't print it */
  form2: { list: string; generate: string } | null
}

/** Route names of the Companies pages, under each role's own layout */
export function getRegisteredCompanyRoutes(role: string | null | undefined): RegisteredCompanyRoutes {
  if (role === 'admin') {
    return { list: 'company', review: 'admin-company-review', add: 'admin-company-new', edit: 'admin-company-edit', links: null, form2: null }
  }
  const list = role === 'municipal_peso' ? 'municipal-peso-registered-companies' : 'provincial-peso-registered-companies'
  return {
    list,
    review: `${list}-review`,
    add: `${list}-new`,
    edit: `${list}-edit`,
    links: { list: `${list}-links`, forms: `${list}-links-forms`, form: `${list}-links-form` },
    form2: { list: `${list}-form2`, generate: `${list}-form2-generate` },
  }
}

/** A company's own page: the review for an account, the Form 2 for a company without one */
export function getCompanyPageRoute(
  role: string | null | undefined,
  row: Pick<CompanyDirectoryRow, 'company_id' | 'establishment_id'>,
): RouteLocationRaw {
  const routes = getRegisteredCompanyRoutes(role)
  return row.company_id
    ? { name: routes.review, params: { companyId: row.company_id } }
    : { name: routes.edit, params: { establishmentId: row.establishment_id ?? '' } }
}
