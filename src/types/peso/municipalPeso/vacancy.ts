import type { FitBand, JobVacancyFit } from '@/types/common/jobVacancyFit'

/** Where a Municipal PESO vacancy row comes from (esmdd.municipal_vacancy_supply, migrations 153, 156) */
export type MunicipalVacancySource = 'company' | 'job_fair' | 'recruitment_activity'

export type MunicipalVacancySupplyFilter = 'UNEMPLOYED' | 'ALL'

/** One opening anywhere in the province, with how many of the town's jobseekers have its required skills */
export interface MunicipalVacancyRow {
  row_id: string
  source: MunicipalVacancySource
  vacancy_id: string
  job_fair_id: string | null
  job_fair_title: string | null
  job_fair_date: string | null
  /** The job fair's town; null for a company opening or a Provincial PESO job fair */
  job_fair_town: string | null
  /** Recruitment activity job order: the activity, LRA / SRA, its first day and the town running it (null: PPESO) */
  activity_id: string | null
  activity_type: string | null
  activity_date: string | null
  activity_town: string | null
  position_title: string
  employer_name: string
  place: string
  slots: number
  /** Company opening: valid until; job fair vacancy / job order: the event's last day */
  valid_until: string | null
  is_open: boolean
  /** In the signed-in Municipal PESO's town (company: the employer's town; job fair / activity: the town running it) */
  is_my_town: boolean
  /** Every required skill by name */
  required_skills: string[]
  /** Required skills linked to the skill list: the ones supply is matched on */
  linked_skills: number
  /** Jobseekers with every linked required skill; null when there is none to match */
  ready: number | null
  /** Jobseekers with some of them; null when there is none to match */
  partial: number | null
}

export interface MunicipalVacancyFilters {
  search: string
  source: 'ALL' | MunicipalVacancySource
  status: 'ALL' | 'OPEN' | 'CLOSED'
  /** 'ALL', 'MINE' (the town's own) or one employer town */
  town: string
  supply: MunicipalVacancySupplyFilter
}

/** One required skill of a vacancy and how many of the town's jobseekers have it (null: not on the skill list) */
export interface MunicipalVacancySkillSupply {
  skill_name: string
  holders: number | null
}

/** One bar of the vacancy's supply chart: a required skill */
export interface MunicipalVacancySkillPoint {
  skill: string
  supply: number
  gap: number
  /** 0–100: the share of the slots the supply fills (green); the rest is the gap (red) */
  supplyPercent: number
}

/** One of the town's jobseekers scored against a vacancy (esmdd.municipal_vacancy_candidates, migration 154) */
export interface MunicipalVacancyCandidate {
  applicant_id: string
  /** "RIVERA, Denmark B." */
  full_name: string
  sex: string | null
  date_of_birth: string | null
  contact_number: string | null
  barangay: string | null
  employment_status: string | null
  /** 0–100 */
  score: number
  band: FitBand | null
  met_count: number
  required_count: number
  unknown_count: number
  fit: JobVacancyFit
}

/** How the town's supply compares with the slots */
export type MunicipalVacancyCoverage = 'covered' | 'short' | 'none' | 'unknown'
