import type { CompanyMediaFields, EmployerRecord, VerificationStatus } from '@/types/employer/companyProfile'
import type { EstablishmentRow } from '@/types/common/establishment'
import type { BadgeVariants } from '@/components/ui/badge'

/**
 * Maps a verification status enum value to a human-readable label.
 */
export function formatVerificationStatus(
  status: VerificationStatus | null | undefined,
): string {
  if (!status) return 'Unverified'

  const labels: Record<VerificationStatus, string> = {
    pending: 'Pending Review',
    approved: 'Verified',
    rejected: 'Rejected',
    active: 'Active',
    closed: 'Closed',
  }

  return labels[status] ?? 'Unknown'
}

/**
 * Returns the appropriate shadcn Badge variant for a given verification status.
 */
export function getVerificationBadgeVariant(
  status: VerificationStatus | null | undefined,
): BadgeVariants['variant'] {
  if (!status) return 'outline'

  const variants: Record<VerificationStatus, BadgeVariants['variant']> = {
    pending: 'secondary',
    approved: 'default',
    rejected: 'destructive',
    active: 'default',
    closed: 'outline',
  }

  return variants[status] ?? 'outline'
}

/**
 * Formats an employee count into a display-friendly string.
 */
export function formatEmployeeCount(count: number | null | undefined): string {
  if (count === null || count === undefined) return 'Not specified'
  if (count === 0) return 'Not specified'
  if (count === 1) return '1 employee'
  return `${count.toLocaleString()} employees`
}

/**
 * Null-safe field formatter. Returns the value if truthy, otherwise the fallback.
 */
export function formatCompanyField(
  value: string | null | undefined,
  fallback = 'Not specified',
): string {
  return value?.trim() || fallback
}

/** Reads the cover path (migration 076) from a company row, typed or not yet regenerated */
export function getCompanyCoverPath(company: object | null | undefined): string | null {
  return (company as CompanyMediaFields | null | undefined)?.cover_photo_path ?? null
}

/** Reads the logo path (migration 078) from a company row, typed or not yet regenerated */
export function getCompanyLogoPath(company: object | null | undefined): string | null {
  return (company as CompanyMediaFields | null | undefined)?.logo_path ?? null
}

/** Up to two initials of a person's name, for avatar fallbacks */
export function getNameInitials(name: string | null | undefined): string {
  const words = (name ?? '').trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return '?'
  return (words[0].charAt(0) + (words.length > 1 ? words[words.length - 1].charAt(0) : '')).toUpperCase()
}

/** A labelled value of the company profile */
export interface CompanyProfileRow {
  label: string
  value: string
}

type CompanyInput = EmployerRecord | null | undefined
type Form2Input = EstablishmentRow | null | undefined

/** The employer half of Form 2 plus the company-only fields (company's own profile and the PESO review page) */
export function buildCompanyDetailRows(company: CompanyInput, form2: Form2Input): CompanyProfileRow[] {
  const employerType = form2?.employer_category === 'Public' ? form2?.public_employer_type : form2?.private_employer_type
  return [
    { label: 'Business name', value: form2?.business_name ?? formatCompanyField(company?.company_name, 'Unnamed Company') },
    { label: 'Trade name', value: form2?.trade_name ?? '' },
    { label: 'Acronym', value: form2?.acronym ?? '' },
    { label: 'TIN', value: form2?.tin ?? '' },
    { label: 'Employer category', value: [form2?.employer_category, employerType].filter(Boolean).join(' · ') },
    { label: 'Total workforce', value: form2?.total_workforce ?? '' },
    { label: 'Line of industry', value: form2?.industry_line ?? company?.industry ?? '' },
    { label: 'Owner / President', value: form2?.owner_president_name ?? '' },
    { label: 'Business type', value: company?.business_type ?? '' },
    { label: 'Registration number', value: company?.registration_number ?? '' },
  ]
}

/** The contact and address half of Form 2 */
export function buildCompanyContactRows(company: CompanyInput, form2: Form2Input): CompanyProfileRow[] {
  return [
    { label: 'Contact person', value: form2?.contact_person_name ?? '' },
    { label: 'Position', value: form2?.contact_person_position ?? '' },
    { label: 'Email address', value: form2?.email_address ?? company?.company_email ?? '' },
    { label: 'Mobile number', value: form2?.mobile_number ?? '' },
    { label: 'Telephone number', value: form2?.telephone_number ?? '' },
    { label: 'Fax number', value: form2?.fax_number ?? '' },
    { label: 'Address', value: company?.company_address ?? '' },
    { label: 'Office', value: form2 ? (form2.is_main_office ? 'Main office' : 'Branch') : '' },
    { label: 'Website', value: company?.website?.trim() ?? '' },
  ]
}
