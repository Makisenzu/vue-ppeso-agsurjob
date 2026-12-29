import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabaseClient'
import { PROVINCIAL_OFFICE } from '@/helpers/peso/pesoReferralHelper'
import type {
  ApplicantProgramOffice,
  ApplicantReferral,
  NewReferral,
  PesoReferralFilters,
  PesoReferralRow,
  ReferralReview,
  ReferralStatus,
} from '@/types/peso/pesoReferral'

// Migrations 198 and 200 are untyped until `npm run types:gen`
const esmdd = () => (supabase as unknown as SupabaseClient).schema('esmdd')

/** Same as esmdd.office_label: no town means Provincial PESO */
const officeLabel = (town: string | null) => (town ? `${town} PESO` : PROVINCIAL_OFFICE)

let referralTowns: Promise<string[]> | null = null

/**
 * Referrals between PESO offices. Rows follow the caller's RLS: Provincial PESO reads them all, a Municipal PESO
 * what it sent and received. The database stamps the offices, the sender and the reviewer.
 */
export const pesoReferralService = {
  async fetchPage(filters: PesoReferralFilters, page: number, pageSize: number): Promise<{ rows: PesoReferralRow[]; total: number }> {
    const { data, error } = await esmdd().rpc('peso_referrals_page', {
      p_view: filters.view,
      p_status: filters.status,
      p_search: filters.search.trim() || null,
      p_limit: pageSize,
      p_offset: (page - 1) * pageSize,
    })
    if (error) throw new Error(error.message || 'Failed to load the referrals.')
    const rows = (data ?? []) as (PesoReferralRow & { total_count: number })[]
    return { rows, total: Number(rows[0]?.total_count ?? 0) }
  },

  /** Sends a referral; returns the office it went to ("Prosperidad PESO") */
  async refer({ applicantId, program, toProvincial = false, notes = '' }: NewReferral): Promise<string> {
    const { data, error } = await esmdd().rpc('refer_applicant', {
      p_applicant_id: applicantId,
      p_program: program.trim(),
      p_to_provincial: toProvincial,
      p_notes: notes.trim() || null,
    })
    if (error) throw new Error(error.message || 'Failed to refer the jobseeker.')
    return data as string
  },

  /** The sender takes back a referral that is still waiting */
  async withdraw(id: string): Promise<void> {
    const { data, error } = await esmdd().from('peso_endorsements').delete().eq('id', id).select('id')
    if (error) throw new Error(error.message || 'Failed to withdraw the referral.')
    if (!data?.length) throw new Error('Only pending referrals can be withdrawn.')
  },

  /** Takes back this office's waiting referral of a jobseeker to a program, when there is one */
  async withdrawPending(applicantId: string, program: string): Promise<void> {
    const { error } = await esmdd()
      .from('peso_endorsements')
      .delete()
      .eq('applicant_id', applicantId)
      .eq('program', program.trim())
      .eq('status', 'pending')
    if (error) throw new Error(error.message || 'Failed to withdraw the referral.')
  },

  /** The receiving office accepts or returns one (returning needs remarks) */
  async review(id: string, review: ReferralReview): Promise<void> {
    const { error } = await esmdd()
      .from('peso_endorsements')
      .update({ status: review.status, remarks: review.remarks.trim() || null })
      .eq('id', id)
    if (error) throw new Error(error.message || 'Failed to save the review.')
  },

  /** The jobseeker's referrals this office sent or received, newest first */
  async fetchForApplicant(applicantId: string): Promise<ApplicantReferral[]> {
    const { data, error } = await esmdd()
      .from('peso_endorsements')
      .select('id, program, municipality, to_municipality, status, remarks, created_at')
      .eq('applicant_id', applicantId)
      .order('created_at', { ascending: false })
    if (error) throw new Error(error.message || 'Failed to load the referrals.')
    return (data ?? []).map((row) => ({
      id: row.id as string,
      program: row.program as string,
      fromOffice: officeLabel(row.municipality),
      toOffice: officeLabel(row.to_municipality),
      status: row.status as ReferralStatus,
      remarks: row.remarks as string | null,
      createdAt: row.created_at as string,
    }))
  },

  /** The jobseeker's GIP, SPES and TUPAD applications and the office that handles each */
  async fetchProgramOffices(applicantId: string): Promise<ApplicantProgramOffice[]> {
    const { data, error } = await esmdd().rpc('applicant_program_offices', { p_applicant_id: applicantId })
    if (error) throw new Error(error.message || 'Failed to load the programs.')
    return (data ?? []) as ApplicantProgramOffice[]
  },

  /** Towns whose Municipal PESO has an account to receive referrals; loaded once per visit */
  fetchReferralTowns(): Promise<string[]> {
    referralTowns ??= (async () => {
      const { data, error } = await esmdd().rpc('referral_towns')
      if (error) {
        referralTowns = null
        throw new Error(error.message || 'Failed to load the PESO offices.')
      }
      return (data ?? []) as string[]
    })()
    return referralTowns
  },
}
