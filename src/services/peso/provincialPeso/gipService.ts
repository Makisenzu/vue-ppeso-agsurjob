import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabaseClient'
import type { Database } from '@/types/database.types'
import { assertStatusRemarks, normalizeStatusRemarks } from '@/helpers/common/statusRemarksHelper'
import { fetchAllInChunks, fetchAllPages, saveInChunks } from '@/helpers/common/supabasePaging'
import { getOrSetPersistentCache, removePersistentCacheValue } from '@/helpers/common/persistentCache'
import { applicantEntryService } from '@/services/peso/provincialPeso/applicantEntryService'
import type {
  GipInternRecord,
  GipApplicantRecord,
  GipPriorityApplicantRecord,
  GipPriorityScoreRow,
  GenderDataPoint,
  LpiiDataPoint,
  LpiiCategory,
  GipRow,
  GipApplicantRow,
  ApplicantRow,
  GipApplicantInsert,
  GipApplicantUpdate,
  GipApplicantReviewPayload,
  GipInsert,
  GipUpdate,
  GipAppointmentRecord,
  GipRenewAppointmentPayload,
  GipConcludeAppointmentPayload,
  GipApplicantPageQuery,
  GipApplicantSummary,
  GipPriorityPageQuery,
  GipPrioritySummary,
} from '@/types/peso/provincialPeso/gip'
import type {
  ExistingApplicantMatch,
  DuplicateResolutionAction,
} from '@/types/peso/provincialPeso/applicantEntry'
import {
  mapToGipInternRecord,
  mapToGipApplicantRecord,
  mapToGipPriorityApplicantRecord,
  computeLpiiBreakdown,
  applicantLpiiBreakdownFromCounts,
  applicantStatusBreakdownFromCounts,
  parsePeriodDates,
  generateAppointmentCode,
  calculateAppointmentStatus,
  GIP_INTERNS_CACHE_KEY,
  GIP_APPLICANTS_CACHE_KEY,
  GIP_PRIORITY_APPLICANTS_CACHE_KEY,
  GIP_YEARLY_DEMOGRAPHICS_CACHE_KEY,
  GIP_LPII_INTERNS_CACHE_KEY,
  GIP_LPII_APPLICANTS_CACHE_KEY,
  invalidateGipCaches,
  prependGipApplicantToPersistentCache,
} from '@/helpers/peso/provincialPeso/gipHelper'

export {
  GIP_INTERNS_CACHE_KEY,
  GIP_APPLICANTS_CACHE_KEY,
  GIP_PRIORITY_APPLICANTS_CACHE_KEY,
  GIP_YEARLY_DEMOGRAPHICS_CACHE_KEY,
  GIP_LPII_INTERNS_CACHE_KEY,
  GIP_LPII_APPLICANTS_CACHE_KEY,
  invalidateGipCaches,
  prependGipApplicantToPersistentCache,
}
const GIP_CACHE_TTL_MS = 1000 * 60 * 15 // 15 minutes

/** One applicant of the GIP registration form or batch upload */
interface NewGipApplicant {
  surname: string
  firstName: string
  middleName?: string
  suffix?: string
  sex: string
  dateOfBirth?: string
  age?: number | null
  civilStatus?: string
  religion?: string
  tin?: string
  houseStreet?: string
  barangay: string
  municipality: string
  province?: string
  contactNumber?: string
  email?: string
  educationalLevel?: string
  course: string
  yearGraduated?: string
  lpiiTag: LpiiCategory
  batchYear: number
  documentsSubmitted?: string[]
  employmentStatus?: string
  is4ps?: boolean
  hasDisability?: boolean
  skills?: string[]
}

function toNewApplicantRow(applicantData: NewGipApplicant) {
  const addressPayload = {
    house_street: applicantData.houseStreet || 'Purok 1',
    barangay: applicantData.barangay,
    municipality: applicantData.municipality,
    province: applicantData.province || 'Agusan del Sur',
  }

  const educationPayload = [
    {
      level: applicantData.educationalLevel || 'College Graduate',
      course: applicantData.course,
      year_graduated: applicantData.yearGraduated || `${new Date().getFullYear()}`,
    },
  ]

  return {
    surname: applicantData.surname,
    first_name: applicantData.firstName,
    middle_name: applicantData.middleName || null,
    suffix: applicantData.suffix || null,
    sex: applicantData.sex,
    date_of_birth: applicantData.dateOfBirth || '2000-01-01',
    age: applicantData.age || null,
    civil_status: applicantData.civilStatus || 'Single',
    religion: applicantData.religion || 'Roman Catholic',
    tin: applicantData.tin || null,
    address: addressPayload,
    contact_numbers: applicantData.contactNumber ? [applicantData.contactNumber] : [],
    email: applicantData.email || null,
    educational_background: educationPayload,
    is_4ps_beneficiary: applicantData.is4ps || false,
    has_disability: applicantData.hasDisability || false,
    other_skills: applicantData.skills || ['Computer Literacy'],
    employment_status: String(applicantData.employmentStatus || '').toLowerCase().includes('unemployed')
      ? 'Unemployed'
      : 'Employed',
    employment_type: String(applicantData.employmentStatus || '').toLowerCase().includes('self')
      ? 'Self-employed'
      : null,
  }
}

function toNewGipApplication(applicantId: string, applicantData: NewGipApplicant): GipApplicantInsert {
  return {
    applicant_id: applicantId,
    status: 'Pending',
    document_submitted: applicantData.documentsSubmitted || ['NSRP Form 1', 'Resume'],
    remarks: [
      `Batch ${applicantData.batchYear}`,
      `${applicantData.lpiiTag} ECOSYSTEM`,
      `Registered via Provincial PESO GIP Registry`,
    ],
  }
}

interface GipDeployment {
  program: 'PGAS' | 'DOLE'
  assignedOffice: string
  supervisor?: string
  stipend?: string
  period?: string
  status?: string
  remarks?: string
}

function deploymentRemarks(deploymentData: GipDeployment): string {
  const parts = [`[${deploymentData.program}] ${deploymentData.assignedOffice}`]
  if (deploymentData.supervisor) parts.push(`Supervisor: ${deploymentData.supervisor}`)
  if (deploymentData.period) parts.push(`Period: ${deploymentData.period}`)
  if (deploymentData.stipend) parts.push(`Stipend: ${deploymentData.stipend}`)
  if (deploymentData.remarks) parts.push(`Notes: ${deploymentData.remarks}`)
  return parts.join(' | ')
}

