import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabaseClient'
import type { SpesTownSlotUsage } from '@/types/peso/provincialPeso/spes'

// esmdd.spes_town_slots and its RPC are newer than the generated types (migration 156)
const esmdd = () => (supabase as unknown as SupabaseClient).schema('esmdd')

/** Finds a town's slots row for the year; the unique key is on the normalized town name, so match it loosely */
async function findSlotId(municipality: string, year: number): Promise<string | null> {
  const { data, error } = await esmdd()
    .from('spes_town_slots')
    .select('id, municipality')
    .eq('spes_year', year)
    .ilike('municipality', municipality.trim())
  if (error) throw new Error(error.message || 'Failed to load the SPES slots.')
  return ((data ?? []) as { id: string }[])[0]?.id ?? null
}

export const spesSlotService = {
  /** Every town's slots (Provincial PESO) or the town's own (Municipal PESO) for a year, with what is used */
  async fetchUsage(year: number): Promise<SpesTownSlotUsage[]> {
    const { data, error } = await esmdd().rpc('spes_town_slot_usage', { p_year: year })
    if (error) throw new Error(error.message || 'Failed to load the SPES slots.')
    return (data ?? []) as SpesTownSlotUsage[]
  },

  /** Municipal PESO: the town's own slots for a year (the database keeps the granted slots as they are) */
  async saveOwnSlots(municipality: string, year: number, ownSlots: number): Promise<void> {
    const id = await findSlotId(municipality, year)
    const { error } = id
      ? await esmdd().from('spes_town_slots').update({ own_slots: ownSlots }).eq('id', id)
      : await esmdd().from('spes_town_slots').insert({ municipality, spes_year: year, own_slots: ownSlots })
    if (error) throw new Error(error.message || 'Failed to save the SPES slots.')
  },

  /** Provincial PESO: the slots it grants a town for a year (the database keeps the town's own slots as they are) */
  async grantSlots(municipality: string, year: number, grantedSlots: number, remarks: string | null): Promise<void> {
    const id = await findSlotId(municipality, year)
    const patch = { granted_slots: grantedSlots, grant_remarks: remarks }
    const { error } = id
      ? await esmdd().from('spes_town_slots').update(patch).eq('id', id)
      : await esmdd().from('spes_town_slots').insert({ municipality, spes_year: year, ...patch })
    if (error) throw new Error(error.message || 'Failed to grant the SPES slots.')
  },
}
