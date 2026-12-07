import { format, isSameDay, isSameMonth, isSameYear } from 'date-fns'
import { toDisplayableDate } from '@/helpers/common/dateFormatHelper'
import { AGUSAN_DEL_SUR_MUNICIPALITIES } from '@/helpers/common/mapboxHelpers'
import { normalizePlace } from '@/helpers/peso/pesoScopeHelper'
import type {
  BulkStatusFormValues,
  ParticipantStatusFormValues,
  ParticipantStatusPatch,
  ParticipantStatusUpdate,
  SkillsDemandCourseLevel,
  SkillsDemandCourseRow,
  SkillsDemandRow,
  SkillsTraining,
  SkillsTrainingFormValues,
  SkillsTrainingParticipant,
  TrainingCompletionStatus,
  TrainingEmploymentStatus,
} from '@/types/peso/provincialPeso/skillsTraining'

/** Rows per page of the trainings, participants, candidates and demand tables */
export const SKILLS_TRAINING_PAGE_SIZE = 10

/** place_key of the towns of Agusan del Sur (same normalizing as applicants.sr_normalize_geo) */
const PROVINCE_PLACE_KEYS = new Set(AGUSAN_DEL_SUR_MUNICIPALITIES.map((town) => normalizePlace(town.municipality)))

/**
 * A By municipality row that belongs to the province. An employer from outside (e.g. Makati City, hiring
 * through an LRA / SRA) still counts in the demand and gap totals, but its town is not listed. Vacancies with
 * no town set stay ("unspecified").
 */
export function isProvincePlace(placeKey: string): boolean {
  return placeKey === 'unspecified' || PROVINCE_PLACE_KEYS.has(normalizePlace(placeKey))
}

/** A training teaches 1 to this many skills (esmdd.save_skills_training) */
export const TRAINING_MAX_SKILLS = 20

/** Training agencies PESO usually coordinates with; any other name can be typed */
export const TRAINING_AGENCY_SUGGESTIONS = ['TESDA', 'DICT', 'DOLE', 'DTI', 'DA-ATI', 'DOST'] as const

export const COMPLETION_STATUSES: readonly TrainingCompletionStatus[] = ['Enrolled', 'Completed', 'Did Not Finish']
export const EMPLOYMENT_STATUSES: readonly TrainingEmploymentStatus[] = ['Not Yet Employed', 'Hired', 'Self-Employed', 'Unreachable']

export const COMPLETION_FILTER_OPTIONS = [{ value: 'ALL', label: 'All Completion' }, ...COMPLETION_STATUSES.map((s) => ({ value: s, label: s }))]
export const EMPLOYMENT_FILTER_OPTIONS = [{ value: 'ALL', label: 'All Statuses' }, ...EMPLOYMENT_STATUSES.map((s) => ({ value: s, label: s }))]

export const COMPLETION_BADGE_CLASS: Record<TrainingCompletionStatus, string> = {
  Enrolled: 'border-info/30 bg-info/10 text-info',
  Completed: 'border-success/30 bg-success/10 text-success',
  'Did Not Finish': 'border-destructive/30 bg-destructive/10 text-destructive',
}

/** A vacancy's Open / Upcoming / Closed badge on the Skills Demand page (upcoming: not posted yet, counted already) */
export const vacancyStatusLabel = (isOpen: boolean, isUpcoming = false) =>
  isUpcoming ? 'Upcoming' : isOpen ? 'Open' : 'Closed'
export const vacancyStatusBadgeClass = (isOpen: boolean, isUpcoming = false) =>
  isUpcoming
    ? 'border-info/30 bg-info/10 text-info'
    : isOpen
      ? 'border-success/30 bg-success/10 text-success'
      : 'border-border bg-muted text-muted-foreground'

