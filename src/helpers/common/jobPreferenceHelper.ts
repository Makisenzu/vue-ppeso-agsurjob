import { findReferenceOption } from '@/helpers/common/referenceListHelper'
import type { NamedListRow, PlaceRow, ReferenceOption } from '@/types/common/referenceList'
import type { SkillListRow } from '@/types/common/skillCatalog'

/** The only two job types NSRP Form 1 has */
export const JOB_TYPE_OPTIONS = ['Full-Time', 'Part-Time'] as const

/** Answers saved when the form offered more types: only the ones still on it */
export const keepListedJobTypes = (types: readonly string[] | null | undefined): string[] =>
  JOB_TYPE_OPTIONS.filter((type) => types?.includes(type))

/** Languages every NSRP form starts with (names as in core.languages) */
export const DEFAULT_LANGUAGES = ['English', 'Tagalog / Filipino', 'Cebuano / Bisaya'] as const

const OTHERS: ReferenceOption = { name: 'Others', abbreviation: null, group: null, requiresSpecify: true }

/** core.occupations / languages / countries rows as options, "Others" last (also when a list failed to load) */
export function toNamedOptions(rows: readonly NamedListRow[]): ReferenceOption[] {
  const listed = rows
    .filter((row) => !row.requires_specify)
    .map((row) => ({
      name: row.name,
      abbreviation: row.aliases?.replace(/;/g, ',') ?? null,
      group: row.field ?? row.kind ?? null,
      requiresSpecify: false,
    }))
  return [...listed, OTHERS]
}

/** The skill list (core.skills, migration 099) with its other wordings, "Others" last */
export function toSkillOptions(rows: readonly SkillListRow[]): ReferenceOption[] {
  const listed = rows.map((row) => ({
    name: row.name,
    abbreviation: null,
    group: row.category,
    requiresSpecify: false,
    aliases: row.skill_aliases.map((item) => item.alias),
  }))
  return [...listed, OTHERS]
}

/**
 * Cities and municipalities as "San Francisco, Agusan del Sur", since many towns share a name; this province's first. No "Others": every
 * town is on the PSGC list; typing is allowed only when the list couldn't be loaded.
 */
export function toPlaceOptions(places: readonly PlaceRow[]): ReferenceOption[] {
  if (places.length === 0) return [OTHERS]
  const isLocal = (place: PlaceRow) => place.province === 'Agusan del Sur'
  return [...places.filter(isLocal), ...places.filter((place) => !isLocal(place))].map((place) => ({
    name: `${place.name}, ${place.province}`,
    abbreviation: null,
    group: null,
    requiresSpecify: false,
  }))
}

const keyOf = (value: string) => value.trim().replace(/\s+/g, ' ').toLowerCase()
const namesOf = (option: ReferenceOption) =>
  [...option.name.split(' / '), ...(option.abbreviation?.split(',') ?? []), ...(option.aliases ?? [])].map(keyOf)

/** What was typed, or the listed name it is another name of ("nihongo" → "Nihongo / Japanese") */
export function resolveOptionName(options: ReferenceOption[], typed: string): string {
  const key = keyOf(typed)
  const listed =
    findReferenceOption(options, typed) ?? options.find((option) => !option.requiresSpecify && namesOf(option).includes(key))
  return listed?.name ?? typed.trim().replace(/\s+/g, ' ')
}

/**
 * Options holding every word typed ("bayugan city" finds "City of Bayugan"), closest names first; the ones already
 * added are left out.
 */
export function searchOptions(options: ReferenceOption[], term: string, taken: readonly string[]): ReferenceOption[] {
  const takenKeys = new Set(taken.map(keyOf))
  const free = options.filter((option) => !option.requiresSpecify && !takenKeys.has(keyOf(option.name)))
  const key = keyOf(term)
  if (!key) return free
  const words = key.split(' ')
  const rank = (option: ReferenceOption) => {
    const names = namesOf(option)
    if (names.some((name) => name === key)) return 0
    if (names.some((name) => name.startsWith(key))) return 1
    // Of a town, the part before the province: "manila" is the City of Manila before the rest of Metro Manila
    const main = option.name.split(',')[0]!.toLowerCase()
    return words.every((word) => main.includes(word)) ? 2 : 3
  }
  return free
    .filter((option) => {
      const text = `${option.name} ${option.abbreviation ?? ''} ${option.group ?? ''} ${option.aliases?.join(' ; ') ?? ''}`.toLowerCase()
      return words.every((word) => text.includes(word))
    })
    .map((option) => ({ option, rank: rank(option) }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ option }) => option)
}
