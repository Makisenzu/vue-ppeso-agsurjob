import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabaseClient'
import { toWellnessBeneficiaryRow, toWellnessDemonstratorRow, toWellnessServiceRow } from '@/helpers/peso/provincialPeso/wellnessHelper'
import type {
  WellnessBeneficiary,
  WellnessBeneficiaryFormValues,
  WellnessDemonstrator,
  WellnessDemonstratorFormValues,
  WellnessService,
  WellnessServiceDemonstrator,
  WellnessServiceFormValues,
} from '@/types/peso/provincialPeso/wellness'

/**
 * The tables and RPC of migration 140 are not in database.types.ts until `npm run types:gen` is re-run, so
 * the typed client rejects their names. Use `supabase.schema('esmdd')` directly after regenerating.
 */
const esmdd = () => (supabase as unknown as SupabaseClient).schema('esmdd')

const SERVICE_COLUMNS =
  'id, categories, title, municipality, barangay, barangay_code, purok, latitude, longitude, starts_at, ends_at, remarks, ' +
  'wellness_service_demonstrators ( wellness_demonstrators ( id, full_name, category, contact_number, is_active ) ), ' +
  'wellness_service_beneficiaries ( count )'

interface ServiceRow extends Omit<WellnessService, 'demonstrators' | 'beneficiary_count'> {
  wellness_service_demonstrators: { wellness_demonstrators: WellnessServiceDemonstrator | null }[] | null
  wellness_service_beneficiaries: { count: number }[] | null
}

const toService = (row: ServiceRow): WellnessService => {
  const { wellness_service_demonstrators: links, wellness_service_beneficiaries: availed, ...service } = row
  return {
    ...service,
    beneficiary_count: availed?.[0]?.count ?? 0,
    demonstrators: (links ?? [])
      .map((link) => link.wellness_demonstrators)
      .filter((demonstrator): demonstrator is WellnessServiceDemonstrator => demonstrator !== null)
      .sort((a, b) => a.full_name.localeCompare(b.full_name)),
  }
}

interface DemonstratorRow extends Omit<WellnessDemonstrator, 'service_count'> {
  wellness_service_demonstrators: { count: number }[] | null
}

export const wellnessService = {
  // ─── Services ───

  /** Every service, latest first, with its demonstrators */
  async fetchServices(): Promise<WellnessService[]> {
    const { data, error } = await esmdd().from('wellness_services').select(SERVICE_COLUMNS).order('starts_at', { ascending: false })
    if (error) throw new Error(error.message || 'Could not load the wellness services.')
    return ((data ?? []) as unknown as ServiceRow[]).map(toService)
  },

  async fetchService(id: string): Promise<WellnessService | null> {
    const { data, error } = await esmdd().from('wellness_services').select(SERVICE_COLUMNS).eq('id', id).maybeSingle()
    if (error) throw new Error(error.message || 'Could not load the wellness service.')
    return data ? toService(data as unknown as ServiceRow) : null
  },

  /** Creates (id null) or updates a service and replaces its demonstrators in one transaction; returns its id */
  async saveService(id: string | null, values: WellnessServiceFormValues): Promise<string> {
    const { data, error } = await esmdd().rpc('save_wellness_service', {
      p_service_id: id,
      p_service: toWellnessServiceRow(values),
      p_demonstrator_ids: values.demonstratorIds,
    })
    if (error) throw new Error(error.message || 'Could not save the wellness service.')
    return data as string
  },

  /** Returns the ids actually removed (RLS hides a blocked delete as 0 rows) */
  async removeServices(ids: string[]): Promise<string[]> {
    if (ids.length === 0) return []
    const { data, error } = await esmdd().from('wellness_services').delete().in('id', ids).select('id')
    if (error) throw new Error(error.message || 'Could not delete the wellness services.')
    return ((data ?? []) as { id: string }[]).map((row) => row.id)
  },

  // ─── Who availed a service (migration 141) ───

  async fetchBeneficiaries(serviceId: string): Promise<WellnessBeneficiary[]> {
    const { data, error } = await esmdd()
      .from('wellness_service_beneficiaries')
      .select(
        'id, service_id, first_name, middle_name, last_name, region, province, city_municipality, barangay, barangay_code, ' +
          'birth_date, sex, civil_status, religion, contact_number, categories',
      )
      .eq('service_id', serviceId)
      .order('last_name')
      .order('first_name')
    if (error) throw new Error(error.message || 'Could not load who availed the service.')
    return (data ?? []) as unknown as WellnessBeneficiary[]
  },

  async saveBeneficiary(serviceId: string, id: string | null, values: WellnessBeneficiaryFormValues): Promise<void> {
    const row = toWellnessBeneficiaryRow(values)
    const { error } = id
      ? await esmdd().from('wellness_service_beneficiaries').update(row).eq('id', id)
      : await esmdd().from('wellness_service_beneficiaries').insert({ ...row, service_id: serviceId })
    if (error) throw new Error(error.message || 'Could not save the record.')
  },

  async removeBeneficiary(id: string): Promise<void> {
    const { data, error } = await esmdd().from('wellness_service_beneficiaries').delete().eq('id', id).select('id')
    if (error) throw new Error(error.message || 'Could not delete the record.')
    if (!data?.length) throw new Error('The record could not be deleted.')
  },

  // ─── Demonstrators ───

  async fetchDemonstrators(): Promise<WellnessDemonstrator[]> {
    const { data, error } = await esmdd()
      .from('wellness_demonstrators')
      .select('id, applicant_id, full_name, category, contact_number, remarks, is_active, wellness_service_demonstrators ( count )')
      .order('full_name')
    if (error) throw new Error(error.message || 'Could not load the demonstrators.')
    return ((data ?? []) as unknown as DemonstratorRow[]).map(({ wellness_service_demonstrators: links, ...demonstrator }) => ({
      ...demonstrator,
      service_count: links?.[0]?.count ?? 0,
    }))
  },

  async saveDemonstrator(id: string | null, values: WellnessDemonstratorFormValues): Promise<void> {
    const row = toWellnessDemonstratorRow(values)
    const { error } = id
      ? await esmdd().from('wellness_demonstrators').update(row).eq('id', id)
      : await esmdd().from('wellness_demonstrators').insert(row)
    // 23505: the applicant already has a demonstrator record (uq_wellness_demonstrators_applicant)
    if (error?.code === '23505') throw new Error('This applicant is already a demonstrator.')
    if (error) throw new Error(error.message || 'Could not save the demonstrator.')
  },

  async setDemonstratorActive(id: string, isActive: boolean): Promise<void> {
    const { error } = await esmdd().from('wellness_demonstrators').update({ is_active: isActive }).eq('id', id)
    if (error) throw new Error(error.message || 'Could not update the demonstrator.')
  },

  async removeDemonstrator(id: string): Promise<void> {
    const { data, error } = await esmdd().from('wellness_demonstrators').delete().eq('id', id).select('id')
    // 23503: still listed on a service (ON DELETE RESTRICT)
    if (error?.code === '23503') throw new Error('They are listed on a wellness service. Set them inactive instead.')
    if (error) throw new Error(error.message || 'Could not delete the demonstrator.')
    if (!data?.length) throw new Error('The demonstrator could not be deleted.')
  },
}
