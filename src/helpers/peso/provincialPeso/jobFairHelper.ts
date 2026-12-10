import { format, isSameDay, isSameMonth, parseISO } from 'date-fns'
import type { RouteLocationRaw } from 'vue-router'
import type {
  JobFairRegistryApplicant,
  HotsVacancyOption,
  HotsWithDetails,
  JobFairStatus,
  JobFairWithCounts,
} from '@/types/peso/provincialPeso/jobFair'
import { DISPLAY_DATE_FORMAT } from '@/helpers/common/dateFormatHelper'

/**
 * Status the database assigns from the dates (esmdd.job_fair_status_for, migration 026).
 * Takes yyyy-mm-dd strings; blank dates count as Upcoming.
 */
export function getJobFairStatusForDates(startDate: string, endDate: string): Exclude<JobFairStatus, 'Cancelled'> {
  const today = format(new Date(), 'yyyy-MM-dd')
  if (!startDate || today < startDate.slice(0, 10)) return 'Upcoming'
  if (endDate && today > endDate.slice(0, 10)) return 'Completed'
  return 'Ongoing'
}

const STATUS_BADGE_CLASS: Record<string, string> = {
  upcoming: 'bg-info/10 text-info border-info/30',
  ongoing: 'bg-success/10 text-success border-success/30',
  completed: 'bg-muted text-muted-foreground border-border',
  cancelled: 'bg-destructive/10 text-destructive border-destructive/30',
}

export function getJobFairStatusBadgeClass(status?: string | null): string {
  return STATUS_BADGE_CLASS[(status || '').toLowerCase()] ?? 'bg-muted text-muted-foreground border-border'
}

export function formatJobFairSchedule(startDate: string, endDate: string): string {
  const start = parseISO(startDate)
  const end = parseISO(endDate)
  if (Number.isNaN(start.getTime())) return 'N/A'
  if (Number.isNaN(end.getTime()) || isSameDay(start, end)) return format(start, DISPLAY_DATE_FORMAT)
  return `${format(start, DISPLAY_DATE_FORMAT)} – ${format(end, DISPLAY_DATE_FORMAT)}`
}

/** Schedule in words: "Nov 4, 2026", "Nov 4 – 24, 2026" or "Nov 4, 2026 – Dec 14, 2026" */
export function formatJobFairScheduleInWords(startDate: string, endDate: string): string {
  const start = parseISO(startDate)
  const end = parseISO(endDate)
  if (Number.isNaN(start.getTime())) return 'N/A'
  if (Number.isNaN(end.getTime()) || isSameDay(start, end)) return format(start, 'MMM d, yyyy')
  if (isSameMonth(start, end)) return `${format(start, 'MMM d')} – ${format(end, 'd, yyyy')}`
  return `${format(start, 'MMM d, yyyy')} – ${format(end, 'MMM d, yyyy')}`
}

const PARTICIPANT_STATUS_BADGE_CLASS: Record<string, string> = {
  registered: 'bg-info/10 text-info border-info/30',
  confirmed: 'bg-success/10 text-success border-success/30',
  attended: 'bg-primary/10 text-primary border-primary/30',
  cancelled: 'bg-destructive/10 text-destructive border-destructive/30',
}

export function getParticipantStatusBadgeClass(status?: string | null): string {
  return PARTICIPANT_STATUS_BADGE_CLASS[(status || '').toLowerCase()] ?? 'bg-muted text-muted-foreground border-border'
}

const VACANCY_STATUS_BADGE_CLASS: Record<string, string> = {
  open: 'bg-success/10 text-success border-success/30',
  active: 'bg-success/10 text-success border-success/30',
  filled: 'bg-info/10 text-info border-info/30',
  closed: 'bg-muted text-muted-foreground border-border',
  cancelled: 'bg-destructive/10 text-destructive border-destructive/30',
}

export function getVacancyStatusBadgeClass(status?: string | null): string {
  return VACANCY_STATUS_BADGE_CLASS[(status || '').toLowerCase()] ?? 'bg-muted text-muted-foreground border-border'
}

