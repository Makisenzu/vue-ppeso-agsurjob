import { formatDisplayDate, formatDisplayDateTime } from '@/helpers/common/dateFormatHelper'
import type { ApplicantInsert } from '@/types/peso/provincialPeso/applicantEntry'
import type {
  RegistrationAcceptFields,
  RegistrationLinkRow,
  RegistrationPayload,
  RegistrationSubmissionStatus,
} from '@/types/peso/registrationLink'

export const SUBMISSION_STATUS_LABELS: Record<RegistrationSubmissionStatus, string> = {
  pending: 'For Review',
  accepted: 'Accepted',
  rejected: 'Rejected',
}

export const SUBMISSION_STATUS_BADGE: Record<RegistrationSubmissionStatus, string> = {
  pending: 'border-warning/30 bg-warning/10 text-warning',
  accepted: 'border-success/30 bg-success/10 text-success',
  rejected: 'border-destructive/30 bg-destructive/10 text-destructive',
}

/** The address a jobseeker opens: <site>/register/<token> */
export function registrationLinkUrl(token: string): string {
  return `${window.location.origin}/register/${token}`
}

/** Takes forms now: on, and not past its closing time */
export function isLinkOpen(link: Pick<RegistrationLinkRow, 'is_active' | 'closes_at'>, now = new Date()): boolean {
  return link.is_active && (!link.closes_at || new Date(link.closes_at) > now)
}

export function linkStateLabel(link: Pick<RegistrationLinkRow, 'is_active' | 'closes_at'>): string {
  if (!link.is_active) return 'Off'
  return isLinkOpen(link) ? 'Open' : 'Closed'
}

/** "Closes 12/31/2026 5:00 PM", or "No closing date" */
export function linkClosingLabel(closesAt: string | null): string {
  return closesAt ? `Closes ${formatDisplayDateTime(closesAt)}` : 'No closing date'
}

/** A date input's end of day (local time) as an ISO timestamp, so "closes on the 31st" includes the 31st */
export function endOfDayIso(date: string): string | null {
  if (!date) return null
  const end = new Date(`${date}T23:59:59`)
  return Number.isNaN(end.getTime()) ? null : end.toISOString()
}

export function submissionFullName(row: { first_name: string; middle_name: string | null; surname: string }): string {
  return [row.surname + ',', row.first_name, row.middle_name].filter(Boolean).join(' ')
}

/** The registry record an accepted form becomes: the jobseeker's fields plus the office's */
export function toApplicantInsert(payload: RegistrationPayload, fields: RegistrationAcceptFields): ApplicantInsert {
  const documents = fields.documentsSubmitted.includes('NSRP') ? fields.documentsSubmitted : ['NSRP', ...fields.documentsSubmitted]
  return {
    ...payload,
    referred_programs: fields.referredPrograms.length > 0 ? fields.referredPrograms : null,
    documents_submitted: documents,
    assessed_by_name: fields.assessedByName.trim() || null,
    assessment_date: fields.assessmentDate || null,
    profile_id: null,
  }
}

// ─── What the review page lists, section by section ───

export interface SummaryRow {
  label: string
  value: string
}

export interface SummarySection {
  title: string
  rows: SummaryRow[]
}

const text = (value: unknown): string => {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  return String(value)
}

const list = (value: unknown, separator = ', '): string =>
  Array.isArray(value) && value.length > 0 ? value.map(String).join(separator) : '—'

type Entry = Record<string, unknown>
const entries = (value: unknown): Entry[] => (Array.isArray(value) ? (value as Entry[]) : [])

