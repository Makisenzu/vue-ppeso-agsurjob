import { supabase } from '@/lib/supabaseClient'
import { fetchAllInChunks, fetchAllPages, IN_FILTER_CHUNK_SIZE } from '@/helpers/common/supabasePaging'
import type {
  SpesFormInsert,
  SpesFormReview,
  SpesFormRow,
  SpesFormUpdate,
  SpesAppointmentDetails,
  SpesAppointmentInsert,
  SpesAppointmentRow,
  SpesAppointmentUpdate,
  SpesBeneficiary,
  SpesBeneficiaryType,
  SpesConcludeStatus,
  SpesLinkableJobseeker,
  SpesRow,
  SpesWithApplicant,
} from '@/types/peso/provincialPeso/spes'
import type { SpesFormTableInsert, SpesFormTableUpdate } from '@/types/common/spesForm'
import { SPES_DOCUMENT_REQUIREMENTS } from '@/types/common/spesForm'
import type { SpesAppointmentPageQuery, SpesAppointmentSummary, SpesFormPageQuery } from '@/types/peso/provincialPeso/spes'
import { generateSpesAppointmentCode } from '@/helpers/peso/provincialPeso/spesHelper'
import { assertStatusRemarks } from '@/helpers/common/statusRemarksHelper'

// esmdd.spes_appointments (migration 015) is not in database.types.ts until `npm run types:gen`
// is re-run, so the typed client does not know the table yet. Rows are typed by SpesAppointmentRow.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
// Migration 165's functions; not in database.types.ts until `npm run types:gen` runs after it is applied
const spesRpc = (schema: 'applicants' | 'esmdd', fn: string, args?: Record<string, unknown>) =>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (supabase.schema(schema) as any).rpc(fn, args) as Promise<{ data: unknown; error: { message: string } | null }>

const spesAppointmentsTable = () => (supabase.schema('esmdd') as any).from('spes_appointments')

// PostgREST cannot embed across schemas, so the `applicants.spes_form` rows a
// beneficiary was enrolled from are fetched separately and merged by `application_id`.
async function fetchFormsByIds(formIds: string[]): Promise<Map<string, SpesFormRow>> {
  if (!formIds.length) return new Map()

  const { data, error } = await fetchAllInChunks(formIds, (chunk) =>
    supabase.schema('applicants').from('spes_form').select('*').in('id', chunk).order('id')
  )

  if (error) throw new Error(error.message || 'Failed to load SPES forms.')
  return new Map(data.map((form) => [form.id, form]))
}

async function attachForms(rows: SpesRow[]): Promise<SpesWithApplicant[]> {
  const forms = await fetchFormsByIds(rows.flatMap((row) => (row.application_id ? [row.application_id] : [])))
  return rows.map((row) => ({ ...row, spes_form: row.application_id ? forms.get(row.application_id) ?? null : null }))
}

/** Adds each beneficiary's appointments, newest SPES year first. */
async function attachAppointments(rows: SpesWithApplicant[]): Promise<SpesBeneficiary[]> {
  if (!rows.length) return []

  const { data, error } = await fetchAllInChunks<SpesAppointmentRow, string>(
    rows.map((row) => row.id),
    (chunk) => spesAppointmentsTable().select('*').in('spes_id', chunk).order('id')
  )

  if (error) throw new Error(error.message || 'Failed to load SPES appointments.')

  // Chunked results arrive per chunk, so restore newest-year-first per beneficiary here
  data.sort((a, b) => b.spes_year - a.spes_year)
  const bySpes = new Map<string, SpesAppointmentRow[]>()
  for (const appointment of data) {
    bySpes.set(appointment.spes_id, [...(bySpes.get(appointment.spes_id) ?? []), appointment])
  }
  return rows.map((row) => ({ ...row, appointments: bySpes.get(row.id) ?? [] }))
}

/** Most choices of each kind the appoint picker lists; searching finds the rest */
export const SPES_APPOINTEE_LIMIT = 100

