import { supabase } from '@/lib/supabaseClient'
import { todayIso } from '@/helpers/common/dateRuleHelper'
import { fetchAllPages } from '@/helpers/common/supabasePaging'
import { establishmentService } from '@/services/common/establishmentService'
import type {
  NsrpForm2EmployerPage,
  NsrpForm2EmployerQuery,
  NsrpForm2Entry,
  NsrpForm2Vacancy,
} from '@/types/peso/nsrpForm2'

const EMPLOYER_COLUMNS =
  'id, business_name, trade_name, tin, industry_line, city_municipality, province, contact_person_name'

// One literal, so the client types the rows from it
const VACANCY_COLUMNS =
  'id, establishment_id, position_title, job_description, nature_of_work, place_of_work, salary, vacancy_count, work_experience_months, other_qualifications, accepts_pwd, pwd_disabilities, pwd_other_disability, educational_level, course_shs_strand, license, eligibility, certification, language_dialect_spoken, posting_date, valid_until'

/** Employers and vacancies for NSRP Form 2. Both PESOs read every employer in the province (migration 037). */
export const nsrpForm2Service = {
  /** One page of employers by name; every search word must match the name, trade name, acronym or TIN */
  async fetchEmployers(query: NsrpForm2EmployerQuery): Promise<NsrpForm2EmployerPage> {
    let request = supabase.schema('employers').from('establishments').select(EMPLOYER_COLUMNS, { count: 'exact' })

    // Characters with meaning in PostgREST filters are dropped from the search words
    for (const word of query.search.replace(/[,()*%_"\\]/g, ' ').split(/\s+/).filter(Boolean)) {
      request = request.or(
        `business_name.ilike.%${word}%,trade_name.ilike.%${word}%,acronym.ilike.%${word}%,tin.ilike.%${word}%`,
      )
    }
    // "Bayugan City" is also typed "City of Bayugan"
    if (query.municipality !== 'ALL') {
      request = request.ilike('city_municipality', `%${query.municipality.replace(/ City$/, '')}%`)
    }

    const from = (query.page - 1) * query.pageSize
    const { data, error, count } = await request
      .order('business_name', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + query.pageSize - 1)
    if (error) throw new Error(error.message || 'Failed to load the employers.')
    return { rows: data ?? [], total: count ?? 0 }
  },

  /**
   * The chosen employers, in the order given, each with its open vacancies (newest first). Complete rather than
   * paged: it is bounded by the number of employers one PDF may hold.
   */
  async fetchEntries(establishmentIds: string[]): Promise<NsrpForm2Entry[]> {
    const [establishments, vacancies] = await Promise.all([
      establishmentService.fetchEstablishmentsByIds(establishmentIds),
      fetchAllPages<NsrpForm2Vacancy>(() =>
        supabase
          .schema('esmdd')
          .from('job_vacancies')
          .select(VACANCY_COLUMNS)
          .in('establishment_id', establishmentIds)
          .eq('status', 'open')
          .or(`valid_until.is.null,valid_until.gte.${todayIso()}`)
          .order('created_at', { ascending: false })
          .order('id', { ascending: true }),
      ),
    ])
    if (vacancies.error) throw new Error(vacancies.error.message || 'Failed to load the vacancies.')

    return establishmentIds.flatMap((id) => {
      const establishment = establishments.get(id)
      if (!establishment) return []
      return [{ establishment, vacancies: (vacancies.data ?? []).filter((row) => row.establishment_id === id) }]
    })
  },
}