export function formatParticipantAddress(parts: {
  street?: string | null
  barangay?: string | null
  city_municipality?: string | null
  province?: string | null
}): string {
  const address = [parts.street, parts.barangay, parts.city_municipality, parts.province]
    .map((value) => value?.trim())
    .filter(Boolean)
    .join(', ')
  return address || '—'
}

export function formatOptionalDate(value?: string | null): string {
  if (!value) return '—'
  const date = parseISO(value)
  return Number.isNaN(date.getTime()) ? '—' : format(date, DISPLAY_DATE_FORMAT)
}

export function formatCoordinate(value?: number | null): string {
  return typeof value === 'number' ? value.toFixed(6) : '—'
}

/** Number of employers participating in the job fair. */
export function getJobFairParticipantCount(row: JobFairWithCounts): number {
  return row.job_fair_participants?.[0]?.count ?? 0
}

/** Number of registry applicants who registered for / attended the job fair. */
export function getJobFairApplicantCount(row: JobFairWithCounts): number {
  return row.job_fair_applicants?.[0]?.count ?? 0
}

/** Number of applicants hired on the spot at the job fair. */
export function getJobFairHotsCount(row: JobFairWithCounts): number {
  return row.hots?.[0]?.count ?? 0
}

const ATTENDEE_STATUS_BADGE_CLASS: Record<string, string> = {
  registered: 'bg-info/10 text-info border-info/30',
  attended: 'bg-success/10 text-success border-success/30',
}

export function getAttendeeStatusBadgeClass(status?: string | null): string {
  return ATTENDEE_STATUS_BADGE_CLASS[(status || '').toLowerCase()] ?? 'bg-muted text-muted-foreground border-border'
}

/** Total openings across every vacancy posted for the job fair. */
export function getJobFairVacancyTotal(row: JobFairWithCounts): number {
  return (row.job_fair_vacancies ?? []).reduce((sum, vacancy) => sum + (vacancy.vacancy_count ?? 0), 0)
}

// ─── Hired on the Spot ───

/** Full name of a hired applicant as stored on the HOTS record. */
export function formatHireName(
  row: Pick<HotsWithDetails, 'applicant_first_name' | 'applicant_middle_name' | 'applicant_last_name'>
): string {
  return [row.applicant_first_name, row.applicant_middle_name, row.applicant_last_name].filter(Boolean).join(' ')
}

/** Full name of a registry applicant (`applicants.applicants`). */
export function formatRegistryName(applicant: JobFairRegistryApplicant): string {
  return [applicant.first_name, applicant.middle_name, applicant.surname, applicant.suffix].filter(Boolean).join(' ')
}

/** First contact number of a registry applicant — the one the HOTS trigger copies (contact_numbers[1]). */
export function getRegistryPhone(applicant: JobFairRegistryApplicant): string {
  return applicant.contact_numbers?.[0]?.trim() ?? ''
}

/** Openings left on a vacancy; null when vacancy_count is not set (no limit). */
export function getVacancySlotsLeft(option: HotsVacancyOption): number | null {
  if (option.vacancy_count == null) return null
  return Math.max(option.vacancy_count - (option.hots?.[0]?.count ?? 0), 0)
}

// ─── Job fair page sections (tabs) ───
export const JOB_FAIR_SECTIONS = ['employers', 'attendees', 'hots'] as const
export type JobFairSection = (typeof JOB_FAIR_SECTIONS)[number]

/** The `?tab=` value as a section; anything else opens Employers */
export function toJobFairSection(value: unknown): JobFairSection {
  return JOB_FAIR_SECTIONS.includes(value as JobFairSection) ? (value as JobFairSection) : 'employers'
}

/**
 * The job fair page opened on one tab: where the add / edit pages return to. `routeName` maps the
 * Provincial PESO route name to the signed-in PESO's (usePesoScope().pesoRoute).
 */
export function jobFairSectionRoute(
  jobFairId: string,
  section: JobFairSection,
  routeName: (name: string) => string = (name) => name
): RouteLocationRaw {
  return {
    name: routeName('provincial-peso-job-fair-participants'),
    params: { jobFairId },
    query: section === 'employers' ? {} : { tab: section },
  }
}
