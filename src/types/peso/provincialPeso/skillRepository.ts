import type { Database } from '@/types/database.types'

export type LpiiCategory = Database['public']['Enums']['lpii_type']

export interface ExtractedSkill {
  name: string
  category: string
  source: 'applicant_skills' | 'other_skills' | 'vocational'
}

export interface ApplicantSkillProfile {
  id: string
  profileId: string | null
  fullName: string
  firstName: string
  surname: string
  middleName?: string | null
  municipality: string
  barangay: string
  province: string
  lpiiTag: LpiiCategory | null
  skills: ExtractedSkill[]
  skillNames: string[]
  contactNumber?: string | null
  email?: string | null
  employmentStatus?: string | null
  highestEducation?: string | null
}

/** Where a skill came from (migration 131): self-declared, a vocational training, or an eligibility / license */
export type SkillSource = 'acquired' | 'training' | 'eligibility'

export interface SkillCountEntry {
  name: string
  count: number
  category: string
  /** Set on municipality skill counts since migration 131 */
  source?: SkillSource
}

/** One row of the Skills Inventory bar chart */
export interface SkillBarRow {
  name: string
  count: number
  source: SkillSource
  sourceLabel: string
  /** Bar length, 0–100 (share of the most common skill) */
  barPercent: number
}

export interface MunicipalitySkillSummaryRow {
  name: string
  province: string
  isAgusanDelSur: boolean
  barangays: number
  totalApplicants: number
  lowlandApplicants: number
  uplandApplicants: number
  wetlandApplicants: number
  topSkills: SkillCountEntry[]
  allSkills: SkillCountEntry[]
  uniqueSkillsCount: number
}

export interface BarangaySkillRow {
  name: string
  lpiiTag: LpiiCategory | null
  applicantsCount: number
  topSkills: SkillCountEntry[]
  allSkills: string[]
}

export interface MunicipalitySkillDetail {
  municipality: string
  province: string
  isAgusanDelSur: boolean
  totalApplicants: number
  lowlandApplicants: number
  uplandApplicants: number
  wetlandApplicants: number
  uniqueSkillsCount: number
  skillsBreakdown: SkillCountEntry[]
  categories: string[]
  barangayRows: BarangaySkillRow[]
}

export interface SkillRepositoryStats {
  totalApplicants: number
  totalUniqueSkills: number
  lowlandApplicants: number
  uplandApplicants: number
  wetlandApplicants: number
  municipalitiesCovered: number
  agusanApplicants: number
  outsideApplicants: number
  outsideMunicipalitiesCount: number
}

/** skill_repository_summary (migration 110) with the counts the dashboard derives */
export interface SkillRepositorySummary {
  stats: SkillRepositoryStats
  municipalities: MunicipalitySkillSummaryRow[]
  /** Every skill with its applicant count, most common first (skill filter) */
  skills: SkillCountEntry[]
}

/** Filters of a municipality's applicant list; paged on the server */
export interface SkillRepositoryApplicantFilters {
  municipality: string
  search: string
  skill: string
  lpii: LpiiCategory | 'ALL'
  page: number
  pageSize: number
}