export const spesService = {
  // ─── SPES Forms (applicants.spes_form) ───

  /** One page of the SPES Applicants table, filtered and sorted in the database (migration 165) */
  async fetchSpesFormPage(query: SpesFormPageQuery): Promise<{ rows: SpesFormRow[]; total: number }> {
    const { data, error } = await spesRpc('applicants', 'spes_forms_page', {
      p_search: query.search || null,
      p_status: query.status || null,
      p_municipality: query.municipality || null,
      p_document_keys: SPES_DOCUMENT_REQUIREMENTS.map((doc) => doc.key),
      p_sort: query.sort,
      p_desc: query.desc,
      p_limit: query.pageSize,
      p_offset: query.pageIndex * query.pageSize,
    })
    if (error) throw new Error(error.message || 'Failed to load SPES forms.')
    const rows = (data ?? []) as Array<{ form: SpesFormRow; total_count: number }>
    return { rows: rows.map((row) => row.form), total: Number(rows[0]?.total_count ?? 0) }
  },

  /** The municipalities on the SPES forms, for the table filter */
  async fetchSpesFormMunicipalities(): Promise<string[]> {
    const { data, error } = await spesRpc('applicants', 'spes_form_municipalities')
    if (error) throw new Error(error.message || 'Failed to load SPES municipalities.')
    return ((data ?? []) as string[]).filter(Boolean)
  },

  /** Approved forms not enrolled yet, for the appoint picker */
  async searchEnrollableForms(search = ''): Promise<SpesFormRow[]> {
    const { data, error } = await spesRpc('esmdd', 'spes_enrollable_search', {
      p_search: search.trim() || null,
      p_limit: SPES_APPOINTEE_LIMIT,
    })
    if (error) throw new Error(error.message || 'Failed to load approved SPES applicants.')
    return (data ?? []) as SpesFormRow[]
  },

  /** Of these forms, the ones still approved and not enrolled (the draw's appointment queue) */
  async fetchEnrollableByIds(formIds: string[]): Promise<SpesFormRow[]> {
    if (!formIds.length) return []
    const { data, error } = await spesRpc('esmdd', 'spes_enrollable_search', { p_ids: formIds, p_limit: formIds.length })
    if (error) throw new Error(error.message || 'Failed to load approved SPES applicants.')
    return (data ?? []) as SpesFormRow[]
  },

  /** Every Pending form: the randomizer's pool (a fair draw needs all of it) */
  async fetchPendingForms(): Promise<SpesFormRow[]> {
    const { data, error } = await fetchAllPages(() =>
      supabase
        .schema('applicants')
        .from('spes_form')
        .select('*')
        .or('status.is.null,status.ilike.pending')
        .order('created_at', { ascending: false })
        .order('id')
    )
    if (error) throw new Error(error.message || 'Failed to load Pending SPES forms.')
    return data
  },

  /** How many SPES forms there are, and how many are Pending (the beneficiaries page summary) */
  async fetchSpesFormCounts(): Promise<{ total: number; pending: number }> {
    const count = (pendingOnly: boolean) => {
      const query = supabase.schema('applicants').from('spes_form').select('id', { count: 'exact', head: true })
      return pendingOnly ? query.or('status.is.null,status.ilike.pending') : query
    }
    const [all, pending] = await Promise.all([count(false), count(true)])
    const error = all.error ?? pending.error
    if (error) throw new Error(error.message || 'Failed to count SPES forms.')
    return { total: all.count ?? 0, pending: pending.count ?? 0 }
  },

  async fetchSpesFormById(formId: string): Promise<SpesFormRow> {
    const { data, error } = await supabase
      .schema('applicants')
      .from('spes_form')
      .select('*')
      .eq('id', formId)
      .maybeSingle()

    if (error) throw new Error(error.message || 'Failed to load the SPES form.')
    if (!data) throw new Error('SPES form not found.')
    return data
  },

  async createSpesForm(payload: SpesFormInsert): Promise<SpesFormRow> {
    const { data, error } = await supabase
      .schema('applicants')
      .from('spes_form')
      .insert(payload as SpesFormTableInsert)
      .select()
      .single()

    if (error) throw new Error(error.message || 'Failed to save the SPES form.')
    return data
  },

  async updateSpesForm(formId: string, payload: SpesFormUpdate): Promise<SpesFormRow> {
    // updated_at is set by the spes_form_set_updated_at trigger
    const { data, error } = await supabase
      .schema('applicants')
      .from('spes_form')
      .update(payload as SpesFormTableUpdate)
      .eq('id', formId)
      .select()
      .single()

    if (error) throw new Error(error.message || 'Failed to update the SPES form.')
    return data
  },

  /** PESO review decision (status / remarks) on a submitted form. */
  async reviewSpesForm(formId: string, review: SpesFormReview): Promise<SpesFormRow> {
    assertStatusRemarks(review.status, review.remarks)
    const isApproved = review.status === 'Approved'
    if (isApproved && !review.orientation_at) throw new Error('Set the orientation date and time when approving.')
    // The schedule only belongs to an approval; any other status clears it
    const update = {
      ...review,
      orientation_at: isApproved ? review.orientation_at : null,
      orientation_note: isApproved ? review.orientation_note : null,
    }
    const { data, error } = await supabase
      .schema('applicants')
      .from('spes_form')
      // orientation_* (067) are not in database.types.ts until `npm run types:gen`
      .update(update as SpesFormTableUpdate)
      .eq('id', formId)
      .select()
      .single()

    if (error) throw new Error(error.message || 'Failed to update the SPES application status.')
    return data
  },

  /**
   * Approves the applicants drawn by the randomizer in one update. Only forms that are still
   * Pending are changed, so a form reviewed meanwhile by someone else is left as it is.
   */
  async approveDrawnForms(formIds: string[], remarks: string): Promise<SpesFormRow[]> {
    const approved: SpesFormRow[] = []
    for (let i = 0; i < formIds.length; i += IN_FILTER_CHUNK_SIZE) {
      const { data, error } = await supabase
        .schema('applicants')
        .from('spes_form')
        .update({ status: 'Approved', remarks })
        .in('id', formIds.slice(i, i + IN_FILTER_CHUNK_SIZE))
        .eq('status', 'Pending')
        .select()

      if (error) throw new Error(error.message || 'Failed to approve the drawn SPES applicants.')
      approved.push(...(data ?? []))
    }
    return approved
  },

  /** Also removes its SPES beneficiary record (ON DELETE CASCADE). */
  async deleteSpesForm(formId: string): Promise<void> {
    const { error } = await supabase
      .schema('applicants')
      .from('spes_form')
      .delete()
      .eq('id', formId)

    if (error) throw new Error(error.message || 'Failed to delete the SPES form.')
  },

  /**
   * Jobseekers from Entry of Applicants that have an account a SPES form can belong to: the first `limit`
   * matching the search (name, email, contact number…), searched in the database on its indexed
   * search_text (migration 160) instead of downloading the whole registry.
   */
  async fetchLinkableJobseekers(search = '', limit = 50): Promise<SpesLinkableJobseeker[]> {
    let query = supabase
      .schema('applicants')
      .from('applicants')
      .select('id, profile_id, first_name, middle_name, surname, date_of_birth, sex, civil_status, contact_numbers, email')
      .not('profile_id', 'is', null)
    const term = search.trim()
    if (term) query = query.ilike('search_text', `%${term}%`)

    const { data, error } = await query.order('surname', { ascending: true }).order('id').limit(limit)
    if (error) throw new Error(error.message || 'Failed to load jobseeker accounts.')
    return (data ?? []) as SpesLinkableJobseeker[]
  },

  /** The jobseeker account a SPES form already belongs to (editing a form) */
  async fetchLinkableJobseekerByProfileId(profileId: string): Promise<SpesLinkableJobseeker | null> {
    const { data, error } = await supabase
      .schema('applicants')
      .from('applicants')
      .select('id, profile_id, first_name, middle_name, surname, date_of_birth, sex, civil_status, contact_numbers, email')
      .eq('profile_id', profileId)
      .order('id')
      .limit(1)
      .maybeSingle()
    if (error) throw new Error(error.message || 'Failed to load the jobseeker account.')
    return (data ?? null) as SpesLinkableJobseeker | null
  },

  /**
   * Address (`applicants.applicants.address` JSON) of the jobseeker a SPES form belongs to —
   * matched by the linked applicant record, or by the account for self-registered applicants.
   */
  async fetchApplicantAddress(form: Pick<SpesFormRow, 'applicant_id' | 'profile_id'>): Promise<unknown> {
    if (!form.applicant_id && !form.profile_id) return null

    const query = supabase.schema('applicants').from('applicants').select('address')
    const { data, error } = await (form.applicant_id
      ? query.eq('id', form.applicant_id)
      : query.eq('profile_id', form.profile_id as string)
    )
      .limit(1)
      .maybeSingle()

    if (error) throw new Error(error.message || "Failed to load the applicant's address.")
    return data?.address ?? null
  },

  // ─── SPES Beneficiaries (esmdd.spes) ───

  /** One page of a year's appointments, each with its beneficiary (form and every yearly appointment) */
  async fetchAppointmentPage(query: SpesAppointmentPageQuery): Promise<{
    rows: Array<{ appointment: SpesAppointmentRow; beneficiary: SpesBeneficiary; availmentNumber: number }>
    total: number
  }> {
    const { data, error } = await spesRpc('esmdd', 'spes_appointments_page', {
      p_year: query.year,
      p_search: query.search || null,
      p_status: query.status || null,
      p_sort: query.sort,
      p_desc: query.desc,
      p_limit: query.pageSize,
      p_offset: query.pageIndex * query.pageSize,
    })
    if (error) throw new Error(error.message || 'Failed to load SPES appointments.')
    const rows = (data ?? []) as Array<{
      appointment: SpesAppointmentRow
      beneficiary: SpesBeneficiary
      availment_number: number
      total_count: number
    }>
    return {
      rows: rows.map((row) => ({
        appointment: row.appointment,
        beneficiary: row.beneficiary,
        availmentNumber: row.availment_number,
      })),
      total: Number(rows[0]?.total_count ?? 0),
    }
  },

  async fetchAppointmentSummary(year: number): Promise<SpesAppointmentSummary> {
    const { data, error } = await spesRpc('esmdd', 'spes_appointments_summary', { p_year: year })
    if (error) throw new Error(error.message || 'Failed to load the SPES appointment summary.')
    return data as SpesAppointmentSummary
  },

  /** Former beneficiaries without an appointment in the year, for the appoint picker */
  async searchReappointable(year: number, search = ''): Promise<SpesBeneficiary[]> {
    const { data, error } = await spesRpc('esmdd', 'spes_reappointable_search', {
      p_year: year,
      p_search: search.trim() || null,
      p_limit: SPES_APPOINTEE_LIMIT,
    })
    if (error) throw new Error(error.message || 'Failed to load SPES beneficiaries.')
    return (data ?? []) as SpesBeneficiary[]
  },

  async fetchBeneficiaryById(spesId: string): Promise<SpesBeneficiary> {
    const { data, error } = await supabase
      .schema('esmdd')
      .from('spes')
      .select('*')
      .eq('id', spesId)
      .maybeSingle()

    if (error) throw new Error(error.message || 'Failed to load the SPES beneficiary.')
    if (!data) throw new Error('SPES beneficiary not found.')
    const [beneficiary] = await attachAppointments(await attachForms([data]))
    return beneficiary!
  },

  /**
   * Enrolls an approved applicant as a beneficiary together with their first appointment.
   * The beneficiary row is removed again if the appointment cannot be saved.
   */
  async enrollBeneficiary(
    formId: string,
    beneficiaryType: SpesBeneficiaryType,
    details: SpesAppointmentDetails,
    decidedBy: string | null
  ): Promise<SpesBeneficiary> {
    const { data: spes, error } = await supabase
      .schema('esmdd')
      .from('spes')
      .insert({ application_id: formId, beneficiary: beneficiaryType, status: 'Active' })
      .select()
      .single()

    if (error) {
      if (error.code === '23505') throw new Error('This SPES applicant is already enrolled as a beneficiary.')
      throw new Error(error.message || 'Failed to add SPES beneficiary.')
    }

    try {
      await this.createAppointment(spes.id, details, decidedBy)
    } catch (appointmentError) {
      await this.deleteSpes(spes.id).catch(() => undefined)
      throw appointmentError
    }
    return this.fetchBeneficiaryById(spes.id)
  },

  async deleteSpes(spesId: string): Promise<void> {
    const { error } = await supabase
      .schema('esmdd')
      .from('spes')
      .delete()
      .eq('id', spesId)

    if (error) throw new Error(error.message || 'Failed to delete SPES beneficiary.')
  },

  // ─── SPES Appointments (esmdd.spes_appointments) ───
  // The spes_appointment_sync_spes trigger keeps esmdd.spes status / days_duration /
  // beneficiary in step, so callers re-read the beneficiary after a change.

  /** Appoints a beneficiary for a SPES year — their first year, or a returning year. */
  async createAppointment(spesId: string, details: SpesAppointmentDetails, decidedBy: string | null): Promise<void> {
    const payload: SpesAppointmentInsert = {
      ...details,
      spes_id: spesId,
      appointment_code: generateSpesAppointmentCode(details.spes_year, spesId),
      status: 'Active',
      decided_by: decidedBy,
      decided_at: new Date().toISOString(),
    }
    const { error } = await spesAppointmentsTable().insert(payload)

    if (error) {
      if (error.code === '23505') {
        throw new Error(`This beneficiary already has an appointment for SPES ${details.spes_year}.`)
      }
      throw new Error(error.message || 'Failed to save the SPES appointment.')
    }
  },

  async updateAppointment(appointmentId: string, payload: SpesAppointmentUpdate): Promise<void> {
    // updated_at is set by the trg_spes_appointment_updated_at trigger
    const { error } = await spesAppointmentsTable().update(payload).eq('id', appointmentId)

    if (error) {
      if (error.code === '23505') {
        throw new Error(`This beneficiary already has an appointment for SPES ${payload.spes_year}.`)
      }
      throw new Error(error.message || 'Failed to update the SPES appointment.')
    }
  },

  /** Provincial PESO decision closing an appointment (Completed / Terminated). */
  async concludeAppointment(
    appointmentId: string,
    status: SpesConcludeStatus,
    notes: string | null,
    decidedBy: string | null
  ): Promise<void> {
    await this.updateAppointment(appointmentId, {
      status,
      decision_notes: notes,
      decided_by: decidedBy,
      decided_at: new Date().toISOString(),
    })
  },

  async deleteAppointment(appointmentId: string): Promise<void> {
    const { error } = await spesAppointmentsTable().delete().eq('id', appointmentId)
    if (error) throw new Error(error.message || 'Failed to delete the SPES appointment.')
  },
}
