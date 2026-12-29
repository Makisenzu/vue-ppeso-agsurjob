import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabaseClient'
import type { ProgramApplicationFilters, ProgramApplicationRow } from '@/types/peso/provincialPeso/programApplication'

/** Every office's GIP, SPES and TUPAD applications, for Provincial PESO to read (migration 200) */
export const programApplicationService = {
  async fetchPage(
    filters: ProgramApplicationFilters,
    page: number,
    pageSize: number,
  ): Promise<{ rows: ProgramApplicationRow[]; total: number }> {
    // Untyped until `npm run types:gen`
    const { data, error } = await (supabase as unknown as SupabaseClient).schema('esmdd').rpc('program_applications_page', {
      p_program: filters.program === 'ALL' ? null : filters.program,
      p_office: filters.office === 'ALL' ? null : filters.office,
      p_search: filters.search.trim() || null,
      p_limit: pageSize,
      p_offset: (page - 1) * pageSize,
    })
    if (error) throw new Error(error.message || 'Failed to load the applications.')
    const rows = (data ?? []) as (ProgramApplicationRow & { total_count: number })[]
    return { rows, total: Number(rows[0]?.total_count ?? 0) }
  },
}