/** Everything the jobseeker filled in, in the order of the form's steps */
export function describeRegistrationPayload(payload: RegistrationPayload): SummarySection[] {
  const p = payload as Record<string, unknown>
  const address = (p.address ?? {}) as Record<string, string | undefined>
  const street = [address.houseNumber, address.street, address.village].filter(Boolean).join(', ')

  const sections: SummarySection[] = [
    {
      title: 'Personal Information',
      rows: [
        { label: 'Name', value: [p.first_name, p.middle_name, p.surname, p.suffix].filter(Boolean).join(' ') },
        { label: 'Date of Birth', value: formatDisplayDate(p.date_of_birth as string, '—') },
        { label: 'Age', value: text(p.age) },
        { label: 'Sex', value: text(p.sex) },
        { label: 'Civil Status', value: text(p.civil_status) },
        { label: 'Religion', value: text(p.religion) },
        { label: 'Height (ft)', value: text(p.height_ft) },
        { label: 'TIN', value: text(p.tin) },
        { label: 'Contact Numbers', value: list(p.contact_numbers) },
        { label: 'Email', value: text(p.email) },
        { label: 'Address', value: [street, address.barangay && `Brgy. ${address.barangay}`, address.municipality, address.province].filter(Boolean).join(', ') || '—' },
      ],
    },
    {
      title: 'DOLE Status',
      rows: [
        { label: 'Employment Status', value: text(p.employment_status) },
        { label: 'Employment Type', value: text(p.employment_type) },
        { label: 'Reason Unemployed', value: text(p.unemployed_reason) },
        { label: 'Months Looking for Work', value: text(p.months_looking_for_work) },
        { label: '4Ps Beneficiary', value: p.is_4ps_beneficiary ? `Yes${p.household_id_4ps ? ` (Household ID ${p.household_id_4ps})` : ''}` : 'No' },
        { label: 'Person with Disability', value: p.has_disability ? list(p.disabilities) + (p.disability_others ? `, ${p.disability_others}` : '') : 'No' },
        { label: 'OFW', value: p.is_ofw ? `Yes${p.ofw_country ? ` (${p.ofw_country})` : ''}` : 'No' },
        {
          label: 'Former OFW',
          value: p.is_former_ofw
            ? `Yes${p.former_ofw_country ? ` (${p.former_ofw_country})` : ''}${p.former_ofw_return_date ? `, returned ${formatDisplayDate(p.former_ofw_return_date as string)}` : ''}`
            : 'No',
        },
      ],
    },
    {
      title: 'Education',
      rows: [
        { label: 'Currently in School', value: text(p.currently_in_school) },
        ...entries(p.educational_background).map((e) => ({
          label: text(e.level),
          value: [e.course !== 'N/A' ? e.course : null, e.school, e.year_graduated && `Graduated ${e.year_graduated}`, e.undergraduate_level_reached]
            .filter(Boolean)
            .join(' · ') || '—',
        })),
      ],
    },
    {
      title: 'Work Experience & Trainings',
      rows: [
        ...entries(p.work_experiences).map((w) => ({
          label: text(w.position || w.job_title),
          value: [w.company_name, w.inclusive_dates !== 'N/A' ? w.inclusive_dates : null, w.status_of_appointment, w.skills_acquired && `Skills: ${w.skills_acquired}`].filter(Boolean).join(' · ') || '—',
        })),
        ...entries(p.vocational_trainings).map((v) => ({
          label: `Training: ${text(v.course_training_title)}`,
          value: [v.training_institution, v.duration, v.certificates_received].filter(Boolean).join(' · ') || '—',
        })),
      ],
    },
    {
      title: 'Skills & Languages',
      rows: [
        ...entries(p.eligibilities).map((el) => ({
          label: `Eligibility: ${text(el.eligibility_title)}`,
          value: [el.rating && `Rating ${el.rating}`, el.date_of_examination && formatDisplayDate(el.date_of_examination as string)].filter(Boolean).join(' · ') || '—',
        })),
        { label: 'Other Skills', value: [list(p.other_skills), p.other_skills_specified].filter((v) => v && v !== '—').join(', ') || '—' },
        { label: 'Languages', value: entries(p.language_proficiencies).map((l) => String(l.language)).join(', ') || '—' },
      ],
    },
    {
      title: 'Job Preferences',
      rows: [
        { label: 'Preferred Occupations', value: list(p.preferred_occupations) },
        { label: 'Preferred Local Locations', value: list(p.preferred_local_locations, ' · ') },
        { label: 'Preferred Overseas Locations', value: list(p.preferred_overseas_locations) },
        { label: 'Job Type', value: list(p.job_type_preference) },
      ],
    },
  ]
  return sections.filter((section) => section.rows.length > 0)
}
