import { LANDING_MUNICIPALITIES, type AgsurMunicipality } from '@/types/common/siteContent'

/**
 * Town matching for Municipal PESO, the same rule as core.normalize_place (migration 125):
 * "City of Bayugan" / "Bayugan City" / " bayugan " → "bayugan".
 */
export function normalizePlace(value: string | null | undefined): string {
  return (value ?? '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/^city of\s+/, '')
    .replace(/^municipality of\s+/, '')
    .replace(/^municipality\s+/, '')
    .replace(/^city\s+/, '')
    .replace(/\s+city$/, '')
    .trim()
}

/**
 * The LGU key (system.agsur_municipality, migration 050) of a town name as typed on an account:
 * "City of Bayugan" → 'bayugan', "Sta. Josefa" → 'santa_josefa'. Null for a place outside the province.
 */
export function municipalityKeyFor(place: string | null | undefined): AgsurMunicipality | null {
  const target = normalizePlace(place).replace(/^sta\.?\s+/, 'santa ')
  if (!target) return null
  return LANDING_MUNICIPALITIES.find((town) => normalizePlace(town.name) === target)?.key ?? null
}

/** Same town? Blank never matches. */
export function isSamePlace(a: string | null | undefined, b: string | null | undefined): boolean {
  const left = normalizePlace(a)
  return left !== '' && left === normalizePlace(b)
}

/**
 * Shown when a record with this name exists outside the office's jobseekers but can't be taken on: more than one
 * person with the same name and birthdate (applicants.serve_registered_applicant)
 */
export function registeredElsewhereMessage(towns: string[]): string {
  return `A jobseeker with this name${towns.length ? ` is already registered (${towns.join(', ')})` : ' is already registered'}, and it could not be matched to one record. Ask Provincial PESO which record is theirs instead of encoding a new one.`
}
