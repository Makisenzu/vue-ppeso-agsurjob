import { format, isSameDay, isSameYear, isValid, parseISO } from 'date-fns'
import { calculateAge } from '@/helpers/common/signupHelper'
import { WELLNESS_CATEGORIES } from '@/types/peso/provincialPeso/wellness'
import type {
  WellnessBeneficiary,
  WellnessBeneficiaryFormValues,
  WellnessCategory,
  WellnessDemonstrator,
  WellnessDemonstratorFormValues,
  WellnessService,
  WellnessServiceFormValues,
  WellnessSex,
} from '@/types/peso/provincialPeso/wellness'

export type WellnessServiceFormErrors = Partial<Record<keyof WellnessServiceFormValues, string>>
export type WellnessDemonstratorFormErrors = Partial<Record<keyof WellnessDemonstratorFormValues, string>>

/** Badge colors per category */
export const WELLNESS_CATEGORY_BADGE: Record<WellnessCategory, string> = {
  Massage: 'border-info/30 bg-info/10 text-info',
  'Manicure / Pedicure': 'border-warning/30 bg-warning/10 text-warning',
  Haircut: 'border-success/30 bg-success/10 text-success',
  Rebond: 'border-primary/30 bg-primary/10 text-primary',
}

/** Bar segment colors (validated categorical palette, light / dark): a color follows its category or sex, never its rank */
export const WELLNESS_CATEGORY_CHART_COLOR: Record<WellnessCategory, string> = {
  Massage: 'bg-[#257de0] dark:bg-[#338ced]',
  'Manicure / Pedicure': 'bg-[#f47230] dark:bg-[#e76624]',
  Haircut: 'bg-[#00b894] dark:bg-[#00a888]',
  Rebond: 'bg-[#f2a600] dark:bg-[#d28e05]',
}
export const WELLNESS_SEX_CHART_COLOR: Record<WellnessSex, string> = {
  Male: 'bg-[#6a4ce2] dark:bg-[#9887ef]',
  Female: 'bg-[#ee7fac] dark:bg-[#e24d8b]',
}

/** The categories once each, in WELLNESS_CATEGORIES order */
export const sortWellnessCategories = (categories: readonly WellnessCategory[]): WellnessCategory[] =>
  WELLNESS_CATEGORIES.filter((category) => categories.includes(category))

// ─── Dates: the inputs hold local yyyy-MM-ddTHH:mm, the database timestamptz ───

const LOCAL_INPUT_FORMAT = "yyyy-MM-dd'T'HH:mm"

/** ISO timestamp → datetime-local input value */
export function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return ''
  const date = parseISO(iso)
  return isValid(date) ? format(date, LOCAL_INPUT_FORMAT) : ''
}

/** datetime-local input value → ISO timestamp (with the browser's offset) */
export function fromLocalInput(value: string): string | null {
  if (!value) return null
  const date = new Date(value)
  return isValid(date) ? date.toISOString() : null
}

/**
 * The schedule in words, like the Job Fair schedule (an exception to the MM/DD/YYYY rule the user asked for):
 * "Dec 8, 2026, 8:00 AM – 3:30 PM", "Dec 8, 8:00 AM – Dec 10, 2026, 3:30 PM",
 * "Dec 31, 2026, 8:00 AM – Jan 2, 2027, 3:30 PM"
 */
export function formatWellnessSchedule(startsAt: string, endsAt: string): string {
  const start = parseISO(startsAt)
  const end = parseISO(endsAt)
  if (!isValid(start)) return '—'
  if (!isValid(end)) return format(start, 'MMM d, yyyy, h:mm a')
  if (isSameDay(start, end)) return `${format(start, 'MMM d, yyyy, h:mm a')} – ${format(end, 'h:mm a')}`
  if (isSameYear(start, end)) return `${format(start, 'MMM d, h:mm a')} – ${format(end, 'MMM d, yyyy, h:mm a')}`
  return `${format(start, 'MMM d, yyyy, h:mm a')} – ${format(end, 'MMM d, yyyy, h:mm a')}`
}

export type WellnessServiceStatus = 'Upcoming' | 'Ongoing' | 'Done'

export function wellnessServiceStatus(service: Pick<WellnessService, 'starts_at' | 'ends_at'>, now = new Date()): WellnessServiceStatus {
  if (parseISO(service.ends_at) < now) return 'Done'
  if (parseISO(service.starts_at) <= now) return 'Ongoing'
  return 'Upcoming'
}

export const WELLNESS_STATUS_BADGE: Record<WellnessServiceStatus, string> = {
  Upcoming: 'border-info/30 bg-info/10 text-info',
  Ongoing: 'border-success/30 bg-success/10 text-success',
  Done: 'border-border bg-muted text-muted-foreground',
}

