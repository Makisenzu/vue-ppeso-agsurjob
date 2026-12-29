import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabaseClient'
import type { AccountMatch } from '@/types/peso/provincialPeso/accountMatch'

// Migration 201 is untyped until `npm run types:gen`
const applicants = () => (supabase as unknown as SupabaseClient).schema('applicants')

/** Provincial PESO connects an online account to the record an office already has */
export const accountMatchService = {
  async fetchMatches(applicantId: string): Promise<AccountMatch[]> {
    const { data, error } = await applicants().rpc('account_matches', { p_applicant_id: applicantId })
    if (error) throw new Error(error.message || 'Failed to check for another record.')
    return (data ?? []) as AccountMatch[]
  },

  /** Keeps the office's record, moves the online one into it, then deletes the online one */
  async connect(match: AccountMatch): Promise<void> {
    const { error } = await applicants().rpc('connect_account', { p_online_id: match.online_id, p_record_id: match.record_id })
    if (error) throw new Error(error.message || 'Failed to connect the account.')
  },
}
