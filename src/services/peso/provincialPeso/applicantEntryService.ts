import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabaseClient'
import type {
  ApplicantInsert,
  ApplicantMatchProfile,
  ApplicantRegistryFilters,
  ApplicantRow,
  ApplicantStatsSummary,
  ApplicantUpdate,
  ExistingApplicantMatch,
  ProgramReferralSummary,
} from '@/types/peso/provincialPeso/applicantEntry'
import type { GipApplicantInsert, GipApplicantRow } from '@/types/peso/provincialPeso/gip'
import type { SpesFormRow } from '@/types/peso/provincialPeso/spes'
import type { SpesFormTableInsert, SpesFormTableUpdate } from '@/types/common/spesForm'
import { invalidateGipCaches } from '@/helpers/peso/provincialPeso/gipHelper'
import { buildSpesFormPrefill, pickBlankSpesFields } from '@/helpers/peso/provincialPeso/spesHelper'
import { IN_FILTER_CHUNK_SIZE, fetchAllInChunks, fetchEveryPage, saveInChunks } from '@/helpers/common/supabasePaging'
import { hasTupadReferral } from '@/helpers/peso/provincialPeso/tupadHelper'
import { PROVINCIAL_OFFICE, listedProgram, type ListedProgram, type ReferralTarget } from '@/helpers/peso/pesoReferralHelper'
import { pesoReferralService } from '@/services/peso/pesoReferralService'
import { tupadService } from '@/services/peso/provincialPeso/tupadService'

function toRegistryRpcArgs(filters: ApplicantRegistryFilters) {
  return {
    p_search: filters.search.trim() || null,
    p_gender: filters.gender,
    p_employment_status: filters.employmentStatus,
    p_program: filters.program,
    p_municipality: filters.municipality,
    p_entered_by: filters.enteredBy,
  }
}

/**
 * Normalizes applicant employment fields to strictly conform to database check constraints.
 * The constraint "applicants_employment_status_check" requires employment_status to be
 * 'Employed' or 'Unemployed'. Self-employment is represented as:
 * employment_status: 'Employed' and employment_type: 'Self-employed'.
 */
function normalizeApplicantEmploymentPayload<T extends Record<string, any>>(payload: T): T {
  const result: Record<string, any> = { ...payload }
  if (result.employment_status !== undefined) {
    const raw = String(result.employment_status || '').trim().toLowerCase()
    if (raw.includes('self')) {
      result.employment_status = 'Employed'
      if (!result.employment_type) {
        result.employment_type = 'Self-employed'
      }
    } else if (raw.includes('unemployed')) {
      result.employment_status = 'Unemployed'
    } else if (raw.includes('employed')) {
      result.employment_status = 'Employed'
    } else if (!raw) {
      result.employment_status = 'Unemployed'
    }
  }
  return result as T
}

/** The signed-in Municipal PESO's town as the database keys it (core.current_municipality); null for anyone else */
async function currentMunicipalityKey(): Promise<string | null> {
  const { data, error } = await (supabase.schema('core') as any).rpc('current_municipality')
  return !error && typeof data === 'string' && data.length > 0 ? data : null
}

const sameProgram = (a: string, b: string) => a.trim().toUpperCase() === b.trim().toUpperCase()

/** What creating, linking or updating a jobseeker did with their programs */
export interface ApplicantProgramResult {
  applicant: ApplicantRow
  referralResults: ProgramReferralSummary[]
}

/**
 * Everyone registered under these names (migration 207), looked up by index whatever the size of the registry.
 * A failed lookup counts as no match, as before: the database still refuses a second record of the same person.
 */
async function findRegisteredNames(names: Array<{ surname: string; first_name: string }>): Promise<ApplicantMatchProfile[]> {
  const { data, error } = await (supabase as unknown as SupabaseClient)
    .schema('applicants')
    .rpc('find_registered_names', { p_names: names })
  if (error) console.error('[applicantEntryService] Registered name check failed:', error.message)
  return (data ?? []) as ApplicantMatchProfile[]
}

