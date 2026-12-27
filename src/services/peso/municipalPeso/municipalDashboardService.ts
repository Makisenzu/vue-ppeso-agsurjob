import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabaseClient'
import { getAllProvinces, getBarangays, getCities } from '@/helpers/common/psgcHelpers'
import { isSamePlace } from '@/helpers/peso/pesoScopeHelper'
import type { MunicipalDashboard } from '@/types/peso/municipalPeso/dashboard'

export const municipalDashboardService = {
  /** One call: the database works out the town from the account (untyped until `npm run types:gen`) */
  async fetchDashboard(): Promise<MunicipalDashboard> {
    const { data, error } = await (supabase as unknown as SupabaseClient).schema('esmdd').rpc('municipal_peso_dashboard')
    if (error) throw new Error(error.message || 'Failed to load the dashboard.')
    return (data ?? { municipality: null }) as MunicipalDashboard
  },

  /**
   * Every barangay of the town, from PSGC: the list the address forms pick from, kept in the browser for 30 days.
   * Empty when the town isn't found.
   */
  async fetchBarangayNames(province: string, town: string): Promise<string[]> {
    const provinces: { code: string; name: string }[] = await getAllProvinces()
    const provinceCode = provinces.find((item) => isSamePlace(item.name, province))?.code
    if (!provinceCode) return []
    const towns: { code: string; name: string }[] = await getCities(provinceCode)
    const fullName = (name: string) => name.replace(/^sta\.?\s+/i, 'Santa ')
    const townCode = towns.find((item) => isSamePlace(fullName(item.name), fullName(town)))?.code
    if (!townCode) return []
    const barangays: { name: string }[] = await getBarangays(townCode)
    return barangays.map((item) => item.name.trim())
  },

  /** When the first jobseeker the office can see was registered (one row, read by index); null when none */
  async fetchFirstRegistration(): Promise<string | null> {
    const { data, error } = await supabase
      .schema('applicants')
      .from('applicants')
      .select('created_at')
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle()
    if (error) throw new Error(error.message || 'Failed to load the years.')
    return data?.created_at ?? null
  },
}
