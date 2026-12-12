import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabaseClient'
import type {
  MunicipalVacancyCandidate,
  MunicipalVacancyRow,
  MunicipalVacancySkillSupply,
  MunicipalVacancySupplyFilter,
} from '@/types/peso/municipalPeso/vacancy'
import type { JobVacancyDetailSource } from '@/helpers/common/jobVacancyHelper'

export const municipalVacancyService = {
  /** Company openings and job fair vacancies across the province; the database works out the town (migration 153) */
  async fetchVacancies(supply: MunicipalVacancySupplyFilter): Promise<MunicipalVacancyRow[]> {
    const { data, error } = await (supabase as unknown as SupabaseClient)
      .schema('esmdd')
      .rpc('municipal_vacancy_supply', { p_supply: supply })
    if (error) throw new Error(error.message || 'Failed to load the vacancies.')
    return (data ?? []) as MunicipalVacancyRow[]
  },

  /** Each required skill of one vacancy and how many of the town's jobseekers have it (migration 153) */
  async fetchSkillSupply(vacancyId: string, supply: MunicipalVacancySupplyFilter): Promise<MunicipalVacancySkillSupply[]> {
    const { data, error } = await (supabase as unknown as SupabaseClient)
      .schema('esmdd')
      .rpc('municipal_vacancy_skill_supply', { p_vacancy_id: vacancyId, p_supply: supply })
    if (error) throw new Error(error.message || "Failed to load the town's supply.")
    return (data ?? []) as MunicipalVacancySkillSupply[]
  },

  /** The town's jobseekers who fit one vacancy, best first (migration 154) */
  async fetchCandidates(vacancyId: string, supply: MunicipalVacancySupplyFilter): Promise<MunicipalVacancyCandidate[]> {
    const { data, error } = await (supabase as unknown as SupabaseClient)
      .schema('esmdd')
      .rpc('municipal_vacancy_candidates', { p_vacancy_id: vacancyId, p_supply: supply })
    if (error) throw new Error(error.message || 'Failed to load the matching jobseekers.')
    return (data ?? []) as MunicipalVacancyCandidate[]
  },

  /** Every field of one vacancy, for its details page (every signed-in account reads job_vacancies, 034) */
  async fetchVacancy(vacancyId: string): Promise<JobVacancyDetailSource | null> {
    const { data, error } = await supabase.schema('esmdd').from('job_vacancies').select('*').eq('id', vacancyId).maybeSingle()
    if (error) throw new Error(error.message || 'Failed to load the vacancy.')
    return data as JobVacancyDetailSource | null
  },
}
