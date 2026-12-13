import type {
  MunicipalVacancyCoverage,
  MunicipalVacancySkillPoint,
  MunicipalVacancySkillSupply,
  MunicipalVacancyRow,
  MunicipalVacancySource,
} from '@/types/peso/municipalPeso/vacancy'

export const VACANCY_SOURCE_LABELS: Record<MunicipalVacancySource, string> = {
  company: 'Company Opening',
  job_fair: 'Job Fair',
  recruitment_activity: 'Recruitment Activity',
}

export const VACANCY_SOURCE_OPTIONS = [
  { value: 'ALL', label: 'All Sources' },
  { value: 'company', label: 'Company Openings' },
  { value: 'job_fair', label: 'Job Fair Vacancies' },
  { value: 'recruitment_activity', label: 'Recruitment Activity Job Orders' },
]

export const VACANCY_STATUS_OPTIONS = [
  { value: 'ALL', label: 'Open & Closed' },
  { value: 'OPEN', label: 'Open' },
  { value: 'CLOSED', label: 'Closed' },
]

export const VACANCY_SUPPLY_OPTIONS = [
  { value: 'UNEMPLOYED', label: 'Unemployed Jobseekers' },
  { value: 'ALL', label: 'All Jobseekers' },
]

/** Covered: enough jobseekers with every required skill for the slots; short: some, not enough; none: no one */
export function vacancyCoverage(row: MunicipalVacancyRow): MunicipalVacancyCoverage {
  if (row.ready === null) return 'unknown'
  if (row.ready >= row.slots) return 'covered'
  if (row.ready > 0) return 'short'
  return 'none'
}

export const COVERAGE_LABELS: Record<MunicipalVacancyCoverage, string> = {
  covered: 'Can supply',
  short: 'Short',
  none: 'No match',
  unknown: 'No skills listed',
}

export const COVERAGE_BADGE_CLASSES: Record<MunicipalVacancyCoverage, string> = {
  covered: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  short: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400',
  none: 'border-destructive/30 bg-destructive/10 text-destructive',
  unknown: 'text-muted-foreground',
}

/** One bar per required skill on the skill list, best supplied first: jobseekers who have it (green) and the
 *  slots they leave unfilled (red) */
export function toSkillSupplyPoints(skills: MunicipalVacancySkillSupply[], slots: number): MunicipalVacancySkillPoint[] {
  return skills
    .filter((skill) => skill.holders !== null)
    .map((skill) => {
      const supply = skill.holders ?? 0
      return {
        skill: skill.skill_name,
        supply,
        gap: Math.max(slots - supply, 0),
        supplyPercent: slots > 0 ? Math.min(supply / slots, 1) * 100 : 0,
      }
    })
    .sort((a, b) => b.supplyPercent - a.supplyPercent || a.skill.localeCompare(b.skill))
}