/** "Purok 3, Poblacion, Bayugan": purok, barangay, town */
export const wellnessPlace = (service: Pick<WellnessService, 'purok' | 'barangay' | 'municipality'>) =>
  [service.purok, service.barangay, service.municipality].filter(Boolean).join(', ')

// ─── Service form ───

export const emptyWellnessServiceForm = (): WellnessServiceFormValues => ({
  categories: [],
  title: '',
  municipality: '',
  barangay: '',
  barangayCode: '',
  purok: '',
  latitude: null,
  longitude: null,
  startsAt: '',
  endsAt: '',
  remarks: '',
  demonstratorIds: [],
})

export const toWellnessServiceForm = (service: WellnessService): WellnessServiceFormValues => ({
  categories: sortWellnessCategories(service.categories ?? []),
  title: service.title,
  municipality: service.municipality ?? '',
  barangay: service.barangay ?? '',
  barangayCode: service.barangay_code ?? '',
  purok: service.purok ?? '',
  latitude: service.latitude,
  longitude: service.longitude,
  startsAt: toLocalInput(service.starts_at),
  endsAt: toLocalInput(service.ends_at),
  remarks: service.remarks ?? '',
  demonstratorIds: service.demonstrators.map((demonstrator) => demonstrator.id),
})

export function validateWellnessServiceForm(values: WellnessServiceFormValues): WellnessServiceFormErrors {
  const errors: WellnessServiceFormErrors = {}
  if (values.categories.length === 0) errors.categories = 'Pick at least one category.'
  const title = values.title.trim()
  if (title.length < 2) errors.title = 'Enter the title.'
  else if (title.length > 150) errors.title = 'Keep the title under 150 characters.'
  if (!values.municipality) errors.municipality = 'Pick the municipality.'
  if (!values.barangay) errors.barangay = 'Pick the barangay.'
  const purok = values.purok.trim()
  if (!purok) errors.purok = 'Enter the purok.'
  else if (purok.length > 120) errors.purok = 'Keep the purok under 120 characters.'
  const start = fromLocalInput(values.startsAt)
  const end = fromLocalInput(values.endsAt)
  if (!start) errors.startsAt = 'Pick when it starts.'
  if (!end) errors.endsAt = 'Pick when it ends.'
  else if (start && end <= start) errors.endsAt = 'It must end after it starts.'
  if (values.remarks.trim().length > 1000) errors.remarks = 'Keep the remarks under 1,000 characters.'
  if (values.demonstratorIds.length === 0) errors.demonstratorIds = 'Pick at least one demonstrator.'
  return errors
}

/** The row save_wellness_service takes */
export const toWellnessServiceRow = (values: WellnessServiceFormValues) => ({
  categories: sortWellnessCategories(values.categories),
  title: values.title.trim(),
  municipality: values.municipality.trim(),
  barangay: values.barangay.trim(),
  barangay_code: values.barangayCode,
  purok: values.purok.trim(),
  latitude: values.latitude,
  longitude: values.longitude,
  starts_at: fromLocalInput(values.startsAt),
  ends_at: fromLocalInput(values.endsAt),
  remarks: values.remarks.trim(),
})

// ─── Demonstrator form ───

export const emptyWellnessDemonstratorForm = (): WellnessDemonstratorFormValues => ({
  applicantId: '',
  applicantName: '',
  category: '',
  remarks: '',
  isActive: true,
})

export const toWellnessDemonstratorForm = (demonstrator: WellnessDemonstrator): WellnessDemonstratorFormValues => ({
  applicantId: demonstrator.applicant_id ?? '',
  applicantName: demonstrator.full_name,
  category: demonstrator.category,
  remarks: demonstrator.remarks ?? '',
  isActive: demonstrator.is_active,
})

export function validateWellnessDemonstratorForm(values: WellnessDemonstratorFormValues): WellnessDemonstratorFormErrors {
  const errors: WellnessDemonstratorFormErrors = {}
  if (!values.applicantId) errors.applicantId = 'Pick the demonstrator from the Entry of Applicants.'
  if (!values.category) errors.category = 'Pick a category.'
  if (values.remarks.trim().length > 500) errors.remarks = 'Keep the remarks under 500 characters.'
  return errors
}

/** full_name / contact_number are copied from the applicant by the database (trg_wellness_demonstrator_applicant) */
export const toWellnessDemonstratorRow = (values: WellnessDemonstratorFormValues) => ({
  applicant_id: values.applicantId,
  full_name: values.applicantName.trim().slice(0, 120),
  category: values.category,
  remarks: values.remarks.trim() || null,
  is_active: values.isActive,
})

// ─── Who availed a service ───

export type WellnessBeneficiaryFormErrors = Partial<Record<keyof WellnessBeneficiaryFormValues, string>>

