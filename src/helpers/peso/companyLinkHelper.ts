import type { SummarySection } from '@/helpers/peso/registrationLinkHelper'
import type { EstablishmentFormFields } from '@/types/common/establishment'

const TOKEN_PATTERN = /^[0-9a-f]{32}$/

/** The address a company opens: <site>/register-company/<token> */
export function companyLinkUrl(token: string): string {
  return `${window.location.origin}/register-company/${token}`
}

/** The company link token in the sign-up address (?company_link=…), or null */
export function toCompanyLinkToken(value: unknown): string | null {
  return typeof value === 'string' && TOKEN_PATTERN.test(value) ? value : null
}

/** What a company filled in on NSRP Form 2, section by section */
export function describeEstablishmentForm(form: Partial<EstablishmentFormFields>): SummarySection[] {
  const text = (value: string | null | undefined) => value || '—'
  return [
    {
      title: 'Employer Information',
      rows: [
        { label: 'Business Name', value: text(form.business_name) },
        { label: 'Trade Name', value: text(form.trade_name) },
        { label: 'Acronym', value: text(form.acronym) },
        { label: 'TIN', value: text(form.tin) },
        { label: 'Employer Category', value: text(form.employer_category) },
        { label: 'Employer Type', value: text(form.public_employer_type ?? form.private_employer_type) },
        { label: 'Total Workforce', value: text(form.total_workforce) },
        { label: 'Line of Industry', value: text(form.industry_line) },
        { label: 'Owner / President', value: text(form.owner_president_name) },
      ],
    },
    {
      title: 'Contact & Address',
      rows: [
        { label: 'Contact Person', value: text(form.contact_person_name) },
        { label: 'Position', value: text(form.contact_person_position) },
        { label: 'Email Address', value: text(form.email_address) },
        { label: 'Mobile Number', value: text(form.mobile_number) },
        { label: 'Telephone Number', value: text(form.telephone_number) },
        { label: 'Fax Number', value: text(form.fax_number) },
        {
          label: 'Address',
          value: text(
            [form.street, form.barangay && `Brgy. ${form.barangay}`, form.city_municipality, form.province].filter(Boolean).join(', '),
          ),
        },
        { label: 'Office', value: form.is_main_office === false ? 'Branch' : 'Main Office' },
      ],
    },
  ]
}