export const applicantEntryService = {
  /**
   * Fetch one page of the applicant registry (applicants.applicant_registry_page, migration 203): filtered,
   * counted and paged in Postgres, at most 1,000 rows a page.
   */
  async fetchApplicantPage(
    filters: ApplicantRegistryFilters,
    page: number,
    pageSize: number
  ): Promise<{ rows: ApplicantRow[]; total: number }> {
    const { data, error } = await (supabase.schema('applicants') as any).rpc('applicant_registry_page', {
      ...toRegistryRpcArgs(filters),
      p_limit: pageSize,
      p_offset: (page - 1) * pageSize,
    })

    if (error) {
      throw new Error(error.message || 'Failed to fetch applicants registry data')
    }

    const rows = (data ?? []) as Array<{ applicant: ApplicantRow; total_count: number }>
    if (rows.length > 0) return { rows: rows.map((row) => row.applicant), total: Number(rows[0]!.total_count) }
    // Past the end (its rows were just deleted) there is no row to carry the total: read it from the first page
    return { rows: [], total: page > 1 ? (await this.fetchApplicantPage(filters, 1, 1)).total : 0 }
  },

  /**
   * Every applicant matching the filters, for the export (read in batches to clear the 1,000-row cap)
   */
  async fetchAllFilteredApplicants(filters: ApplicantRegistryFilters): Promise<ApplicantRow[]> {
    return fetchEveryPage(({ pageIndex, pageSize }) => this.fetchApplicantPage(filters, pageIndex + 1, pageSize))
  },

  /**
   * Registry-wide totals for the stat cards (unaffected by table filters).
   */
  async fetchRegistryStats(): Promise<ApplicantStatsSummary> {
    const { data, error } = await (supabase.schema('applicants') as any).rpc('applicant_registry_stats').single()

    if (error) {
      throw new Error(error.message || 'Failed to fetch applicant registry stats')
    }

    return {
      total: Number(data?.total ?? 0),
      gip: Number(data?.gip ?? 0),
      tupad: Number(data?.tupad ?? 0),
      spes: Number(data?.spes ?? 0),
      byProvincialPeso: Number(data?.by_provincial_peso ?? 0),
      byMunicipalPeso: Number(data?.by_municipal_peso ?? 0),
      byApplicant: Number(data?.by_applicant ?? 0),
    }
  },

  /**
   * Distinct municipalities present in the registry, for the filter dropdown.
   */
  async fetchRegistryMunicipalities(): Promise<string[]> {
    const { data, error } = await (supabase.schema('applicants') as any).rpc('applicant_registry_municipalities')

    if (error) {
      throw new Error(error.message || 'Failed to fetch applicant municipalities')
    }

    return (data ?? []) as string[]
  },

  /**
   * Fetch a single applicant record by ID
   */
  async fetchApplicantById(id: string): Promise<ApplicantRow | null> {
    const { data, error } = await supabase
      .schema('applicants')
      .from('applicants')
      .select('*')
      .eq('id', id)
      .maybeSingle()

    if (error) {
      throw new Error(error.message || `Failed to fetch applicant with ID ${id}`)
    }

    return data as ApplicantRow | null
  },

  /**
   * Refer an applicant to GIP by inserting a record into esmdd.gip_applicants
   */
  async referToGip(applicant: ApplicantRow): Promise<GipApplicantRow | null> {
    const payload: GipApplicantInsert = {
      applicant_id: applicant.id,
      status: 'Pending',
      document_submitted: ['NSRP Form 1'],
      remarks: ['Referred via Provincial PESO Applicant Registry'],
    }

    // Check if referral record already exists to prevent duplicate entries
    const { data: existing } = await supabase
      .schema('esmdd')
      .from('gip_applicants')
      .select('*')
      .eq('applicant_id', applicant.id)
      .maybeSingle()

    if (existing) {
      return existing as GipApplicantRow
    }

    const { data, error } = await supabase
      .schema('esmdd')
      .from('gip_applicants')
      .insert(payload)
      .select()
      .single()

    if (error) {
      console.error('[applicantEntryService] Failed to insert into esmdd.gip_applicants:', error.message)
      throw new Error(error.message || 'Failed to register applicant under GIP')
    }

    // Writing a partial list here would replace the full cached registry; invalidate so the next fetch caches the complete list
    invalidateGipCaches({ applicants: true })

    return data as GipApplicantRow
  },

  /**
   * Refer an applicant to SPES by creating their applicants.spes_form from the registry record.
   * An existing form (by registry applicant, then by account) only gets its blank fields filled,
   * so whatever PESO or the applicant already encoded is never overwritten.
   */
  async referToSpes(applicant: ApplicantRow): Promise<Pick<SpesFormRow, 'id'>> {
    const prefill = buildSpesFormPrefill(applicant)

    const findForm = (column: 'applicant_id' | 'profile_id', value: string) =>
      supabase
        .schema('applicants')
        .from('spes_form')
        .select('*')
        .eq(column, value)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()

    let { data: existing, error: lookupErr } = await findForm('applicant_id', applicant.id)
    if (!lookupErr && !existing && applicant.profile_id) {
      ;({ data: existing, error: lookupErr } = await findForm('profile_id', applicant.profile_id))
    }
    if (lookupErr) throw new Error(lookupErr.message || 'Failed to look up the SPES application form')

    if (existing) {
      const patch = {
        ...pickBlankSpesFields(existing, prefill),
        ...(existing.applicant_id ? {} : { applicant_id: applicant.id }),
      }
      if (Object.keys(patch).length === 0) return { id: existing.id }

      const { error } = await supabase.schema('applicants').from('spes_form').update(patch as SpesFormTableUpdate).eq('id', existing.id)
      if (error) {
        console.error('[applicantEntryService] Failed to update applicants.spes_form:', error.message)
        throw new Error(error.message || 'Failed to update the SPES application form')
      }
      return { id: existing.id }
    }

    const { data, error } = await supabase
      .schema('applicants')
      .from('spes_form')
      .insert({ ...prefill, applicant_id: applicant.id, profile_id: applicant.profile_id } as SpesFormTableInsert)
      .select('id')
      .single()

    if (error) {
      console.error('[applicantEntryService] Failed to insert into applicants.spes_form:', error.message)
      throw new Error(error.message || 'Failed to register applicant under SPES')
    }

    return data
  },

  /**
   * Safely unrefer an applicant from SPES by deleting the SPES form PESO created for them.
   * Business Policy:
   * Only deletes forms without a user account (the applicant's own submissions are kept),
   * still 'Pending', and with no beneficiary record in esmdd.spes.
   */
  async unreferFromSpes(applicantId: string): Promise<{ deleted: boolean; reason?: string }> {
    const { data: spesForm, error: fetchErr } = await supabase
      .schema('applicants')
      .from('spes_form')
      .select('id, profile_id, status')
      .eq('applicant_id', applicantId)
      .maybeSingle()

    if (fetchErr || !spesForm) return { deleted: false, reason: 'No SPES application form found' }
    if (spesForm.profile_id) return { deleted: false, reason: 'The SPES form belongs to the applicant account.' }
    if (spesForm.status !== 'Pending') {
      return { deleted: false, reason: `SPES form status is '${spesForm.status}'. Historical records are kept intact.` }
    }

    const { data: beneficiary, error: depErr } = await supabase
      .schema('esmdd')
      .from('spes')
      .select('id')
      .eq('application_id', spesForm.id)
      .limit(1)

    if (depErr) return { deleted: false, reason: depErr.message }
    if (beneficiary && beneficiary.length > 0) {
      return { deleted: false, reason: 'Applicant is already enrolled as a SPES beneficiary.' }
    }

    const { error: delErr } = await supabase.schema('applicants').from('spes_form').delete().eq('id', spesForm.id)
    if (delErr) {
      console.error('[applicantEntryService] Failed to delete applicants.spes_form row:', delErr.message)
      return { deleted: false, reason: delErr.message }
    }

    return { deleted: true }
  },

  /** Adds the jobseeker to this office's GIP, SPES or TUPAD applicants (kept as is when already there) */
  async addToProgram(applicant: ApplicantRow, program: ListedProgram): Promise<{ recordId?: string; gipRow?: GipApplicantRow | null }> {
    if (program === 'GIP') {
      const gipRow = await this.referToGip(applicant)
      return { recordId: gipRow?.id, gipRow }
    }
    const row = program === 'SPES' ? await this.referToSpes(applicant) : await tupadService.referToTupad(applicant.id)
    return { recordId: row.id }
  },

  /**
   * Who handles a program when staff didn't pick another office: this one, except for online sign-ups at a
   * Municipal PESO that Provincial PESO hasn't referred to it (migration 200)
   */
  async defaultProgramOffice(applicant: ApplicantRow): Promise<ReferralTarget> {
    if (applicant.entered_by !== 'applicant') return 'own'
    const referrals = await pesoReferralService.fetchForApplicant(applicant.id)
    return referrals.some((row) => row.fromOffice === PROVINCIAL_OFFICE && row.status !== 'returned') ? 'own' : 'provincial'
  },

  /**
   * Puts the jobseeker in the given programs (migration 200). GIP, SPES and TUPAD go to this office's own list, or
   * to the office staff picked by referral. A Municipal PESO refers the programs it doesn't run (JobStart, DILEEP,
   * TESDA) to Provincial PESO. "Others" means no program.
   */
  async processReferrals(applicant: ApplicantRow, programs: string[], target: ReferralTarget = 'own'): Promise<ProgramReferralSummary[]> {
    const wanted = programs.filter((program) => program?.trim() && !sameProgram(program, 'Others'))
    if (wanted.length === 0) return []

    const isMunicipal = (await currentMunicipalityKey()) !== null
    const office = isMunicipal && target === 'own' ? await this.defaultProgramOffice(applicant) : target
    const results: ProgramReferralSummary[] = []
    for (const program of wanted) {
      const listed = listedProgram(program)
      if (!listed && !isMunicipal) continue
      try {
        if (listed && (office === 'own' || !isMunicipal)) {
          results.push({ program, success: true, ...(await this.addToProgram(applicant, listed)) })
        } else {
          const referredTo = await pesoReferralService.refer({ applicantId: applicant.id, program, toProvincial: office !== 'home' })
          results.push({ program, success: true, referredTo })
        }
      } catch (error: unknown) {
        results.push({ program, success: false, error: error instanceof Error ? error.message : String(error) })
      }
    }
    return results
  },

  /**
   * Create a new applicant record in applicants.applicants schema
   * and subsequently check & route to program tables (e.g. esmdd.gip_applicants, applicants.spes_form)
   */
  async createApplicant(payload: ApplicantInsert, target: ReferralTarget = 'own'): Promise<ApplicantProgramResult> {
    const sanitizedPayload = normalizeApplicantEmploymentPayload(payload)

    const { data, error } = await supabase
      .schema('applicants')
      .from('applicants')
      .insert(sanitizedPayload)
      .select()
      .single()

    if (error) {
      throw new Error(error.message || 'Failed to register new applicant')
    }

    const applicant = data as ApplicantRow
    return { applicant, referralResults: await this.processReferrals(applicant, applicant.referred_programs ?? [], target) }
  },

  /**
   * Home towns of registry records with this name (and birthdate) that the caller's office doesn't serve yet.
   * A Municipal PESO only reads the jobseekers it serves, so this catches duplicates it cannot see (125, 171).
   */
  async findRegisteredElsewhere(firstName: string, surname: string, dateOfBirth?: string): Promise<string[]> {
    const { data, error } = await (supabase.schema('applicants') as any).rpc('find_registered_elsewhere', {
      p_first_name: firstName.trim(),
      p_surname: surname.trim(),
      p_date_of_birth: dateOfBirth?.split('T')[0] || null,
    })
    if (error) throw new Error(error.message || 'Failed to check the registry.')
    return ((data ?? []) as { municipality: string | null }[]).map((row) => row.municipality || 'another town')
  },

  /**
   * The jobseeker came to this Municipal PESO but is already in the registry: with the same name and birthdate as
   * exactly one record, the office serves that record from now on (migration 171). Its id, or null when there is
   * no single match.
   */
  async serveRegisteredApplicant(firstName: string, surname: string, dateOfBirth: string): Promise<string | null> {
    const { data, error } = await (supabase.schema('applicants') as any).rpc('serve_registered_applicant', {
      p_first_name: firstName.trim(),
      p_surname: surname.trim(),
      p_date_of_birth: dateOfBirth.split('T')[0],
    })
    if (error) throw new Error(error.message || 'Failed to add the jobseeker to your office.')
    return typeof data === 'string' ? data : null
  },

  /**
   * Check if an applicant already exists in applicants.applicants by first name, surname, and optional DOB/middle name
   */
  async checkApplicantExists(criteria: {
    firstName: string
    surname: string
    middleName?: string
    dateOfBirth?: string
  }): Promise<ExistingApplicantMatch | null> {
    const fName = criteria.firstName?.trim()
    const sName = criteria.surname?.trim()
    if (!fName || !sName) return null

    const data = await findRegisteredNames([{ surname: sName, first_name: fName }])
    if (data.length === 0) return null

    const targetDob = criteria.dateOfBirth ? criteria.dateOfBirth.trim().split('T')[0] : ''
    const targetMiddle = (criteria.middleName || '').trim().toLowerCase()

    // 1. Exact match with date_of_birth
    if (targetDob) {
      const exactDobMatch = data.find((row) => (row.date_of_birth || '').trim().split('T')[0] === targetDob)
      if (exactDobMatch) {
        return {
          existingApplicant: exactDobMatch,
          matchedBy: 'name_and_dob',
          confidence: 'exact',
          existingPrograms: (exactDobMatch.referred_programs || []) as string[],
        }
      }
    }

    // 2. Match with middle name
    if (targetMiddle) {
      const middleMatch = data.find((row) => (row.middle_name || '').trim().toLowerCase() === targetMiddle)
      if (middleMatch) {
        return {
          existingApplicant: middleMatch,
          matchedBy: 'name_only',
          confidence: 'high',
          existingPrograms: (middleMatch.referred_programs || []) as string[],
        }
      }
    }

    // 3. Fallback to first name match
    const candidateRow = data[0]
    return {
      existingApplicant: candidateRow,
      matchedBy: 'name_only',
      confidence: targetDob ? 'possible' : 'high',
      existingPrograms: (candidateRow.referred_programs || []) as string[],
    }
  },

  /**
   * Batch check candidate list against applicants.applicants
   */
  async checkApplicantsBatchExists(
    candidates: Array<{ firstName: string; surname: string; middleName?: string; dateOfBirth?: string }>
  ): Promise<Map<number, ExistingApplicantMatch>> {
    const resultMap = new Map<number, ExistingApplicantMatch>()
    if (!candidates || candidates.length === 0) return resultMap

    const existingRows = await findRegisteredNames(candidates.map((c) => ({ surname: c.surname, first_name: c.firstName })))
    if (existingRows.length === 0) return resultMap

    candidates.forEach((cand, idx) => {
      const cFirst = (cand.firstName || '').trim().toLowerCase()
      const cSur = (cand.surname || '').trim().toLowerCase()
      const cDob = cand.dateOfBirth ? cand.dateOfBirth.trim().split('T')[0] : ''
      const cMid = (cand.middleName || '').trim().toLowerCase()

      if (!cFirst || !cSur) return

      const nameMatches = existingRows.filter(
        (r) => (r.first_name || '').trim().toLowerCase() === cFirst && (r.surname || '').trim().toLowerCase() === cSur
      )

      if (nameMatches.length === 0) return

      let bestMatch: ApplicantMatchProfile | null = null
      let matchedBy: 'name_and_dob' | 'name_only' = 'name_only'
      let confidence: 'exact' | 'high' | 'possible' = 'possible'

      if (cDob) {
        const dobMatch = nameMatches.find((r) => (r.date_of_birth || '').trim().split('T')[0] === cDob)
        if (dobMatch) {
          bestMatch = dobMatch
          matchedBy = 'name_and_dob'
          confidence = 'exact'
        }
      }

      if (!bestMatch && cMid) {
        const midMatch = nameMatches.find((r) => (r.middle_name || '').trim().toLowerCase() === cMid)
        if (midMatch) {
          bestMatch = midMatch
          confidence = 'high'
        }
      }

      if (!bestMatch) {
        bestMatch = nameMatches[0]
        confidence = cDob ? 'possible' : 'high'
      }

      resultMap.set(idx, {
        existingApplicant: bestMatch,
        matchedBy,
        confidence,
        existingPrograms: (bestMatch.referred_programs || []) as string[],
      })
    })

    return resultMap
  },

  /**
   * Link an existing applicant to a new program or offer (e.g. GIP, SPES, Job Fair),
   * updates referred_programs in applicants.applicants, and routes to ESMDD tables.
   */
  async linkApplicantToProgram(
    applicantId: string,
    newProgram: string,
    options?: {
      additionalRemarks?: string
      updateData?: Partial<ApplicantUpdate>
      /** The office that handles the program; this one by default */
      target?: ReferralTarget
    }
  ): Promise<ApplicantProgramResult> {
    const existing = await this.fetchApplicantById(applicantId)
    if (!existing) {
      throw new Error(`Applicant with ID ${applicantId} not found`)
    }

    const currentPrograms = (existing.referred_programs || []) as string[]
    const formattedNewProgram = newProgram.trim()

    // First, so the record isn't marked with a program the jobseeker didn't get into
    const referralResults = await this.processReferrals(existing, [formattedNewProgram], options?.target)
    const failed = referralResults.find((result) => !result.success)
    if (failed) throw new Error(failed.error)

    // Add new program if not already present (case-insensitive check)
    // "Others" means no program, so it is never added beside a real one
    const existsAlready =
      currentPrograms.some((p) => p.toUpperCase() === formattedNewProgram.toUpperCase()) ||
      (formattedNewProgram.toUpperCase() === 'OTHERS' && currentPrograms.length > 0)
    const updatedPrograms = existsAlready
      ? currentPrograms
      : [...currentPrograms.filter((p) => !sameProgram(p, 'Others')), formattedNewProgram]

    const updatePayload: ApplicantUpdate = {
      ...(options?.updateData || {}),
      referred_programs: updatedPrograms,
      updated_at: new Date().toISOString(),
    }

    const { data, error } = await supabase
      .schema('applicants')
      .from('applicants')
      .update(updatePayload)
      .eq('id', applicantId)
      .select()
      .single()

    if (error) {
      throw new Error(error.message || `Failed to link applicant to ${formattedNewProgram}`)
    }

    const updatedApplicant = data as ApplicantRow
    invalidateGipCaches({ applicants: true })

    return {
      applicant: updatedApplicant,
      referralResults,
    }
  },

  /**
   * Update an existing applicant record in applicants.applicants.
   * Used by inline per-section editing in ApplicantNsrpDetails.
   */
  async updateApplicant(applicantId: string, payload: ApplicantUpdate): Promise<ApplicantProgramResult> {
    const cleanPayload: Record<string, any> = {}
    for (const [key, value] of Object.entries(payload)) {
      if (value !== undefined) {
        cleanPayload[key] = value
      }
    }
    cleanPayload.updated_at = new Date().toISOString()
    const sanitizedPayload = normalizeApplicantEmploymentPayload(cleanPayload)

    // Only the programs ticked or unticked in this edit are routed below
    const changesPrograms = 'referred_programs' in cleanPayload
    const before = changesPrograms ? ((await this.fetchApplicantById(applicantId))?.referred_programs ?? []) : []

    const { data, error } = await supabase
      .schema('applicants')
      .from('applicants')
      .update(sanitizedPayload as ApplicantUpdate)
      .eq('id', applicantId)
      .select()
      .maybeSingle()

    if (error) {
      throw new Error(error.message || 'Failed to update applicant record')
    }

    if (!data) {
      // Check if applicant exists in DB to verify RLS issue vs non-existent row
      const { data: existing } = await supabase
        .schema('applicants')
        .from('applicants')
        .select('id')
        .eq('id', applicantId)
        .maybeSingle()

      if (!existing) {
        throw new Error(`Applicant record (${applicantId}) was not found in the database.`)
      }

      throw new Error(
        'Update affected 0 rows. Please execute migration 004_applicants_peso_policy.sql in your Supabase SQL Editor to grant PESO role UPDATE permission on applicants.applicants.'
      )
    }

    const updatedApplicant = data as ApplicantRow

    if (!changesPrograms) return { applicant: updatedApplicant, referralResults: [] }

    const after = updatedApplicant.referred_programs ?? []
    await this.removeFromPrograms(applicantId, before.filter((p) => !after.some((other) => sameProgram(p, other))))
    const added = after.filter((p) => !before.some((other) => sameProgram(p, other)))
    return { applicant: updatedApplicant, referralResults: await this.processReferrals(updatedApplicant, added) }
  },

  /** Unticked programs: a waiting referral is withdrawn, a still-pending application of this office is removed */
  async removeFromPrograms(applicantId: string, programs: string[]): Promise<void> {
    if (programs.length === 0) return
    const isMunicipal = (await currentMunicipalityKey()) !== null
    for (const program of programs) {
      try {
        if (isMunicipal) await pesoReferralService.withdrawPending(applicantId, program)
        const listed = listedProgram(program)
        if (listed === 'GIP') await this.unreferFromGip(applicantId)
        if (listed === 'SPES') await this.unreferFromSpes(applicantId)
        if (listed === 'TUPAD') await tupadService.unreferFromTupad(applicantId)
      } catch (error: unknown) {
        console.error(`[applicantEntryService] Failed to remove from ${program}:`, error)
      }
    }
  },

  /**
   * Safely unrefer an applicant from GIP by deleting from esmdd.gip_applicants.
   * Business Policy:
   * Only deletes if the applicant's status is 'Pending' AND they have no deployment records in esmdd.gips.
   * Otherwise preserves the historical record intact.
   */
  async unreferFromGip(applicantId: string): Promise<{ deleted: boolean; reason?: string }> {
    try {
      const { data: gipApp, error: fetchErr } = await supabase
        .schema('esmdd')
        .from('gip_applicants')
        .select('id, status')
        .eq('applicant_id', applicantId)
        .maybeSingle()

      if (fetchErr || !gipApp) {
        return { deleted: false, reason: 'No GIP application record found' }
      }

      // 1. Only allow deletion if status is Pending
      if (gipApp.status !== 'Pending') {
        return {
          deleted: false,
          reason: `Applicant status is '${gipApp.status}'. Historical records are kept intact.`,
        }
      }

      // 2. Check if applicant has any deployment records in esmdd.gips
      const { data: deployments, error: depErr } = await supabase
        .schema('esmdd')
        .from('gips')
        .select('id')
        .eq('application_id', gipApp.id)

      if (depErr) {
        console.warn('[applicantEntryService] Error checking deployments in esmdd.gips:', depErr.message)
        return { deleted: false, reason: 'Failed to verify deployment status' }
      }

      if (deployments && deployments.length > 0) {
        return {
          deleted: false,
          reason: 'Applicant has existing deployment records in esmdd.gips and cannot be automatically deleted.',
        }
      }

      // 3. Safe to delete from esmdd.gip_applicants
      const { error: delErr } = await supabase
        .schema('esmdd')
        .from('gip_applicants')
        .delete()
        .eq('id', gipApp.id)

      if (delErr) {
        console.error('[applicantEntryService] Failed to delete esmdd.gip_applicants row:', delErr.message)
        return { deleted: false, reason: delErr.message }
      }

      invalidateGipCaches({ applicants: true })
      return { deleted: true }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      console.warn('[applicantEntryService] Non-blocking unrefer error:', msg)
      return { deleted: false, reason: msg }
    }
  },

  /**
   * Untick TUPAD in referred_programs after PESO deletes these applicants' TUPAD applications,
   * so the registry and the TUPAD list stay in step (and the next edit does not re-add them).
   */
  async removeTupadReferrals(applicantIds: string[]): Promise<void> {
    if (applicantIds.length === 0) return

    await this.untickProgram(applicantIds, (program) => hasTupadReferral([program]))
  },

  /** Removes a program from many records: one update per distinct list that is left (`whenEmpty` when none is) */
  async untickProgram(
    applicantIds: string[],
    isProgram: (program: string) => boolean,
    whenEmpty: string[] | null = [],
  ): Promise<void> {
    const { data, error } = await fetchAllInChunks(applicantIds, (chunk) =>
      supabase.schema('applicants').from('applicants').select('id, referred_programs').in('id', chunk).order('id')
    )
    if (error) throw new Error(error.message || 'Failed to load the referred programs')

    const idsByPrograms = new Map<string, string[]>()
    for (const row of data) {
      const programs = (row.referred_programs ?? []) as string[]
      const left = programs.filter((program) => !isProgram(program))
      if (left.length === programs.length) continue
      const key = JSON.stringify(left)
      idsByPrograms.set(key, [...(idsByPrograms.get(key) ?? []), row.id])
    }

    for (const [key, ids] of idsByPrograms) {
      const left = JSON.parse(key) as string[]
      for (let i = 0; i < ids.length; i += IN_FILTER_CHUNK_SIZE) {
        const { error: updateErr } = await supabase
          .schema('applicants')
          .from('applicants')
          .update({ referred_programs: left.length > 0 ? left : whenEmpty, updated_at: new Date().toISOString() })
          .in('id', ids.slice(i, i + IN_FILTER_CHUNK_SIZE))
        if (updateErr) throw new Error(updateErr.message || 'Failed to update the referred programs')
      }
    }
  },

  /**
   * Permanently delete an applicant from applicants.applicants together with their GIP/SPES referrals.
   * Blocked when the applicant is linked to a user account or already has a GIP/SPES deployment.
   */
  async deleteApplicant(applicantId: string): Promise<void> {
    await this.deleteApplicantRecord(applicantId)
    invalidateGipCaches({ applicants: true })
  },

  async bulkDeleteApplicants(
    applicantIds: string[]
  ): Promise<{ deletedIds: string[]; errors: string[] }> {
    const deletedIds: string[] = []
    const errors: string[] = []

    const checks = await this.checkDeletable(applicantIds)
    const deletable = applicantIds.filter((id) => {
      const reason = checks.get(id)?.reason
      if (reason) errors.push(reason)
      return !reason
    })

    await saveInChunks(
      deletable,
      async (chunk) => {
        const { data, error } = await supabase.schema('applicants').from('applicants').delete().in('id', chunk).select('id')
        if (error) throw error
        const deleted = new Set((data ?? []).map((row) => row.id))
        deletedIds.push(...deleted)
        // Hidden by RLS: nothing was deleted, and no error either
        for (const id of chunk) if (!deleted.has(id)) errors.push(`${checks.get(id)?.label ?? 'Applicant'} could not be deleted.`)

        const referrals = [...deleted].flatMap((id) => checks.get(id)?.gipApplicantIds ?? [])
        if (referrals.length === 0) return
        // Cross-schema FKs may not cascade; the records are gone, so a failed cleanup is only logged
        const { error: cleanupErr } = await supabase.schema('esmdd').from('gip_applicants').delete().in('id', referrals)
        if (cleanupErr) console.warn('[applicantEntryService] Applicants deleted but referral cleanup failed:', cleanupErr.message)
      },
      async (id) => {
        await this.deleteApplicantRecord(id)
        deletedIds.push(id)
      },
      (id, err) => errors.push(err instanceof Error ? err.message : `Failed to delete applicant ${id}`),
    )

    if (deletedIds.length > 0) {
      invalidateGipCaches({ applicants: true })
    }

    return { deletedIds, errors }
  },

  /** Why each of these records can't be deleted (null when it can), with the GIP applications to remove with it */
  async checkDeletable(
    applicantIds: string[],
  ): Promise<Map<string, { label: string; reason: string | null; gipApplicantIds: string[] }>> {
    const [applicants, gipRes, spesRes, tupadEngaged] = await Promise.all([
      fetchAllInChunks(applicantIds, (chunk) =>
        supabase.schema('applicants').from('applicants').select('id, profile_id, first_name, surname').in('id', chunk).order('id')
      ),
      fetchAllInChunks(applicantIds, (chunk) =>
        supabase.schema('esmdd').from('gip_applicants').select('id, applicant_id').in('applicant_id', chunk).order('id')
      ),
      // The SPES form is removed by ON DELETE CASCADE with the master row
      fetchAllInChunks(applicantIds, (chunk) =>
        supabase.schema('applicants').from('spes_form').select('id, applicant_id').in('applicant_id', chunk).order('id')
      ),
      // The TUPAD applicant row cascades with the master row; a batch engagement would cascade too, so block it
      tupadService.fetchEngagedApplicantIds(applicantIds),
    ])
    if (applicants.error) throw new Error(applicants.error.message || 'Failed to load applicant before deletion.')
    if (gipRes.error) throw new Error(gipRes.error.message || 'Failed to check GIP referrals.')
    if (spesRes.error) throw new Error(spesRes.error.message || 'Failed to check SPES referrals.')

    const [beneficiaries, deployments] = await Promise.all([
      fetchAllInChunks(spesRes.data.map((row) => row.id), (chunk) =>
        supabase.schema('esmdd').from('spes').select('id, application_id').in('application_id', chunk).order('id')
      ),
      fetchAllInChunks(gipRes.data.map((row) => row.id), (chunk) =>
        supabase.schema('esmdd').from('gips').select('id, application_id').in('application_id', chunk).order('id')
      ),
    ])
    if (beneficiaries.error) throw new Error(beneficiaries.error.message || 'Failed to check SPES beneficiaries.')
    if (deployments.error) throw new Error(deployments.error.message || 'Failed to check GIP deployments.')

    const enrolledForms = new Set(beneficiaries.data.map((row) => row.application_id))
    const deployedApplications = new Set(deployments.data.map((row) => row.application_id))
    const spesEnrolled = new Set(spesRes.data.filter((row) => enrolledForms.has(row.id)).map((row) => row.applicant_id))
    const byId = new Map(applicants.data.map((row) => [row.id, row]))
    const gipIdsByApplicant = new Map<string, string[]>()
    for (const row of gipRes.data) {
      if (row.applicant_id) gipIdsByApplicant.set(row.applicant_id, [...(gipIdsByApplicant.get(row.applicant_id) ?? []), row.id])
    }

    return new Map(
      applicantIds.map((id) => {
        const applicant = byId.get(id)
        const label = [applicant?.first_name, applicant?.surname].filter(Boolean).join(' ') || 'Applicant'
        const gipApplicantIds = gipIdsByApplicant.get(id) ?? []
        let reason: string | null = null
        if (!applicant) reason = 'Applicant record was not found.'
        else if (applicant.profile_id) reason = `${label} is linked to a registered user account and cannot be deleted from the registry.`
        else if (spesEnrolled.has(id)) reason = `${label} is enrolled as a SPES beneficiary and cannot be deleted.`
        else if (tupadEngaged.has(id)) reason = `${label} is part of a TUPAD batch and cannot be deleted.`
        else if (gipApplicantIds.some((gipId) => deployedApplications.has(gipId))) reason = `${label} has a GIP deployment record and cannot be deleted.`
        return [id, { label, reason, gipApplicantIds }]
      }),
    )
  },

  async deleteApplicantRecord(applicantId: string): Promise<void> {
    const check = (await this.checkDeletable([applicantId])).get(applicantId)!
    if (check.reason) throw new Error(check.reason)
    const { label, gipApplicantIds: gipAppIds } = check

    const deleteReferrals = async () => {
      if (gipAppIds.length > 0) {
        const { error } = await supabase.schema('esmdd').from('gip_applicants').delete().in('id', gipAppIds)
        if (error) throw new Error(error.message || 'Failed to remove GIP referral.')
      }
    }

    const deleteMaster = () =>
      supabase.schema('applicants').from('applicants').delete().eq('id', applicantId).select('id')

    // Master row goes first so an RLS denial (0 rows, no error) leaves the referrals untouched
    let { data: deleted, error: delErr } = await deleteMaster()

    // 23503 = foreign key violation: referrals must be removed before the master row
    if (delErr?.code === '23503') {
      await deleteReferrals()
      ;({ data: deleted, error: delErr } = await deleteMaster())
    } else if (!delErr && deleted && deleted.length > 0) {
      // Cross-schema FKs may not cascade; clear any remaining referrals so no orphans stay in ESMDD
      try {
        await deleteReferrals()
      } catch (cleanupErr) {
        console.warn('[applicantEntryService] Applicant deleted but referral cleanup failed:', cleanupErr)
      }
    }

    if (delErr) throw new Error(delErr.message || `Failed to delete ${label}.`)
    if (!deleted || deleted.length === 0) {
      throw new Error(
        'Delete affected 0 rows. Please execute migration 005_applicants_peso_delete_policy.sql in your Supabase SQL Editor to grant DELETE permission on applicants.applicants.'
      )
    }
  },
}
