import { supabase } from '@/lib/supabaseClient'
import type {
  PublicRegistrationLink,
  RegistrationLinkRow,
  RegistrationPayload,
  RegistrationSubmissionDetail,
  RegistrationSubmissionListItem,
  RegistrationSubmissionPageQuery,
} from '@/types/peso/registrationLink'

const LIST_COLUMNS =
  'id, link_id, first_name, middle_name, surname, date_of_birth, sex, municipality, barangay, contact_number, status, applicant_id, submitted_at, registration_links(label)'

/** The `{ error }` message the Edge Function returned with a non-2xx status (kept in the response body) */
async function readFunctionError(error: unknown): Promise<string | null> {
  const response = (error as { context?: Response } | null)?.context
  if (!response || typeof response.json !== 'function') return null
  try {
    const body = (await response.clone().json()) as { error?: string; message?: string }
    const message = body.error || body.message || null
    // Not deployed: Supabase answers 404 "Requested function was not found"
    return response.status === 404 && !body.error ? 'Online registration is not set up yet. Please register at the PESO office.' : message
  } catch {
    return null
  }
}

/** ILIKE needs %, _ and \ escaped to match them literally */
function likePattern(value: string): string {
  return `%${value.replace(/[\\%_]/g, (c) => `\\${c}`)}%`
}

/**
 * Registration links (migration 170). The office side reads and writes the tables (each office sees its own,
 * by RLS); the public side goes through the Edge Function `registration-link`, which checks the CAPTCHA.
 */
export const registrationLinkService = {
  // ─── Office ───

  /** One page of the office's links, newest first */
  async fetchLinksPage(page: number, pageSize: number): Promise<{ rows: RegistrationLinkRow[]; total: number }> {
    const from = (page - 1) * pageSize
    const { data, error, count } = await supabase
      .schema('applicants')
      .from('registration_links')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(from, from + pageSize - 1)
    if (error) throw new Error(error.message || 'Could not load the registration links.')
    return { rows: data ?? [], total: count ?? 0 }
  },

  async createLink(label: string, closesAt: string | null): Promise<RegistrationLinkRow> {
    const { data, error } = await supabase
      .schema('applicants')
      .from('registration_links')
      .insert({ label, closes_at: closesAt })
      .select()
      .single()
    if (error) throw new Error(error.message || 'Could not create the registration link.')
    return data
  },

  async updateLink(id: string, changes: { label?: string; closes_at?: string | null; is_active?: boolean }): Promise<RegistrationLinkRow> {
    const { data, error } = await supabase
      .schema('applicants')
      .from('registration_links')
      .update(changes)
      .eq('id', id)
      .select()
      .single()
    if (error) throw new Error(error.message || 'Could not update the registration link.')
    return data
  },

  /** The office's links for the submissions filter: label only, newest first (an office keeps a handful) */
  async fetchLinkOptions(limit = 200): Promise<Pick<RegistrationLinkRow, 'id' | 'label'>[]> {
    const { data, error } = await supabase
      .schema('applicants')
      .from('registration_links')
      .select('id, label')
      .order('created_at', { ascending: false })
      .limit(limit)
    if (error) throw new Error(error.message || 'Could not load the registration links.')
    return data ?? []
  },

  /** One page of forms sent through the office's links */
  async fetchSubmissionsPage(
    query: RegistrationSubmissionPageQuery,
  ): Promise<{ rows: RegistrationSubmissionListItem[]; total: number }> {
    const from = (query.page - 1) * query.pageSize
    let request = supabase
      .schema('applicants')
      .from('registration_link_submissions')
      .select(LIST_COLUMNS, { count: 'exact' })
    if (query.status !== 'all') request = request.eq('status', query.status)
    if (query.linkId) request = request.eq('link_id', query.linkId)
    const search = query.search.trim().toLowerCase()
    if (search) request = request.ilike('search_text', likePattern(search))
    const { data, error, count } = await request
      .order('submitted_at', { ascending: false })
      .range(from, from + query.pageSize - 1)
    if (error) throw new Error(error.message || 'Could not load the submitted forms.')
    return { rows: (data ?? []) as unknown as RegistrationSubmissionListItem[], total: count ?? 0 }
  },

  async fetchSubmission(id: string): Promise<RegistrationSubmissionDetail | null> {
    const { data, error } = await supabase
      .schema('applicants')
      .from('registration_link_submissions')
      .select(`${LIST_COLUMNS}, payload, reviewed_at`)
      .eq('id', id)
      .maybeSingle()
    if (error) throw new Error(error.message || 'Could not load the form.')
    return data as unknown as RegistrationSubmissionDetail | null
  },

  /** Accepted (it became, or was matched to, this registry record) or rejected; rejected can go back to pending */
  async setSubmissionStatus(id: string, status: 'accepted' | 'rejected' | 'pending', applicantId?: string): Promise<void> {
    const { error } = await supabase
      .schema('applicants')
      .from('registration_link_submissions')
      .update(applicantId ? { status, applicant_id: applicantId } : { status })
      .eq('id', id)
    if (error) throw new Error(error.message || 'Could not update the form.')
  },

  // ─── Public (no account) ───

  async fetchPublicLink(token: string): Promise<PublicRegistrationLink> {
    const { data, error } = await supabase.functions.invoke<PublicRegistrationLink & { error?: string }>('registration-link', {
      body: { action: 'info', token },
    })
    // No readable answer at all (not deployed, offline): the browser blocks the reply, so say so plainly
    if (error || !data) {
      throw new Error(
        (await readFunctionError(error)) || data?.error || 'Online registration is not reachable right now. Please try again later.',
      )
    }
    return data
  },

  async submitPublicForm(input: {
    token: string
    payload: RegistrationPayload
    captchaToken: string
    consent: boolean
    website: string
  }): Promise<void> {
    const { data, error } = await supabase.functions.invoke<{ submitted?: boolean; error?: string }>('registration-link', {
      body: { action: 'submit', ...input },
    })
    if (error || !data?.submitted) {
      throw new Error((await readFunctionError(error)) || data?.error || 'The form could not be sent. Please try again.')
    }
  },
}