export const EMPLOYMENT_BADGE_CLASS: Record<TrainingEmploymentStatus, string> = {
  'Not Yet Employed': 'border-warning/30 bg-warning/10 text-warning',
  Hired: 'border-success/30 bg-success/10 text-success',
  'Self-Employed': 'border-primary/30 bg-primary/10 text-primary',
  Unreachable: 'border-border bg-muted text-muted-foreground',
}

export const errorMessageOf = (error: unknown, fallback: string): string =>
  (error instanceof Error && error.message) || (typeof (error as { message?: unknown })?.message === 'string' && (error as { message: string }).message) || fallback

/**
 * In words, like the job fair schedule: "Oct 5, 2026", "Oct 5 – 20, 2026", "Oct 5 – Nov 20, 2026",
 * "Dec 28, 2026 – Jan 8, 2027"; "—" when the start date is missing
 */
export function formatTrainingDates(training: Pick<SkillsTraining, 'start_date' | 'end_date'>): string {
  const start = toDisplayableDate(training.start_date)
  if (!start) return '—'
  const end = toDisplayableDate(training.end_date)
  if (!end || isSameDay(start, end)) return format(start, 'MMM d, yyyy')
  if (isSameMonth(start, end)) return `${format(start, 'MMM d')} – ${format(end, 'd, yyyy')}`
  if (isSameYear(start, end)) return `${format(start, 'MMM d')} – ${format(end, 'MMM d, yyyy')}`
  return `${format(start, 'MMM d, yyyy')} – ${format(end, 'MMM d, yyyy')}`
}

/** "Prosperidad Gymnasium, Prosperidad" */
export function formatTrainingPlace(training: Pick<SkillsTraining, 'venue' | 'municipality'>): string {
  return [training.venue, training.municipality].map((part) => part?.trim()).filter(Boolean).join(', ')
}

/** "Data Entry, Email Management +2": the first skills by name, then how many more */
export function formatTrainingSkills(training: Pick<SkillsTraining, 'skill_names'>, max = 2): string {
  const names = training.skill_names
  if (names.length === 0) return 'No skills listed'
  const shown = names.slice(0, max).join(', ')
  return names.length > max ? `${shown} +${names.length - max}` : shown
}

/** Share of participants now hired or self-employed: "36%"; "—" with no participants */
export function formatPlacementRate(training: Pick<SkillsTraining, 'participant_count' | 'employed_count'>): string {
  if (!training.participant_count) return '—'
  return `${Math.round((training.employed_count / training.participant_count) * 100)}%`
}

// ─── Forms ───

export const emptyTrainingForm = (): SkillsTrainingFormValues => ({
  title: '',
  skillIds: [],
  agency: '',
  startDate: '',
  endDate: '',
  venue: '',
  municipality: '',
  remarks: '',
})

export const toTrainingForm = (training: SkillsTraining): SkillsTrainingFormValues => ({
  title: training.title,
  skillIds: [...training.skill_ids],
  agency: training.agency,
  startDate: training.start_date,
  endDate: training.end_date,
  venue: training.venue ?? '',
  municipality: training.municipality ?? '',
  remarks: training.remarks ?? '',
})

export type TrainingFormErrors = Partial<Record<keyof SkillsTrainingFormValues, string>>

/** Mirrors the table's CHECK constraints (migration 118) */
export function validateTrainingForm(values: SkillsTrainingFormValues): TrainingFormErrors {
  const errors: TrainingFormErrors = {}
  const title = values.title.trim()
  const agency = values.agency.trim()
  if (title.length < 2 || title.length > 150) errors.title = 'Enter a title of 2 to 150 characters.'
  if (values.skillIds.length === 0) errors.skillIds = 'Add at least one skill the training teaches.'
  else if (values.skillIds.length > TRAINING_MAX_SKILLS) errors.skillIds = `Keep it to ${TRAINING_MAX_SKILLS} skills.`
  if (agency.length < 2 || agency.length > 100) errors.agency = 'Enter the training agency.'
  if (!values.startDate) errors.startDate = 'Enter the start date.'
  if (!values.endDate) errors.endDate = 'Enter the end date.'
  else if (values.startDate && values.endDate < values.startDate) errors.endDate = 'The end date is before the start date.'
  if (values.venue.trim().length > 200) errors.venue = 'Keep the venue under 200 characters.'
  if (values.remarks.trim().length > 1000) errors.remarks = 'Keep the remarks under 1,000 characters.'
  return errors
}

