import { supabase } from '@/lib/supabaseClient'
import { todayIso } from '@/helpers/common/dateRuleHelper'
import { fetchAllPages } from '@/helpers/common/supabasePaging'
import { establishmentService } from '@/services/common/establishmentService'
import { registeredCompanyService } from '@/services/peso/provincialPeso/registeredCompanyService'
import type {
  NsrpForm2EmployerPage,
  NsrpForm2EmployerQuery,
  NsrpForm2Entry,
  NsrpForm2Vacancy,
} from '@/types/peso/nsrpForm2'

// One literal, so the client types the rows from it
const VACANCY_COLUMNS =
  'id, establishment_id, position_title, job_description, nature_of_work, place_of_work, salary, vacancy_count, work_experience_months, other_qualifications, accepts_pwd, pwd_disabilities, pwd_other_disability, educational_level, course_shs_strand, license, eligibility, certification, language_dialect_spoken, posting_date, valid_until'

/** Employers and vacancies for NSRP Form 2. Provincial PESO prints any company, a Municipal PESO its own (migration 184). */
export const nsrpForm2Service = {
  /** One page of the office's companies that have a Form 2, by name */
  async fetchEmployers(query: NsrpForm2EmployerQuery): Promise<NsrpForm2EmployerPage> {
    const { rows, total } = await registeredCompanyService.fetchDirectoryPage({
      ...query,
      status: 'ALL',
      sort: 'name',
      withForm2Only: true,
    })
    return { rows: rows.flatMap((row) => (row.establishment_id ? [{ ...row, id: row.establishment_id }] : [])), total }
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