function firstAppointment(gipId: string, deploymentData: GipDeployment) {
  const dates = parsePeriodDates(deploymentData.period || '')
  return {
    gip_id: gipId,
    term_number: 1,
    appointment_code: generateAppointmentCode(new Date().getFullYear(), gipId, 1),
    program: deploymentData.program,
    assigned_office: deploymentData.assignedOffice,
    supervisor: deploymentData.supervisor || 'Assigned Coordinator',
    daily_stipend: deploymentData.stipend || (deploymentData.program === 'DOLE' ? '₱475.00 / day' : '₱479.35 / day'),
    start_date: dates.startDate,
    end_date: dates.endDate,
    status: deploymentData.status || 'Active',
  }
}

const deployedStatus = (status?: string) => (status === 'Active' ? 'Approved' : status || 'Approved')

type BarangayRow = {
  name: string
  lpii_tag: string
}

/** Every barangay's LPII tag (paged — the table can exceed one response). */
function fetchBarangayRows() {
  return fetchAllPages<BarangayRow>(() =>
    supabase.schema('public').from('barangays').select('name, lpii_tag').order('id')
  )
}

// Migration 164's functions; not in database.types.ts until `npm run types:gen` runs after it is applied
const gipRpc = (fn: string, args?: Record<string, unknown>) =>
  (supabase as unknown as SupabaseClient).schema('esmdd').rpc(fn, args)

const BARANGAY_TAG_CACHE_KEY = 'reference:gip-barangay-lpii-map'

/** Barangay name (lower-case) → LPII tag, as every GIP mapper looks it up; cached, the list rarely changes */
async function fetchBarangayTagMap(): Promise<Map<string, LpiiCategory>> {
  const entries = await getOrSetPersistentCache(BARANGAY_TAG_CACHE_KEY, GIP_CACHE_TTL_MS, async () => {
    const { data, error } = await fetchBarangayRows()
    if (error) throw new Error(error.message || 'Failed to load barangays.')
    const map = new Map<string, LpiiCategory>()
    for (const b of (data ?? []) as BarangayRow[]) {
      if (b.name && b.lpii_tag) map.set(b.name.trim().toLowerCase(), b.lpii_tag as LpiiCategory)
    }
    return [...map.entries()]
  })
  return new Map(entries)
}

/** A row of esmdd.gip_applicants_page */
type GipApplicantPageDbRow = {
  application: GipApplicantRow
  applicant: ApplicantRow | null
  priority: {
    total: number
    rank: number | null
    status: number
    academic: number
    eligibility: number
    cert: number
    poverty: number
    unemployment: number
  } | null
  is_deployed: boolean
  total_count: number
}

function toGipApplicantRecord(row: GipApplicantPageDbRow, barangayTagMap: Map<string, LpiiCategory>): GipApplicantRecord {
  const record = mapToGipApplicantRecord(row.application, row.applicant, barangayTagMap)
  const s = row.priority
  if (s) {
    record.totalPriorityScore = Number(s.total) || 0
    record.priorityRank = s.rank == null ? null : Number(s.rank)
    record.statusScore = Number(s.status) || 0
    record.academicScore = Number(s.academic) || 0
    record.eligibilityScore = Number(s.eligibility) || 0
    record.certScore = Number(s.cert) || 0
    record.povertyScore = Number(s.poverty) || 0
    record.unemploymentScore = Number(s.unemployment) || 0
  }
  return record
}

/** Registry records by id, chunked so large lists don't overflow the request URL. */
function fetchApplicantsByIds(ids: string[]) {
  return fetchAllInChunks(ids, (chunk) =>
    supabase.schema('applicants').from('applicants').select('*').in('id', chunk).order('id')
  )
}

/**
 * Resilient query helper for esmdd.gip_appointments.
 */
async function fetchGipAppointmentsQuery(): Promise<GipAppointmentRecord[]> {
  try {
    const { data, error } = await fetchAllPages<any>(() =>
      supabase
        .schema('esmdd')
        .from('gip_appointments' as any)
        .select('*')
        .order('term_number', { ascending: false })
        .order('id')
    )

    if (error) {
      console.warn('[gipService] Could not query esmdd.gip_appointments (using fallback):', error.message)
      return []
    }

    return (data || []).map((row: any) => {
      const calc = calculateAppointmentStatus(row.end_date, row.status)
      return {
        id: row.id,
        gipId: row.gip_id,
        termNumber: row.term_number || 1,
        appointmentCode: row.appointment_code,
        program: row.program || 'PGAS',
        assignedOffice: row.assigned_office || 'Provincial PESO / PGAS Office',
        supervisor: row.supervisor || 'Assigned Coordinator',
        dailyStipend: row.daily_stipend || '₱479.35 / day',
        startDate: row.start_date,
        endDate: row.end_date,
        status: calc.status,
        daysRemaining: calc.daysRemaining,
        isExpired: calc.isExpired,
        isExpiringSoon: calc.isExpiringSoon,
        decisionNotes: row.decision_notes,
        decidedBy: row.decided_by,
        decidedAt: row.decided_at,
        createdAt: row.created_at,
      } as GipAppointmentRecord
    })
  } catch (err: any) {
    console.warn('[gipService] Exception querying esmdd.gip_appointments:', err?.message)
    return []
  }
}

/**
 * Resilient query helper for esmdd.gip_applicants: only the applications the given interns point to.
 */
async function fetchGipApplicantsQuery(ids: string[]): Promise<GipApplicantRow[]> {
  if (ids.length === 0) return []
  try {
    const { data, error } = await fetchAllInChunks(ids, (chunk) =>
      supabase.schema('esmdd').from('gip_applicants').select('*').in('id', chunk).order('id')
    )

    if (error) {
      // Schema not exposed or table not yet created in Supabase
      return []
    }
    return (data ?? []) as GipApplicantRow[]
  } catch {
    return []
  }
}

/**
 * Resilient query helper for esmdd.gips.
 */