export const toStatusForm = (participant: SkillsTrainingParticipant): ParticipantStatusFormValues => ({
  completionStatus: participant.completion_status,
  employmentStatus: participant.employment_status,
  employerName: participant.employer_name ?? '',
  dateHired: participant.date_hired ?? '',
  remarks: participant.status_remarks ?? '',
})

export type StatusFormErrors = Partial<Record<keyof ParticipantStatusFormValues, string>>

export function validateStatusForm(values: ParticipantStatusFormValues, today: string): StatusFormErrors {
  const errors: StatusFormErrors = {}
  if (values.employmentStatus === 'Hired') {
    const employer = values.employerName.trim()
    if (!employer) errors.employerName = 'Enter the company that hired them.'
    else if (employer.length > 150) errors.employerName = 'Keep the company name under 150 characters.'
    if (values.dateHired && values.dateHired > today) errors.dateHired = 'The date hired is in the future.'
  }
  if (values.remarks.trim().length > 500) errors.remarks = 'Keep the remarks under 500 characters.'
  return errors
}

const blankToNull = (value: string) => value.trim() || null

/** One participant's Update Status form: every column */
export function toParticipantStatusPatch(values: ParticipantStatusFormValues): ParticipantStatusPatch {
  const hired = values.employmentStatus === 'Hired'
  return {
    completion_status: values.completionStatus,
    employment_status: values.employmentStatus,
    employer_name: hired ? blankToNull(values.employerName) : null,
    date_hired: hired ? values.dateHired || null : null,
    status_remarks: blankToNull(values.remarks),
  }
}

// ─── Bulk Update Status (the selected participants) ───

export const NO_CHANGE = 'NO_CHANGE' as const
export const BULK_COMPLETION_OPTIONS = [{ value: NO_CHANGE, label: 'No change' }, ...COMPLETION_STATUSES.map((s) => ({ value: s, label: s }))]
export const BULK_EMPLOYMENT_OPTIONS = [{ value: NO_CHANGE, label: 'No change' }, ...EMPLOYMENT_STATUSES.map((s) => ({ value: s, label: s }))]

/** Both statuses start at No change; each one's employer and date hired start from what is saved */
export const toBulkStatusForm = (participants: SkillsTrainingParticipant[]): BulkStatusFormValues => ({
  completionStatus: NO_CHANGE,
  employmentStatus: NO_CHANGE,
  remarks: '',
  hires: participants.map((participant) => ({
    id: participant.id,
    name: participant.full_name,
    employerName: participant.employment_status === 'Hired' ? (participant.employer_name ?? '') : '',
    dateHired: participant.employment_status === 'Hired' ? (participant.date_hired ?? '') : '',
  })),
})

export interface BulkStatusFormErrors {
  general?: string
  remarks?: string
  /** By participant id */
  hires?: Record<string, { employerName?: string; dateHired?: string }>
}

export function validateBulkStatusForm(values: BulkStatusFormValues, today: string): BulkStatusFormErrors {
  const errors: BulkStatusFormErrors = {}
  if (values.completionStatus === NO_CHANGE && values.employmentStatus === NO_CHANGE && !values.remarks.trim()) {
    errors.general = 'Pick a status to change, or type remarks.'
  }
  if (values.remarks.trim().length > 500) errors.remarks = 'Keep the remarks under 500 characters.'
  if (values.employmentStatus === 'Hired') {
    const hires: NonNullable<BulkStatusFormErrors['hires']> = {}
    for (const row of values.hires) {
      const employer = row.employerName.trim()
      const rowErrors: { employerName?: string; dateHired?: string } = {}
      if (!employer) rowErrors.employerName = 'Enter the company.'
      else if (employer.length > 150) rowErrors.employerName = 'Keep it under 150 characters.'
      if (row.dateHired && row.dateHired > today) rowErrors.dateHired = 'In the future.'
      if (rowErrors.employerName || rowErrors.dateHired) hires[row.id] = rowErrors
    }
    if (Object.keys(hires).length > 0) errors.hires = hires
  }
  return errors
}

