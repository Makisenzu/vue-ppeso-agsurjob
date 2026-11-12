import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabaseClient'
import type {
  EndorsementReview,
  NewApplicantEndorsement,
  PesoEndorsementFilters,
  PesoEndorsementRow,
} from '@/types/peso/pesoEndorsement'

// esmdd.peso_endorsements is new (migration 125): untyped until `npm run types:gen`
const esmdd = () => (supabase as unknown as SupabaseClient).schema('esmdd')

/**
 * Endorsements between Municipal and Provincial PESO. Rows follow the caller's RLS: Provincial PESO reads
 * every town, Municipal PESO its own. The database stamps the town, the endorser and the reviewer.
 */
export const pesoEndorsementService = {
  async fetchEndorsements(filters: PesoEndorsementFilters): Promise<PesoEndorsementRow[]> {
    const { data, error } = await esmdd().rpc('peso_endorsements_list', {
      p_status: filters.status,
      p_kind: filters.kind,
      p_municipality: filters.municipality || 'ALL',
      p_search: filters.search.trim() || null,
    })
    if (error) throw new Error(error.message || 'Failed to load the endorsements.')
    return (data ?? []) as PesoEndorsementRow[]
  },

  /** Municipal PESO endorses a jobseeker of its town to a program */
  async endorseApplicant(input: NewApplicantEndorsement): Promise<void> {
    const { error } = await esmdd()
      .from('peso_endorsements')
      .insert({
        kind: 'applicant',
        program: input.program.trim(),
        applicant_id: input.applicantId,
        notes: input.notes.trim() || null,
        // Overwritten by the database with the account's town
        municipality: '',
      })
    if (error) {
      if (error.code === '23505') throw new Error(`This jobseeker already has a pending endorsement to ${input.program}.`)
      throw new Error(error.message || 'Failed to endorse the jobseeker.')
    }
  },

  /** Municipal PESO withdraws an endorsement that is still pending */
  async withdraw(id: string): Promise<void> {
    const { data, error } = await esmdd().from('peso_endorsements').delete().eq('id', id).select('id')
    if (error) throw new Error(error.message || 'Failed to withdraw the endorsement.')
    if (!data?.length) throw new Error('Only pending endorsements can be withdrawn.')
  },

  /** Provincial PESO accepts or returns one (returning needs remarks) */
  async review(id: string, review: EndorsementReview): Promise<void> {
    const { error } = await esmdd()
      .from('peso_endorsements')
      .update({ status: review.status, remarks: review.remarks.trim() || null })
      .eq('id', id)
    if (error) throw new Error(error.message || 'Failed to save the review.')
  },

  /** The jobseeker's endorsements, newest first (NSRP details) */
  async fetchForApplicant(applicantId: string): Promise<PesoEndorsementRow[]> {
    const { data, error } = await esmdd()
      .from('peso_endorsements')
      .select('id, kind, program, applicant_id, establishment_id, municipality, notes, status, remarks, reviewed_at, created_at')
      .eq('applicant_id', applicantId)
      .order('created_at', { ascending: false })
    if (error) throw new Error(error.message || 'Failed to load the endorsements.')
    return ((data ?? []) as Omit<PesoEndorsementRow, 'subject_name' | 'subject_detail' | 'endorsed_by_name' | 'reviewed_by_name'>[]).map(
      (row) => ({ ...row, subject_name: '', subject_detail: null, endorsed_by_name: null, reviewed_by_name: null }),
    )
  },
}
