import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabaseClient'
import type { MunicipalDashboard } from '@/types/peso/municipalPeso/dashboard'

export const municipalDashboardService = {
  /** One call: the database works out the town from the account (untyped until `npm run types:gen`) */
  async fetchDashboard(): Promise<MunicipalDashboard> {
    const { data, error } = await (supabase as unknown as SupabaseClient).schema('esmdd').rpc('municipal_peso_dashboard')
    if (error) throw new Error(error.message || 'Failed to load the dashboard.')
    return (data ?? { municipality: null }) as MunicipalDashboard
  },
}