export const hasBulkStatusErrors = (errors: BulkStatusFormErrors) => !!(errors.general || errors.remarks || errors.hires)

/**
 * Only the fields changed. Hired: one request per distinct employer and date hired, so each participant
 * keeps their own; another status clears the employer and date hired.
 */
export function toBulkStatusUpdates(values: BulkStatusFormValues): ParticipantStatusUpdate[] {
  const base: ParticipantStatusPatch = {}
  if (values.completionStatus !== NO_CHANGE) base.completion_status = values.completionStatus
  if (values.employmentStatus !== NO_CHANGE) base.employment_status = values.employmentStatus
  if (values.remarks.trim()) base.status_remarks = values.remarks.trim()
  const ids = values.hires.map((row) => row.id)

  if (values.employmentStatus === NO_CHANGE) return [{ ids, patch: base }]
  if (values.employmentStatus !== 'Hired') return [{ ids, patch: { ...base, employer_name: null, date_hired: null } }]

  const groups = new Map<string, ParticipantStatusUpdate>()
  for (const row of values.hires) {
    const employer = row.employerName.trim()
    const key = JSON.stringify([employer, row.dateHired])
    const group = groups.get(key)
    if (group) group.ids.push(row.id)
    else groups.set(key, { ids: [row.id], patch: { ...base, employer_name: employer, date_hired: row.dateHired || null } })
  }
  return [...groups.values()]
}

// ─── Skills Demand ───

/**
 * What to do about a skill, from the province's supply against the municipalities' own gaps:
 * every municipality covered, or refer people from municipalities with a surplus, or train the rest.
 */
export function trainingRecommendation(row: SkillsDemandRow): string {
  if (row.gap <= 0) return 'Each municipality that needs it has enough jobseekers.'
  const shortfall = Math.max(row.demand_slots - demandSupplyTotal(row), 0)
  const people = (count: number) => `${count.toLocaleString()} ${count === 1 ? 'person' : 'people'}`
  if (shortfall === 0) return `Short of ${people(row.gap)} where needed; refer jobseekers from other municipalities.`
  if (shortfall < row.gap) {
    return `Train about ${people(shortfall)}; refer the other ${row.gap - shortfall} from other municipalities.`
  }
  const places = row.places.filter((place) => place !== 'Unspecified').slice(0, 3)
  return `Train about ${people(row.gap)}${places.length ? ` in ${places.join(', ')}` : ''}.`
}

/** "Bayugan, San Francisco +2" */
export function formatPlaces(places: string[], max = 2): string {
  if (places.length === 0) return '—'
  const shown = places.slice(0, max).join(', ')
  return places.length > max ? `${shown} +${places.length - max}` : shown
}

/** Supply as shown: record holders plus training completers */
export const demandSupplyTotal = (row: Pick<SkillsDemandRow, 'supply' | 'trained'>): number => row.supply + row.trained

/** Course levels as shown on Skills Demand → By Course */
export const COURSE_LEVEL_LABEL: Record<SkillsDemandCourseLevel, string> = {
  shs_strand: 'SHS strand',
  techvoc: 'TESDA',
  tertiary: 'College',
  graduate: 'Graduate',
}

/** A course's level; "Other" for a course only vacancies name */
export const courseLevelLabel = (row: Pick<SkillsDemandCourseRow, 'level'>): string => (row.level ? COURSE_LEVEL_LABEL[row.level] : 'Other')