async function fetchGipsQuery(): Promise<GipRow[]> {
  try {
    const { data, error } = await fetchAllPages(() =>
      supabase
        .schema('esmdd')
        .from('gips')
        .select('*')
        .order('created_at', { ascending: false })
        .order('id')
    )

    if (error) {
      return []
    }
    return (data ?? []) as GipRow[]
  } catch {
    return []
  }
}

export const gipService = {
  /**
   * Fetches all GIP deployment records by joining:
   * 1. esmdd.gips
   * 2. esmdd.gip_applicants
   * 3. applicants.applicants
   * 4. public.barangays (for LPII classification tagging)
   */
  async fetchInterns(forceRefresh = false): Promise<GipInternRecord[]> {
    if (forceRefresh) {
      removePersistentCacheValue(GIP_INTERNS_CACHE_KEY)
    }

    return getOrSetPersistentCache(GIP_INTERNS_CACHE_KEY, GIP_CACHE_TTL_MS, async () => {
      // 1. Fetch GIPs, barangays, and appointments, then only the applications those interns point to
      const [gips, barangaysRes, appointments] = await Promise.all([
        fetchGipsQuery(),
        fetchBarangayRows(),
        fetchGipAppointmentsQuery(),
      ])
      const gipApps = await fetchGipApplicantsQuery(
        [...new Set(gips.map((gip) => gip.application_id).filter((id): id is string => Boolean(id)))]
      )

      const barangays = (barangaysRes.data ?? []) as BarangayRow[]

      // Build Barangay -> LPII tag lookup map
      const barangayTagMap = new Map<string, LpiiCategory>()
      for (const b of barangays) {
        if (b.name && b.lpii_tag) {
          barangayTagMap.set(b.name.trim().toLowerCase(), b.lpii_tag as LpiiCategory)
        }
      }

      // Build map of application_id -> GipApplicantRow
      const appMap = new Map<string, GipApplicantRow>()
      for (const app of gipApps) {
        appMap.set(app.id, app)
      }

      // Build gip_id -> GipAppointmentRecord[] map
      const appointmentsMap = new Map<string, GipAppointmentRecord[]>()
      for (const apt of appointments) {
        if (!appointmentsMap.has(apt.gipId)) {
          appointmentsMap.set(apt.gipId, [])
        }
        appointmentsMap.get(apt.gipId)!.push(apt)
      }

      // If there are no deployed interns in esmdd.gips, return empty list
      if (gips.length === 0) {
        return []
      }

      // Collect all applicant IDs needed for only deployed interns
      const applicantIds = new Set<string>()
      for (const gip of gips) {
        if (gip.application_id) {
          const app = appMap.get(gip.application_id)
          if (app?.applicant_id) applicantIds.add(app.applicant_id)
        }
      }

      // 2. Fetch corresponding applicant profile records
      let applicantsList: ApplicantRow[] = []
      if (applicantIds.size > 0) {
        const { data: applicantsData, error: applicantsError } = await fetchApplicantsByIds(Array.from(applicantIds))

        if (!applicantsError && applicantsData) {
          applicantsList = applicantsData as ApplicantRow[]
        }
      }

      const applicantMap = new Map<string, ApplicantRow>()
      for (const applicant of applicantsList) {
        applicantMap.set(applicant.id, applicant)
        if (applicant.profile_id) {
          applicantMap.set(applicant.profile_id, applicant)
        }
      }

      // 3. Map GIP records strictly from esmdd.gips
      const records: GipInternRecord[] = []

      for (const gip of gips) {
        const app = gip.application_id ? appMap.get(gip.application_id) || null : null
        const applicant = app?.applicant_id ? applicantMap.get(app.applicant_id) || null : null
        records.push(mapToGipInternRecord(gip, app, applicant, barangayTagMap, appointmentsMap))
      }

      return records
    })
  },

  /**
   * One page of GIP applicants, filtered and ordered in the database (esmdd.gip_applicants_page, migration 164).
   * The rows come back whole (application + registry record) for that page only, and are mapped exactly as before.
   */
  async fetchApplicantPage(query: GipApplicantPageQuery): Promise<{ rows: GipApplicantRecord[]; total: number }> {
    const [{ data, error }, barangayTagMap] = await Promise.all([
      gipRpc('gip_applicants_page', {
        p_search: query.search?.trim() || undefined,
        p_status: query.status || undefined,
        p_lpii: query.lpii || undefined,
        p_month: query.month ?? undefined,
        p_year: query.year ?? undefined,
        p_gender: query.gender || undefined,
        p_available_only: query.availableOnly ?? false,
        p_min_score: query.minScore ?? undefined,
        p_sort: query.sort ?? 'created_at',
        p_limit: query.pageSize,
        p_offset: query.pageIndex * query.pageSize,
      }),
      fetchBarangayTagMap(),
    ])
    if (error) throw new Error(error.message || 'Failed to load GIP applicants.')
    const rows = (data ?? []) as GipApplicantPageDbRow[]
    return { rows: rows.map((row) => toGipApplicantRecord(row, barangayTagMap)), total: Number(rows[0]?.total_count ?? 0) }
  },

  /** GIP applicants by application id (or registry applicant id), e.g. a details page opened by URL */
  async fetchApplicantsByIds(ids: string[]): Promise<GipApplicantRecord[]> {
    if (ids.length === 0) return []
    const [{ data, error }, barangayTagMap] = await Promise.all([
      gipRpc('gip_applicants_page', {
        p_ids: ids,
        p_limit: Math.max(ids.length * 2, 1),
        p_offset: 0,
      }),
      fetchBarangayTagMap(),
    ])
    if (error) throw new Error(error.message || 'Failed to load GIP applicants.')
    return ((data ?? []) as GipApplicantPageDbRow[]).map((row) => toGipApplicantRecord(row, barangayTagMap))
  },

  /** The applicants page's status and LPII donuts, batch years and total, counted in the database */
  async fetchApplicantSummary(): Promise<GipApplicantSummary> {
    const { data, error } = await gipRpc('gip_applicants_summary')
    if (error) throw new Error(error.message || 'Failed to load the GIP applicant summary.')
    const summary = (data ?? {}) as {
      total?: number
      status?: Record<string, number>
      lpii?: Parameters<typeof applicantLpiiBreakdownFromCounts>[0]
      years?: number[]
    }
    return {
      total: Number(summary.total ?? 0),
      statusData: applicantStatusBreakdownFromCounts(summary.status ?? {}),
      lpii: applicantLpiiBreakdownFromCounts(summary.lpii ?? {}),
      years: (summary.years ?? []).map(Number).filter((year) => Number.isFinite(year)),
    }
  },

  /** One page of the priority ranking (applicants without an appointment), ranked in the database */
  async fetchPriorityPage(query: GipPriorityPageQuery): Promise<{ rows: GipPriorityApplicantRecord[]; total: number }> {
    const [{ data, error }, barangayTagMap] = await Promise.all([
      gipRpc('gip_priority_page', {
        p_search: query.search?.trim() || undefined,
        p_municipality: query.municipality || undefined,
        p_tier: query.tier || undefined,
        p_limit: query.pageSize,
        p_offset: query.pageIndex * query.pageSize,
      }),
      fetchBarangayTagMap(),
    ])
    if (error) throw new Error(error.message || 'Failed to load the priority ranking.')
    const rows = (data ?? []) as Array<{ score_row: GipPriorityScoreRow; rank: number; total_count: number }>
    return {
      rows: rows.map((row) => mapToGipPriorityApplicantRecord(row.score_row, Number(row.rank), barangayTagMap)),
      total: Number(rows[0]?.total_count ?? 0),
    }
  },

  /** The ranking's totals and municipalities */
  async fetchPrioritySummary(): Promise<GipPrioritySummary> {
    const { data, error } = await gipRpc('gip_priority_summary')
    if (error) throw new Error(error.message || 'Failed to load the priority ranking summary.')
    const summary = (data ?? {}) as Partial<GipPrioritySummary>
    return {
      total: Number(summary.total ?? 0),
      maxScore: Number(summary.maxScore ?? 0),
      avgScore: Number(summary.avgScore ?? 0),
      highCount: Number(summary.highCount ?? 0),
      municipalities: summary.municipalities ?? [],
    }
  },

  /**
   * Yearly interns (PGAS / DOLE) and applicants by sex for the dashboard charts.
   */
  async fetchYearlyDemographics(forceRefresh = false): Promise<{
    pgas: GenderDataPoint[]
    dole: GenderDataPoint[]
    applicants: GenderDataPoint[]
  }> {
    if (forceRefresh) {
      removePersistentCacheValue(GIP_YEARLY_DEMOGRAPHICS_CACHE_KEY)
    }

    // Counted in the database (migration 111) instead of downloading every intern and applicant
    return getOrSetPersistentCache(GIP_YEARLY_DEMOGRAPHICS_CACHE_KEY, GIP_CACHE_TTL_MS, async () => {
      const { data, error } = await (supabase as unknown as SupabaseClient)
        .schema('esmdd')
        .rpc('gip_yearly_demographics')
      if (error) throw new Error(error.message || 'Failed to load the GIP charts.')
      return data as { pgas: GenderDataPoint[]; dole: GenderDataPoint[]; applicants: GenderDataPoint[] }
    })
  },

  /**
   * Computes LPII ecosystem distribution from live database intern records.
   */
  async fetchLpiiData(forceRefresh = false): Promise<{
    pgas: LpiiDataPoint[]
    dole: LpiiDataPoint[]
  }> {
    if (forceRefresh) {
      removePersistentCacheValue(GIP_LPII_INTERNS_CACHE_KEY)
    }

    return getOrSetPersistentCache(GIP_LPII_INTERNS_CACHE_KEY, GIP_CACHE_TTL_MS, async () => {
      const records = await this.fetchInterns(forceRefresh)
      return computeLpiiBreakdown(records)
    })
  },

  /**
   * Creates a new GIP application record in esmdd.gip_applicants.
   */
  async createGipApplicant(payload: GipApplicantInsert): Promise<GipApplicantRow> {
    try {
      const { data, error } = await supabase
        .schema('esmdd')
        .from('gip_applicants')
        .insert(payload)
        .select()
        .single()

      if (error) throw error
      invalidateGipCaches({ applicants: true })
      return data as GipApplicantRow
    } catch (err: any) {
      // Fallback if esmdd schema is not exposed
      const { data, error } = await (supabase.from('gip_applicants' as any) as any)
        .insert(payload)
        .select()
        .single()

      if (error) throw new Error(error.message || 'Failed to create GIP application.')
      invalidateGipCaches({ applicants: true })
      return data as GipApplicantRow
    }
  },

  /**
   * Creates a new deployed GIP record in esmdd.gips.
   */
  async createGip(payload: GipInsert): Promise<GipRow> {
    try {
      const { data, error } = await supabase
        .schema('esmdd')
        .from('gips')
        .insert(payload)
        .select()
        .single()

      if (error) throw error
      invalidateGipCaches({ interns: true })
      return data as GipRow
    } catch (err: any) {
      const { data, error } = await (supabase.from('gips' as any) as any)
        .insert(payload)
        .select()
        .single()

      if (error) throw new Error(error.message || 'Failed to create GIP record.')
      invalidateGipCaches({ interns: true })
      return data as GipRow
    }
  },

  /**
   * Updates an existing GIP deployment record in esmdd.gips.
   */
  async updateGip(id: string, payload: GipUpdate): Promise<GipRow> {
    try {
      const { data, error } = await supabase
        .schema('esmdd')
        .from('gips')
        .update(payload)
        .eq('id', id)
        .select()
        .single()

      if (error) throw error
      invalidateGipCaches({ interns: true })
      return data as GipRow
    } catch (err: any) {
      const { data, error } = await (supabase.from('gips' as any) as any)
        .update(payload)
        .eq('id', id)
        .select()
        .single()

      if (error) throw new Error(error.message || 'Failed to update GIP record.')
      invalidateGipCaches({ interns: true })
      return data as GipRow
    }
  },

  /**
   * Updates an existing GIP application in esmdd.gip_applicants.
   */
  async updateGipApplicant(id: string, payload: GipApplicantUpdate): Promise<GipApplicantRow> {
    try {
      const { data, error } = await supabase
        .schema('esmdd')
        .from('gip_applicants')
        .update(payload)
        .eq('id', id)
        .select()
        .single()

      if (error) throw error
      invalidateGipCaches({ applicants: true })
      return data as GipApplicantRow
    } catch (err: any) {
      const { data, error } = await (supabase.from('gip_applicants' as any) as any)
        .update(payload)
        .eq('id', id)
        .select()
        .single()

      if (error) throw new Error(error.message || 'Failed to update GIP application.')
      invalidateGipCaches({ applicants: true })
      return data as GipApplicantRow
    }
  },

  /**
   * Updates a GIP applicant's status and submitted documents.
   * Documents are written to both esmdd.gip_applicants and applicants.applicants because
   * the registry displays the applicant's own checklist first.
   */
  async updateGipApplicantReview(payload: GipApplicantReviewPayload): Promise<void> {
    const allowedStatuses = ['Pending', 'Approved', 'Rejected']
    if (!allowedStatuses.includes(payload.status)) {
      throw new Error(`Invalid GIP applicant status: ${payload.status}`)
    }

    const { data: current, error: fetchErr } = await supabase
      .schema('esmdd')
      .from('gip_applicants')
      .select('id, status')
      .eq('id', payload.applicationId)
      .maybeSingle()

    if (fetchErr) throw new Error(fetchErr.message || 'Failed to load GIP application.')
    if (!current) throw new Error('GIP application record not found.')

    const isHired = ['hired', 'deployed'].includes((current.status || '').trim().toLowerCase())
    if (isHired && current.status !== payload.status) {
      throw new Error('Hired applicants are managed through their GIP deployment; their status cannot be changed here.')
    }

    if (!isHired) assertStatusRemarks(payload.status, payload.remarks)
    const isApproved = !isHired && payload.status === 'Approved'
    if (isApproved && !payload.orientationAt) {
      throw new Error('Set the orientation date and time when approving.')
    }

    const documents = Array.from(new Set(payload.documentsSubmitted.map((d) => d.trim()).filter(Boolean)))
    const now = new Date().toISOString()
    // status_remarks (055) and orientation_* (066) are not in database.types.ts until `npm run types:gen`
    const applicationUpdate = {
      status: isHired ? current.status : payload.status,
      document_submitted: documents.length > 0 ? documents : null,
      updated_at: now,
      ...(isHired ? {} : { status_remarks: normalizeStatusRemarks(payload.remarks) }),
      // The schedule only belongs to an approval; any other status clears it
      ...(isHired
        ? {}
        : {
            orientation_at: isApproved ? payload.orientationAt : null,
            orientation_note: isApproved ? normalizeStatusRemarks(payload.orientationNote) : null,
          }),
    } as Database['esmdd']['Tables']['gip_applicants']['Update']

    const { data: updatedApp, error: appErr } = await supabase
      .schema('esmdd')
      .from('gip_applicants')
      .update(applicationUpdate)
      .eq('id', payload.applicationId)
      .select('id')

    if (appErr) throw new Error(appErr.message || 'Failed to update GIP application.')
    if (!updatedApp || updatedApp.length === 0) {
      throw new Error('Update affected 0 rows. You may not have permission to edit GIP applications.')
    }
    invalidateGipCaches({ applicants: true })

    if (payload.applicantId) {
      const { data: updatedApplicant, error: applicantErr } = await supabase
        .schema('applicants')
        .from('applicants')
        .update({
          documents_submitted: documents.length > 0 ? documents : null,
          updated_at: now,
        })
        .eq('id', payload.applicantId)
        .select('id')

      if (applicantErr) {
        throw new Error(applicantErr.message || 'GIP status saved, but the applicant documents could not be updated.')
      }
      if (!updatedApplicant || updatedApplicant.length === 0) {
        throw new Error(
          'GIP status saved, but the applicant documents were not updated. Please execute migration 004_applicants_peso_policy.sql to grant UPDATE permission on applicants.applicants.'
        )
      }
      invalidateGipCaches({ applicants: true })
    }
  },

  /**
   * Creates a full applicant record in applicants.applicants and registers it in esmdd.gip_applicants.
   */
  async createSingleApplicantWithGipApplication(applicantData: NewGipApplicant): Promise<{ applicantId: string; applicationId: string }> {
    const { data: applicant, error: applicantError } = await supabase
      .schema('applicants')
      .from('applicants')
      .insert(toNewApplicantRow(applicantData) as any)
      .select()
      .single()

    if (applicantError) {
      throw new Error(applicantError.message || 'Failed to create applicant master profile.')
    }

    const gipApp = await this.createGipApplicant(toNewGipApplication((applicant as any).id, applicantData))

    invalidateGipCaches({ applicants: true })

    return {
      applicantId: (applicant as any).id,
      applicationId: gipApp.id,
    }
  },

  /**
   * Batch creates applicant records and links them to esmdd.gip_applicants.
   * If a candidate is flagged as an existing duplicate and marked with 'link_program',
   * the applicant's record is linked to GIP instead of creating a redundant master record.
   */
  async batchCreateGipApplicants(
    applicantsList: Array<{
      surname: string
      firstName: string
      middleName?: string
      suffix?: string
      sex: string
      dateOfBirth?: string
      age?: number | null
      civilStatus?: string
      religion?: string
      tin?: string
      houseStreet?: string
      barangay: string
      municipality: string
      province?: string
      contactNumber?: string
      email?: string
      educationalLevel?: string
      course: string
      yearGraduated?: string
      lpiiTag: LpiiCategory
      batchYear: number
      documentsSubmitted?: string[]
      employmentStatus?: string
      is4ps?: boolean
      hasDisability?: boolean
      skills?: string[]
      existingMatch?: ExistingApplicantMatch | null
      resolutionAction?: DuplicateResolutionAction
      selectedProgram?: string
    }>
  ): Promise<{ total: number; successCount: number; errors: string[] }> {
    let successCount = 0
    const errors: string[] = []

    const failures: { row: number; message: string }[] = []
    const fail = (index: number, message: string) => {
      const { firstName, surname } = applicantsList[index]
      failures.push({ row: index, message: `Row ${index + 1} (${firstName} ${surname}): ${message}` })
    }
    const messageOf = (error: unknown, fallback: string) => (error as Error | null)?.message || fallback
    const isLinked = (item: (typeof applicantsList)[number]) =>
      item.resolutionAction === 'link_program' && Boolean(item.existingMatch?.existingApplicant?.id)

    const rows = applicantsList.map((item, index) => ({ item, index })).filter(({ item }) => item.resolutionAction !== 'skip')

    // 1. People already in the registry: each goes through its own referral steps
    for (const { item, index } of rows.filter(({ item }) => isLinked(item))) {
      try {
        await applicantEntryService.linkApplicantToProgram(item.existingMatch!.existingApplicant.id, item.selectedProgram || 'GIP')
        successCount++
      } catch (error: unknown) {
        fail(index, `Linking failed - ${messageOf(error, 'Error')}`)
      }
    }

    // 2. New people: the records together, then their GIP applications together
    const created: { index: number; applicantId: string }[] = []
    await saveInChunks(
      rows.filter(({ item }) => !isLinked(item)).map((row) => ({ ...row, applicantId: crypto.randomUUID() })),
      async (chunk) => {
        const { error } = await supabase
          .schema('applicants')
          .from('applicants')
          .insert(chunk.map(({ item, applicantId }) => ({ id: applicantId, ...toNewApplicantRow(item) })) as any)
        if (error) throw error
        created.push(...chunk)
      },
      async ({ item }) => {
        await this.createSingleApplicantWithGipApplication(item)
        successCount++
      },
      ({ index }, error) => fail(index, messageOf(error, 'Failed to insert')),
    )
    await saveInChunks(
      created,
      async (chunk) => {
        const { error } = await supabase
          .schema('esmdd')
          .from('gip_applicants')
          .insert(chunk.map(({ index, applicantId }) => toNewGipApplication(applicantId, applicantsList[index])))
        if (error) throw error
        successCount += chunk.length
      },
      async ({ index, applicantId }) => {
        await this.createGipApplicant(toNewGipApplication(applicantId, applicantsList[index]))
        successCount++
      },
      ({ index }, error) => fail(index, messageOf(error, 'Failed to insert')),
    )
    errors.push(...failures.sort((a, b) => a.row - b.row).map((failure) => failure.message))

    if (successCount > 0) {
      invalidateGipCaches({ applicants: true })
    }

    return {
      total: applicantsList.length,
      successCount,
      errors,
    }
  },

  /**
   * Deploys an applicant as a GIP intern by creating a record in esmdd.gips
   * and updating the application status in esmdd.gip_applicants.
   */
  async deployGipIntern(deploymentData: {
    applicationId: string
    program: 'PGAS' | 'DOLE'
    assignedOffice: string
    supervisor?: string
    stipend?: string
    period?: string
    status?: string
    remarks?: string
  }): Promise<GipRow> {
    const gip = await this.createGip({
      application_id: deploymentData.applicationId,
      status: deploymentData.status || 'Active',
      remarks: deploymentRemarks(deploymentData),
    })

    // Create initial Term 1 appointment
    try {
      await (supabase.schema('esmdd').from('gip_appointments' as any) as any).insert(firstAppointment(gip.id, deploymentData))
    } catch (apptErr) {
      console.warn('[gipService] Could not insert initial appointment row:', apptErr)
    }

    try {
      await this.updateGipApplicant(deploymentData.applicationId, {
        status: deployedStatus(deploymentData.status),
      })
    } catch (err) {
      console.warn('[gipService] Could not update applicant status:', err)
    }

    invalidateGipCaches({ all: true })

    return gip
  },

  /**
   * Provincial PESO: keeps an intern's current appointment term in step with an edit of their deployment
   * (program/fund, office, supervisor, stipend, and the dates when the period was changed). The appointment row
   * is what the Appointment Record, accomplishment forms and renewals read.
   */
  async updateAppointmentTerm(
    appointmentId: string,
    term: { program: 'PGAS' | 'DOLE'; assignedOffice: string; supervisor?: string; stipend?: string; period?: string },
  ): Promise<void> {
    const update: Record<string, unknown> = {
      program: term.program,
      assigned_office: term.assignedOffice,
      supervisor: term.supervisor || 'Assigned Coordinator',
      daily_stipend: term.stipend || (term.program === 'DOLE' ? '₱475.00 / day' : '₱479.35 / day'),
      updated_at: new Date().toISOString(),
    }
    if (term.period) {
      const dates = parsePeriodDates(term.period)
      update.start_date = dates.startDate
      update.end_date = dates.endDate
    }
    const { data, error } = await (supabase.schema('esmdd').from('gip_appointments' as any) as any)
      .update(update)
      .eq('id', appointmentId)
      .select('id')
    if (error) throw new Error(error.message || 'Could not update the appointment term.')
    // RLS hides a blocked update as "0 rows", not an error
    if (!data || data.length === 0) {
      throw new Error('The deployment was saved, but its appointment term could not be updated. Please try again.')
    }
    invalidateGipCaches({ all: true })
  },

  /**
   * Bulk deploys multiple applicants as GIP interns using shared deployment parameters.
   * Applicants that already have a deployment record in esmdd.gips are skipped.
   */
  async bulkDeployGipInterns(
    applicationIds: string[],
    deploymentData: {
      program: 'PGAS' | 'DOLE'
      assignedOffice: string
      supervisor?: string
      stipend?: string
      period?: string
      status?: string
      remarks?: string
    }
  ): Promise<{ successCount: number; skippedCount: number; failedCount: number; errors: string[]; deployedIds: string[] }> {
    let successCount = 0
    const deployedIds: string[] = []
    let failedCount = 0
    const errors: string[] = []

    const { data: existing, error: existingErr } = await fetchAllInChunks(applicationIds, (chunk) =>
      supabase.schema('esmdd').from('gips').select('application_id').in('application_id', chunk).order('id')
    )

    if (existingErr) {
      throw new Error(existingErr.message || 'Could not verify existing GIP deployments.')
    }

    const alreadyDeployed = new Set((existing ?? []).map((row) => row.application_id))
    const toDeploy = applicationIds.filter((id) => !alreadyDeployed.has(id))

    await saveInChunks(
      toDeploy,
      async (chunk) => {
        const { data: gips, error } = await supabase
          .schema('esmdd')
          .from('gips')
          .insert(
            chunk.map((applicationId) => ({
              application_id: applicationId,
              status: deploymentData.status || 'Active',
              remarks: deploymentRemarks(deploymentData),
            })),
          )
          .select('id')
        if (error) throw error
        deployedIds.push(...gips.map((gip) => gip.id))
        successCount += gips.length

        // The deployments are saved: a failure from here on is logged, as for a single deployment
        const appointments = () => supabase.schema('esmdd').from('gip_appointments' as any) as any
        await saveInChunks(
          gips.map((gip) => firstAppointment(gip.id, deploymentData)),
          async (rows) => {
            const { error: apptErr } = await appointments().insert(rows)
            if (apptErr) throw apptErr
          },
          async (row) => {
            const { error: apptErr } = await appointments().insert(row)
            if (apptErr) throw apptErr
          },
          (_, apptErr) => console.warn('[gipService] Could not insert initial appointment row:', apptErr),
        )
        await saveInChunks(
          chunk,
          async (ids) => {
            const { error: statusErr } = await supabase
              .schema('esmdd')
              .from('gip_applicants')
              .update({ status: deployedStatus(deploymentData.status) })
              .in('id', ids)
            if (statusErr) throw statusErr
          },
          async (id) => {
            await gipService.updateGipApplicant(id, { status: deployedStatus(deploymentData.status) })
          },
          (_, statusErr) => console.warn('[gipService] Could not update applicant status:', statusErr),
        )
      },
      async (applicationId) => {
        const gip = await gipService.deployGipIntern({ ...deploymentData, applicationId })
        deployedIds.push(gip.id)
        successCount++
      },
      (applicationId, err) => {
        failedCount++
        errors.push((err as Error | null)?.message || `Failed to deploy applicant ID ${applicationId}`)
      },
    )

    invalidateGipCaches({ all: true })
    return { successCount, skippedCount: applicationIds.length - toDeploy.length, failedCount, errors, deployedIds }
  },

  /**
   * Provincial PESO: Renews a GIP intern's appointment for another term.
   */
  async renewAppointment(payload: GipRenewAppointmentPayload): Promise<void> {
    const { data: authData } = await supabase.auth.getUser()
    const userId = authData?.user?.id || null

    // 1. Mark previous appointment as Renewed if valid
    if (payload.currentAppointmentId && !payload.currentAppointmentId.startsWith('synthetic-')) {
      try {
        await (supabase.schema('esmdd').from('gip_appointments' as any) as any)
          .update({
            status: 'Renewed',
            decision_notes: `Renewed to Term #${payload.nextTermNumber}. Notes: ${payload.remarks || 'None'}`,
            decided_by: userId,
            decided_at: new Date().toISOString(),
          })
          .eq('id', payload.currentAppointmentId)
      } catch (err: any) {
        console.warn('[gipService] Could not update previous appointment:', err.message)
      }
    }

    // 2. Insert new appointment term
    const appointmentCode = generateAppointmentCode(
      new Date(payload.startDate).getFullYear() || new Date().getFullYear(),
      payload.gipId,
      payload.nextTermNumber,
    )

    try {
      await (supabase.schema('esmdd').from('gip_appointments' as any) as any).insert({
        gip_id: payload.gipId,
        term_number: payload.nextTermNumber,
        appointment_code: appointmentCode,
        program: payload.program,
        assigned_office: payload.assignedOffice,
        supervisor: payload.supervisor || 'Assigned Coordinator',
        daily_stipend: payload.stipend,
        start_date: payload.startDate,
        end_date: payload.endDate,
        status: 'Active',
        decision_notes: payload.remarks || null,
        decided_by: userId,
        decided_at: new Date().toISOString(),
      })
    } catch (err: any) {
      console.warn('[gipService] Could not insert renewed appointment record:', err.message)
    }

    // 3. Update master gips table status & remarks
    const parts = [`[${payload.program}] ${payload.assignedOffice}`]
    if (payload.supervisor) parts.push(`Supervisor: ${payload.supervisor}`)
    parts.push(`Period: ${payload.startDate} to ${payload.endDate}`)
    parts.push(`Stipend: ${payload.stipend}`)
    parts.push(`Term: #${payload.nextTermNumber}`)
    if (payload.remarks) parts.push(`Notes: ${payload.remarks}`)
    const fullRemarks = parts.join(' | ')

    await this.updateGip(payload.gipId, {
      status: 'Active',
      remarks: fullRemarks,
    })

    invalidateGipCaches({ all: true })
  },

  /**
   * Provincial PESO: Concludes an intern's appointment (Completed, Hired, Terminated).
   */
  async concludeAppointment(payload: GipConcludeAppointmentPayload): Promise<void> {
    const { data: authData } = await supabase.auth.getUser()
    const userId = authData?.user?.id || null

    if (payload.appointmentId && !payload.appointmentId.startsWith('synthetic-')) {
      try {
        await (supabase.schema('esmdd').from('gip_appointments' as any) as any)
          .update({
            status: payload.action,
            decision_notes: payload.remarks || null,
            decided_by: userId,
            decided_at: new Date().toISOString(),
          })
          .eq('id', payload.appointmentId)
      } catch (err: any) {
        console.warn('[gipService] Could not update appointment status on conclude:', err.message)
      }
    }

    // Update master GIP record
    await this.updateGip(payload.gipId, {
      status: payload.action,
    })

    invalidateGipCaches({ all: true })
  },

  /**
   * Provincial PESO: Manually removes an applicant from esmdd.gip_applicants.
   * Business Policy:
   * 1. Disallows removal if the applicant already has deployment records in esmdd.gips.
   * 2. Deletes from esmdd.gip_applicants.
   * 3. Synchronizes master applicants.applicants by removing 'GIP' from referred_programs (if present).
   */
  async deleteGipApplicant(applicationId: string): Promise<void> {
    // 1. Fetch GIP application details to retrieve applicant_id
    const { data: gipApp, error: fetchErr } = await supabase
      .schema('esmdd')
      .from('gip_applicants')
      .select('id, applicant_id, status')
      .eq('id', applicationId)
      .maybeSingle()

    if (fetchErr || !gipApp) {
      throw new Error('GIP application record not found.')
    }

    // 2. Check for deployment in esmdd.gips
    const { data: deployments, error: depErr } = await supabase
      .schema('esmdd')
      .from('gips')
      .select('id')
      .eq('application_id', applicationId)

    if (depErr) {
      console.warn('[gipService] Could not check deployments before deletion:', depErr.message)
    }

    if (deployments && deployments.length > 0) {
      throw new Error(
        'Cannot remove applicant: This applicant already has a deployment record in GIP.'
      )
    }

    // 3. Delete from esmdd.gip_applicants
    const { error: delErr } = await supabase
      .schema('esmdd')
      .from('gip_applicants')
      .delete()
      .eq('id', applicationId)

    if (delErr) {
      throw new Error(delErr.message || 'Failed to remove applicant from GIP registry.')
    }

    // 4. Also clean up referred_programs in applicants.applicants if linked
    if (gipApp.applicant_id) {
      try {
        const { data: masterApp } = await supabase
          .schema('applicants')
          .from('applicants')
          .select('referred_programs')
          .eq('id', gipApp.applicant_id)
          .maybeSingle()

        if (masterApp && masterApp.referred_programs) {
          const currentProgs = (masterApp.referred_programs as string[]) || []
          const filteredProgs = currentProgs.filter((p) => !p.trim().toUpperCase().includes('GIP'))

          await supabase
            .schema('applicants')
            .from('applicants')
            .update({
              referred_programs: filteredProgs.length > 0 ? filteredProgs : null,
              updated_at: new Date().toISOString(),
            })
            .eq('id', gipApp.applicant_id)
        }
      } catch (masterErr) {
        console.warn('[gipService] Non-blocking master applicant referral update error:', masterErr)
      }
    }

    // 5. Invalidate GIP caches
    invalidateGipCaches({ applicants: true })
  },

  /**
   * Bulk remove multiple applicants from GIP registry.
   */
  async bulkDeleteGipApplicants(
    applicationIds: string[]
  ): Promise<{ successCount: number; failedCount: number; errors: string[] }> {
    let successCount = 0
    let failedCount = 0
    const errors: string[] = []

    const [applications, deployments] = await Promise.all([
      fetchAllInChunks(applicationIds, (chunk) =>
        supabase.schema('esmdd').from('gip_applicants').select('id, applicant_id').in('id', chunk).order('id')
      ),
      fetchAllInChunks(applicationIds, (chunk) =>
        supabase.schema('esmdd').from('gips').select('id, application_id').in('application_id', chunk).order('id')
      ),
    ])
    if (applications.error) throw new Error(applications.error.message || 'Failed to load the GIP applications.')
    if (deployments.error) throw new Error(deployments.error.message || 'Failed to check GIP deployments.')

    const applicantIdOf = new Map(applications.data.map((row) => [row.id, row.applicant_id]))
    const deployed = new Set(deployments.data.map((row) => row.application_id))
    const removable = applicationIds.filter((id) => {
      if (applicantIdOf.has(id) && !deployed.has(id)) return true
      failedCount++
      errors.push(
        deployed.has(id)
          ? 'Cannot remove applicant: This applicant already has a deployment record in GIP.'
          : 'GIP application record not found.',
      )
      return false
    })

    const removedTogether: string[] = []
    await saveInChunks(
      removable,
      async (chunk) => {
        const { error } = await supabase.schema('esmdd').from('gip_applicants').delete().in('id', chunk)
        if (error) throw error
        removedTogether.push(...chunk)
        successCount += chunk.length
      },
      async (id) => {
        await gipService.deleteGipApplicant(id)
        successCount++
      },
      (id, err) => {
        failedCount++
        errors.push((err as Error | null)?.message || `Failed to remove applicant ID ${id}`)
      },
    )

    try {
      await applicantEntryService.untickProgram(
        removedTogether.map((id) => applicantIdOf.get(id)).filter((id): id is string => Boolean(id)),
        (program) => program.trim().toUpperCase().includes('GIP'),
        null,
      )
    } catch (masterErr) {
      console.warn('[gipService] Non-blocking master applicant referral update error:', masterErr)
    }

    invalidateGipCaches({ applicants: true })
    return { successCount, failedCount, errors }
  },

  /**
   * Delete a GIP intern deployment record and associated appointments.
   */
  async deleteGipIntern(internId: string): Promise<void> {
    if (!internId) throw new Error('Intern ID is required.')

    // 1. Delete associated appointments from esmdd.gip_appointments
    const { error: apptErr } = await supabase
      .schema('esmdd')
      .from('gip_appointments' as any)
      .delete()
      .eq('gip_id', internId)

    if (apptErr) {
      console.warn('[gipService] Could not delete appointments for intern:', apptErr.message)
    }

    // 2. Delete deployment from esmdd.gips
    const { error: gipErr } = await supabase
      .schema('esmdd')
      .from('gips')
      .delete()
      .eq('id', internId)

    if (gipErr) {
      throw new Error(gipErr.message || 'Failed to delete GIP intern deployment record.')
    }

    // 3. Invalidate GIP caches
    invalidateGipCaches({ interns: true })
  },

  /**
   * Bulk delete multiple GIP intern deployment records and associated appointments.
   */
  async bulkDeleteGipInterns(
    internIds: string[]
  ): Promise<{ successCount: number; failedCount: number; errors: string[] }> {
    let successCount = 0
    let failedCount = 0
    const errors: string[] = []

    await saveInChunks(
      internIds,
      async (chunk) => {
        const { error: apptErr } = await supabase
          .schema('esmdd')
          .from('gip_appointments' as any)
          .delete()
          .in('gip_id', chunk)
        if (apptErr) console.warn('[gipService] Could not delete appointments for interns:', apptErr.message)

        const { error } = await supabase.schema('esmdd').from('gips').delete().in('id', chunk)
        if (error) throw error
        successCount += chunk.length
      },
      async (id) => {
        await gipService.deleteGipIntern(id)
        successCount++
      },
      (id, err) => {
        failedCount++
        errors.push((err as Error | null)?.message || `Failed to delete intern ID ${id}`)
      },
    )

    invalidateGipCaches({ interns: true })
    return { successCount, failedCount, errors }
  },
}

