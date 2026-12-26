import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabaseClient'
import type {
  CompanyDirectoryQuery,
  CompanyDirectoryRow,
  CompanyTown,
  CompanyVerification,
  RegisteredCompanyProfile,
} from '@/types/peso/provincialPeso/registeredCompany'

/** Migration 079's columns and 184's functions are not in database.types.ts until `npm run types:gen` is re-run */
const employers = () => (supabase as unknown as SupabaseClient).schema('employers')

/** Companies an office sees (migration 184): Provincial PESO and admin all, a Municipal PESO its own list */
export const registeredCompanyService = {
  async fetchDirectoryPage(query: CompanyDirectoryQuery): Promise<{ rows: CompanyDirectoryRow[]; total: number }> {
    const { data, error } = await employers().rpc('company_directory_page', {
      p_search: query.search,
      p_municipality: query.municipality === 'ALL' ? null : query.municipality,
      p_status: query.status === 'ALL' ? null : query.status,
      p_with_form2: query.withForm2Only ?? false,
      p_sort: query.sort,
      p_limit: query.pageSize,
      p_offset: (query.page - 1) * query.pageSize,
    })
    if (error) throw new Error(error.message || 'Failed to load the companies.')
    const rows = (data ?? []) as (CompanyDirectoryRow & { total_count: number })[]
    return { rows, total: Number(rows[0]?.total_count ?? 0) }
  },

  /** The towns that have companies, with how many each has */
  async fetchTowns(): Promise<CompanyTown[]> {
    const { data, error } = await employers().rpc('company_directory_towns')
    if (error) throw new Error(error.message || 'Failed to load the municipalities.')
    return ((data ?? []) as CompanyTown[]).map((row) => ({ ...row, companies: Number(row.companies) }))
  },

  /** One company with its whole profile and Form 2, for the review page */
  async fetchCompany(companyId: string): Promise<RegisteredCompanyProfile> {
    const { data, error } = await supabase
      .schema('employers')
      .from('companies')
      .select('*, establishments (*)')
      .eq('id', companyId)
      .maybeSingle()

    if (error) throw new Error(error.message || 'Failed to load the company.')
    if (!data) throw new Error('Company not found.')
    return data as RegisteredCompanyProfile
  },

  /**
   * The company's current status and why PESO rejected it (verification_remarks, migration 079).
   * Re-read after a review: approving the last document verifies the company (migration 080).
   */
  async fetchVerification(companyId: string): Promise<CompanyVerification> {
    const { data, error } = await employers()
      .from('companies')
      .select('verification_status, verification_remarks')
      .eq('id', companyId)
      .maybeSingle()

    if (error) throw new Error(error.message || 'Failed to load the company status.')
    const row = data as Partial<CompanyVerification> | null
    return { verification_status: row?.verification_status ?? null, verification_remarks: row?.verification_remarks ?? null }
  },
}
