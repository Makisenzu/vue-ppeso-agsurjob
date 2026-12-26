import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabaseClient'
import { likePattern, readFunctionError } from '@/helpers/common/supabaseRequestHelper'
import type { EstablishmentFormFields } from '@/types/common/establishment'
import type { CompanyLinkFormDetail, CompanyLinkFormListItem, SharedLinkRow } from '@/types/peso/companyLink'
import type { PublicRegistrationLink, RegistrationSubmissionPageQuery } from '@/types/peso/registrationLink'

const NOT_SET_UP = 'Online registration is not set up yet. Please register at the PESO office.'
const FORM_COLUMNS =
  'id, link_id, business_name, trade_name, tin, city_municipality, contact_person_name, contact_number, status, establishment_id, submitted_at, company_links(label)'

/** Migration 184's tables and functions are not in database.types.ts until `npm run types:gen` is re-run */
const employers = () => (supabase as unknown as SupabaseClient).schema('employers')

/**
 * Company links (migration 184). The office side reads and writes the tables (each office sees its own, by RLS);
 * the public side goes through the Edge Function `registration-link`, which checks the CAPTCHA.
 */
export const companyLinkService = {
  // ─── Office: links (same shape as registrationLinkService, so one page manages either kind) ───

  async fetchLinksPage(page: number, pageSize: number): Promise<{ rows: SharedLinkRow[]; total: number }> {
    const from = (page - 1) * pageSize
    const { data, error, count } = await employers()
      .from('company_links')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(from, from + pageSize - 1)
    if (error) throw new Error(error.message || 'Could not load the company links.')
    return { rows: (data ?? []) as SharedLinkRow[], total: count ?? 0 }
  },

  async createLink(label: string, closesAt: string | null): Promise<SharedLinkRow> {
    const { data, error } = await employers().from('company_links').insert({ label, closes_at: closesAt }).select().single()
    if (error) throw new Error(error.message || 'Could not create the company link.')
    return data as SharedLinkRow
  },

  async updateLink(id: string, changes: { label?: string; closes_at?: string | null; is_active?: boolean }): Promise<SharedLinkRow> {
    const { data, error } = await employers().from('company_links').update(changes).eq('id', id).select().single()
    if (error) throw new Error(error.message || 'Could not update the company link.')
    return data as SharedLinkRow
  },

  /** The office's links for the forms filter, newest first (an office keeps a handful) */
  async fetchLinkOptions(limit = 200): Promise<Pick<SharedLinkRow, 'id' | 'label'>[]> {
    const { data, error } = await employers()
      .from('company_links')
      .select('id, label')
      .order('created_at', { ascending: false })
      .limit(limit)
    if (error) throw new Error(error.message || 'Could not load the company links.')
    return data ?? []
  },

  // ─── Office: forms sent without an account ───

  async fetchFormsPage(query: RegistrationSubmissionPageQuery): Promise<{ rows: CompanyLinkFormListItem[]; total: number }> {
    const from = (query.page - 1) * query.pageSize
    let request = employers().from('company_link_submissions').select(FORM_COLUMNS, { count: 'exact' })
    if (query.status !== 'all') request = request.eq('status', query.status)
    if (query.linkId) request = request.eq('link_id', query.linkId)
    const search = query.search.trim().toLowerCase()
    if (search) request = request.ilike('search_text', likePattern(search))
    const { data, error, count } = await request
      .order('submitted_at', { ascending: false })
      .range(from, from + query.pageSize - 1)
    if (error) throw new Error(error.message || 'Could not load the submitted forms.')
    return { rows: (data ?? []) as unknown as CompanyLinkFormListItem[], total: count ?? 0 }
  },

  async fetchForm(id: string): Promise<CompanyLinkFormDetail | null> {
    const { data, error } = await employers()
      .from('company_link_submissions')
      .select(`${FORM_COLUMNS}, payload, reviewed_at`)
      .eq('id', id)
      .maybeSingle()
    if (error) throw new Error(error.message || 'Could not load the form.')
    return data as unknown as CompanyLinkFormDetail | null
  },

  /** Accepts a form as a new company, or into the existing record given. Returns the establishment id. */
  async acceptForm(id: string, establishmentId: string | null): Promise<string> {
    const { data, error } = await employers().rpc('accept_company_submission', {
      p_submission_id: id,
      p_establishment_id: establishmentId,
    })
    if (error) throw new Error(error.message || 'Could not accept the form.')
    return data as string
  },

  async setFormStatus(id: string, status: 'rejected' | 'pending'): Promise<void> {
    const { error } = await employers().from('company_link_submissions').update({ status }).eq('id', id)
    if (error) throw new Error(error.message || 'Could not update the form.')
  },

  // ─── Public (no account) ───

  async fetchPublicLink(token: string): Promise<PublicRegistrationLink> {
    const { data, error } = await supabase.functions.invoke<PublicRegistrationLink & { error?: string }>('registration-link', {
      body: { action: 'company-info', token },
    })
    if (error || !data) {
      throw new Error(
        (await readFunctionError(error, NOT_SET_UP)) ||
          data?.error ||
          'Online registration is not reachable right now. Please try again later.',
      )
    }
    return data
  },

  async submitPublicForm(input: {
    token: string
    payload: EstablishmentFormFields
    captchaToken: string
    consent: boolean
    website: string
  }): Promise<void> {
    const { data, error } = await supabase.functions.invoke<{ submitted?: boolean; error?: string }>('registration-link', {
      body: { action: 'company-submit', ...input },
    })
    if (error || !data?.submitted) {
      throw new Error(
        (await readFunctionError(error, NOT_SET_UP)) || data?.error || 'The form could not be sent. Please try again.',
      )
    }
  },
}