export const emptyWellnessBeneficiaryForm = (): WellnessBeneficiaryFormValues => ({
  firstName: '',
  middleName: '',
  lastName: '',
  region: '',
  province: '',
  cityMunicipality: '',
  barangay: '',
  barangayCode: '',
  birthDate: '',
  sex: '',
  civilStatus: '',
  religion: '',
  contactNumber: '',
  position: '',
  disability: '',
  ethnicity: '',
  categories: [],
})

export const toWellnessBeneficiaryForm = (person: WellnessBeneficiary): WellnessBeneficiaryFormValues => ({
  firstName: person.first_name,
  middleName: person.middle_name ?? '',
  lastName: person.last_name,
  region: person.region,
  province: person.province ?? '',
  cityMunicipality: person.city_municipality,
  barangay: person.barangay,
  barangayCode: person.barangay_code ?? '',
  birthDate: person.birth_date,
  sex: person.sex,
  civilStatus: person.civil_status,
  religion: person.religion ?? '',
  contactNumber: person.contact_number ?? '',
  position: person.position ?? '',
  disability: person.disability ?? '',
  ethnicity: person.ethnicity ?? '',
  categories: sortWellnessCategories(person.categories ?? []),
})

export function validateWellnessBeneficiaryForm(values: WellnessBeneficiaryFormValues): WellnessBeneficiaryFormErrors {
  const errors: WellnessBeneficiaryFormErrors = {}
  if (values.categories.length === 0) errors.categories = 'Pick what they availed.'
  if (!values.firstName.trim()) errors.firstName = 'Enter the first name.'
  else if (values.firstName.trim().length > 80) errors.firstName = 'Keep it under 80 characters.'
  if (values.middleName.trim().length > 80) errors.middleName = 'Keep it under 80 characters.'
  if (!values.lastName.trim()) errors.lastName = 'Enter the last name.'
  else if (values.lastName.trim().length > 80) errors.lastName = 'Keep it under 80 characters.'
  if (!values.region) errors.region = 'Pick the region.'
  if (!values.cityMunicipality) errors.cityMunicipality = 'Pick the city / municipality.'
  if (!values.barangay) errors.barangay = 'Pick the barangay.'
  const age = calculateAge(values.birthDate)
  if (!values.birthDate || age === null) errors.birthDate = 'Enter the birth date.'
  else if (age < 0 || values.birthDate < '1900-01-02') errors.birthDate = 'Enter a valid birth date.'
  if (!values.sex) errors.sex = 'Pick the sex.'
  if (!values.civilStatus) errors.civilStatus = 'Pick the civil status.'
  if (values.religion.trim().length > 100) errors.religion = 'Keep it under 100 characters.'
  if (values.contactNumber.trim().length > 30) errors.contactNumber = 'Keep it under 30 characters.'
  if (values.position.trim().length > 120) errors.position = 'Keep it under 120 characters.'
  if (values.ethnicity.trim().length > 100) errors.ethnicity = 'Keep it under 100 characters.'
  return errors
}

export const toWellnessBeneficiaryRow = (values: WellnessBeneficiaryFormValues) => ({
  first_name: values.firstName.trim(),
  middle_name: values.middleName.trim() || null,
  last_name: values.lastName.trim(),
  region: values.region,
  province: values.province || null,
  city_municipality: values.cityMunicipality,
  barangay: values.barangay,
  barangay_code: values.barangayCode || null,
  birth_date: values.birthDate,
  sex: values.sex,
  civil_status: values.civilStatus,
  religion: values.religion.trim() || null,
  contact_number: values.contactNumber.trim() || null,
  position: values.position.trim() || null,
  disability: values.disability || null,
  ethnicity: values.ethnicity.trim() || null,
  categories: sortWellnessCategories(values.categories),
})

/** "DELA CRUZ, Juan S.": the middle name shown as its initial */
export const wellnessBeneficiaryName = (person: Pick<WellnessBeneficiary, 'first_name' | 'middle_name' | 'last_name'>) => {
  const middleInitial = person.middle_name?.trim().charAt(0).toUpperCase()
  return `${person.last_name.toUpperCase()}, ${[person.first_name, middleInitial && `${middleInitial}.`].filter(Boolean).join(' ')}`
}

/** "Poblacion, Bayugan, Agusan del Sur" */
export const wellnessBeneficiaryAddress = (person: Pick<WellnessBeneficiary, 'barangay' | 'city_municipality' | 'province'>) =>
  [person.barangay, person.city_municipality, person.province].filter(Boolean).join(', ')

/** Whole years today */
export const wellnessBeneficiaryAge = (person: Pick<WellnessBeneficiary, 'birth_date'>) => calculateAge(person.birth_date)

/** A readable message from a thrown error */
export const wellnessErrorMessage = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback
