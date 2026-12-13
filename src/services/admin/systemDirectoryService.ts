import { supabase } from '@/lib/supabaseClient'
import { getOrSetPersistentCache, removePersistentCacheValue } from '@/helpers/common/persistentCache'
import { mediaService } from '@/services/common/mediaService'
import { fetchAllPages } from '@/helpers/common/supabasePaging'
import type { Database } from '@/types/database.types'
import { assertStatusRemarks, normalizeStatusRemarks } from '@/helpers/common/statusRemarksHelper'
import type {
  DirectoryLocation,
  DirectoryPageDbRow,
  DirectoryPageQuery,
  DirectoryProfileRow,
  CompanyRow,
  ApplicantRow,
  SubmittedDocument,
} from '@/types/admin/systemDirectory'

function normalizeProfileStatus(status: string): Database['core']['Enums']['status_type'] {
  return status as Database['core']['Enums']['status_type']
}

function normalizeRequirementStatus(status: string): Database['public']['Enums']['status_type'] {
  return status === 'inactive'
    ? 'closed'
    : (status as Database['public']['Enums']['status_type'])
}

const SYSTEM_DIRECTORY_CACHE_KEY = 'admin:system-directory:records'
const SYSTEM_DIRECTORY_LOCATIONS_CACHE_KEY = 'admin:system-directory:locations'
const SYSTEM_DIRECTORY_CACHE_TTL_MS = 1000 * 60 * 15

// Related tables are optional enrichment: a failed read leaves those details blank
// instead of failing the whole directory, but is logged so it isn't silent.
async function readOptional(label: string, buildQuery: Parameters<typeof fetchAllPages>[0]): Promise<{ data: any[] }> {
  try {
    const { data, error } = await fetchAllPages(buildQuery)
    if (error) {
      console.warn(`System directory: failed to load ${label}`, error)
      return { data: [] }
    }
    return { data }
  } catch (error) {
    console.warn(`System directory: failed to load ${label}`, error)
    return { data: [] }
  }
}

export const systemDirectoryService = {
  // Fast, instant URL generator for initial table rendering
  getQuickPublicUrl(filePath: string | null | undefined): string | null {
    if (!filePath) return null
    if (filePath.startsWith('http://') || filePath.startsWith('https://')) return filePath
    return mediaService.getPublicUrl(filePath, 'documents') || mediaService.getPublicUrl(filePath, 'media') || null
  },

  // On-demand resolver for when viewing/opening actual files
  async getDocumentViewUrl(filePath: string | null | undefined): Promise<string | null> {
    if (!filePath) return null
    if (filePath.startsWith('http://') || filePath.startsWith('https://')) return filePath

    const cleanPath = filePath.replace(/^(documents|media)\//, '').replace(/^\/+/, '')

    // 1. Try 'documents' bucket signed URL first
    try {
      const { data, error } = await supabase.storage
        .from('documents')
        .createSignedUrl(cleanPath, 3600)

      if (!error && data?.signedUrl) {
        return data.signedUrl
      }
    } catch {
      // Fallback
    }

    // 2. Try 'media' bucket signed URL next
    try {
      const { data, error } = await supabase.storage
        .from('media')
        .createSignedUrl(cleanPath, 3600)

      if (!error && data?.signedUrl) {
        return data.signedUrl
      }
    } catch {
      // Fallback
    }

    return mediaService.getPublicUrl(filePath, 'documents') || mediaService.getPublicUrl(filePath, 'media')
  },

  /**
   * One page of the directory: filters, sort and paging run in the database (core.admin_directory_page,
   * migration 162); the related records are then read for just the accounts on the page.
   */
  async fetchDirectoryPage(query: DirectoryPageQuery): Promise<{ rows: DirectoryProfileRow[]; total: number }> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase.schema('core') as any).rpc('admin_directory_page', {
      p_search: query.search || null,
      p_region: query.region || null,
      p_province: query.province || null,
      p_geographic: query.geographic || null,
      p_barangay: query.barangay || null,
      p_status: query.status || null,
      p_has_documents: query.hasDocuments,
      p_sort: query.sort,
      p_desc: query.desc,
      p_limit: query.pageSize,
      p_offset: query.pageIndex * query.pageSize,
    })
    if (error) throw new Error(error.message || 'Failed to fetch directory profiles')

    const rows = (data ?? []) as DirectoryPageDbRow[]
    return {
      rows: await this.assembleDirectoryRecords(rows),
      total: Number(rows[0]?.total_count ?? 0),
    }
  },

  /** One account of the directory (the details page opened by its URL) */
  async fetchDirectoryRecordById(profileId: string): Promise<DirectoryProfileRow | null> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase.schema('core') as any).rpc('admin_directory_page', {
      p_profile_id: profileId,
      p_limit: 1,
    })
    if (error) throw new Error(error.message || 'Failed to fetch the directory record')
    const [record] = await this.assembleDirectoryRecords((data ?? []) as DirectoryPageDbRow[])
    return record ?? null
  },

  /** The places directory accounts are in, for the location filters (core.admin_directory_locations) */
  async fetchDirectoryLocations(): Promise<DirectoryLocation[]> {
    return getOrSetPersistentCache(SYSTEM_DIRECTORY_LOCATIONS_CACHE_KEY, SYSTEM_DIRECTORY_CACHE_TTL_MS, async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase.schema('core') as any).rpc('admin_directory_locations')
      if (error) throw new Error(error.message || 'Failed to load the directory locations')
      return (data ?? []) as DirectoryLocation[]
    })
  },

  /** Joins the page's profiles with their company / applicant record, documents and picture */
  async assembleDirectoryRecords(pageRows: DirectoryPageDbRow[]): Promise<DirectoryProfileRow[]> {
    if (pageRows.length === 0) return []
    const profiles = pageRows.map((row) => row.profile)
    const ids = profiles.map((p) => p.id)

    // 1. Who belongs to which company (owners, then members)
    const [ownedRes, membersRes] = await Promise.all([
      readOptional('companies', () => supabase.schema('employers').from('companies').select('*').in('profile_id', ids).order('id')),
      readOptional('company members', () => supabase.schema('employers').from('company_members').select('profile_id, company_id').in('profile_id', ids).order('id')),
    ])
    const ownedIds = new Set(ownedRes.data.map((c: any) => c.id))
    const memberCompanyIds = [...new Set(membersRes.data.map((m: any) => m.company_id).filter((id: any) => id != null && !ownedIds.has(id)))]
    const memberCompaniesRes = memberCompanyIds.length
      ? await readOptional('member companies', () => supabase.schema('employers').from('companies').select('*').in('id', memberCompanyIds).order('id'))
      : { data: [] }
    const companyIds = [...ownedIds, ...memberCompanyIds]

    // 2. Everything else, for these accounts only
    const [templatesRes, applicantsRes, appReqsRes, appMediaRes, empReqsRes, empFilesByProfileRes, profileMediaRes] = await Promise.all([
      readOptional('requirement templates', () => supabase.schema('public').from('requirement_templates').select('id, name').order('id')),
      readOptional('applicants', () => supabase.schema('applicants').from('applicants').select('*').in('profile_id', ids).order('id')),
      readOptional('applicant requirements', () => supabase.schema('applicants').from('applicant_requirements').select('*').in('profile_id', ids).order('id')),
      readOptional('applicant documents', () => supabase.schema('applicants').from('applicant_requirement_media').select('*').in('profiles_id', ids).order('id')),
      companyIds.length
        ? readOptional('employer requirements', () => supabase.schema('employers').from('employer_requirements').select('*').in('employer_id', companyIds).order('id'))
        : Promise.resolve({ data: [] as any[] }),
      readOptional('employer documents', () => supabase.schema('employers').from('employer_requirement_files').select('*').in('profile_id', ids).order('id')),
      readOptional('profile media', () => supabase.schema('core').from('profile_media').select('*').in('profile_id', ids).order('created_at', { ascending: false }).order('id', { ascending: true })),
    ])
    const empReqIds = empReqsRes.data.map((r: any) => r.id)
    const empFilesByReqRes = empReqIds.length
      ? await readOptional('company documents', () => supabase.schema('employers').from('employer_requirement_files').select('*').in('employer_requirement_id', empReqIds).not('profile_id', 'is', null).order('id'))
      : { data: [] }

    const emailMap = new Map<string, string>()
    pageRows.forEach((row) => {
      if (row.email) emailMap.set(row.profile.id, row.email)
    })

    const templateMap = new Map<number, string>()
    templatesRes.data.forEach((t: any) => {
      if (t?.id != null && t?.name) templateMap.set(t.id, t.name)
    })

    const companyMap = new Map<string, CompanyRow>()
    const companyByIdMap = new Map<string | number, CompanyRow>()
    ;[...ownedRes.data, ...memberCompaniesRes.data].forEach((c: any) => {
      companyByIdMap.set(c.id, c as CompanyRow)
      if (c.profile_id && ids.includes(c.profile_id)) companyMap.set(c.profile_id, c as CompanyRow)
    })
    membersRes.data.forEach((m: any) => {
      if (m.profile_id && m.company_id && !companyMap.has(m.profile_id)) {
        const comp = companyByIdMap.get(m.company_id)
        if (comp) companyMap.set(m.profile_id, comp)
      }
    })

    const applicantMap = new Map<string, ApplicantRow>()
    applicantsRes.data.forEach((a: any) => {
      if (a.profile_id) applicantMap.set(a.profile_id, a as ApplicantRow)
    })

    // Applicant documents
    const applicantDocsMap = new Map<string, SubmittedDocument[]>()
    const appReqById = new Map<number, any>(appReqsRes.data.map((r: any) => [r.id, r]))
    appMediaRes.data.forEach((m: any) => {
      const profileId = m.profiles_id
      if (!profileId) return
      const reqRow = m.applicant_requirement_id ? appReqById.get(m.applicant_requirement_id) : null
      const reqTemplateName = reqRow?.requirement_id ? templateMap.get(reqRow.requirement_id) : null
      const currentDocs = applicantDocsMap.get(profileId) || []
      currentDocs.push({
        id: m.id,
        name: reqTemplateName || m.description || m.filename || 'Applicant Document',
        filename: m.filename,
        mime_type: m.mime_type,
        size: m.size,
        path: m.path,
        publicUrl: this.getQuickPublicUrl(m.path),
        status: reqRow?.status || 'submitted',
        remarks: m.description || reqRow?.remarks || null,
        created_at: m.created_at,
      })
      applicantDocsMap.set(profileId, currentDocs)
    })

    // Employer documents (employers.employer_requirement_files), by company and by uploader
    const employerDocsMap = new Map<string | number, SubmittedDocument[]>()
    const employerProfileDocsMap = new Map<string, SubmittedDocument[]>()
    const empReqById = new Map<number, any>(empReqsRes.data.map((r: any) => [r.id, r]))
    const seenFiles = new Set<number>()
    ;[...empFilesByReqRes.data, ...empFilesByProfileRes.data].forEach((m: any) => {
      if (seenFiles.has(m.id)) return
      seenFiles.add(m.id)
      const reqRow = m.employer_requirement_id ? empReqById.get(m.employer_requirement_id) : null
      const reqTemplateName = reqRow?.requirement_id ? templateMap.get(reqRow.requirement_id) : null
      const docItem: SubmittedDocument = {
        id: m.id,
        name: reqTemplateName || m.description || m.filename || 'Company Requirement',
        filename: m.filename,
        mime_type: m.mime_type,
        size: m.size,
        path: m.path,
        publicUrl: this.getQuickPublicUrl(m.path),
        status: reqRow?.status || 'submitted',
        remarks: m.description || reqRow?.remarks || null,
        created_at: m.created_at,
      }
      const companyId = reqRow?.employer_id
      if (companyId) employerDocsMap.set(companyId, [...(employerDocsMap.get(companyId) || []), docItem])
      if (m.profile_id) employerProfileDocsMap.set(m.profile_id, [...(employerProfileDocsMap.get(m.profile_id) || []), docItem])
    })

    const profileMediaMap = new Map<string, string>()
    profileMediaRes.data.forEach((pm: any) => {
      if (pm?.profile_id && !profileMediaMap.has(pm.profile_id)) {
        const url = pm.public_url || (pm.path ? mediaService.getPublicUrl(pm.path, 'media') : null)
        if (url) profileMediaMap.set(pm.profile_id, url)
      }
    })

    return profiles.map((p) => {
      const isCompanyRole = p.role === 'company_owner' || p.role === 'company_member'
      const category = isCompanyRole ? 'company' : 'applicant'
      const company = companyMap.get(p.id) ?? null

      let documents: SubmittedDocument[] = []
      if (category === 'company') {
        if (company?.id && employerDocsMap.has(company.id)) documents = employerDocsMap.get(company.id)!
        else if (employerProfileDocsMap.has(p.id)) documents = employerProfileDocsMap.get(p.id)!
      } else if (applicantDocsMap.has(p.id)) {
        documents = applicantDocsMap.get(p.id)!
      }

      return {
        ...p,
        email: emailMap.get(p.id) ?? null,
        avatarUrl: profileMediaMap.get(p.id) ?? null,
        category,
        companyDetails: company,
        applicantDetails: applicantMap.get(p.id) ?? null,
        documents,
        documentCount: documents.length,
        hasDocuments: documents.length > 0,
      } as DirectoryProfileRow
    })
  },

  async updateAccountStatus(profileId: string, status: string, remarks?: string | null): Promise<DirectoryProfileRow> {
    assertStatusRemarks(status, remarks)
    const normalizedStatus = normalizeProfileStatus(status)
    // status_remarks (migration 055) is not in database.types.ts until `npm run types:gen`
    const update: Database['core']['Tables']['profiles']['Update'] & { status_remarks?: string | null } = {
      status: normalizedStatus,
      status_remarks: normalizeStatusRemarks(remarks),
      updated_at: new Date().toISOString(),
    }

    const { data, error } = await supabase
      .schema('core')
      .from('profiles')
      .update(update as Database['core']['Tables']['profiles']['Update'])
      .eq('id', profileId)
      .select()
      .single()

    if (error || !data) {
      throw new Error(error?.message || 'Failed to update account status')
    }

    removePersistentCacheValue(SYSTEM_DIRECTORY_CACHE_KEY)

    const isCompanyRole = data.role === 'company_owner' || data.role === 'company_member'
    const category = isCompanyRole ? 'company' : 'applicant'

    return {
      ...data,
      category,
    } as DirectoryProfileRow
  },

  async updateDocumentStatus(
    documentId: number,
    newStatus: string,
    isApplicantDoc: boolean,
    remarks?: string | null
  ): Promise<void> {
    assertStatusRemarks(newStatus, remarks)
    const normalizedStatus = normalizeRequirementStatus(newStatus)
    // Review remarks go to status_remarks (migration 058): `remarks` on these rows holds the document's
    // name ("Application Form"), which the applicant's profile stepper matches on — never overwrite it
    const update = { status: normalizedStatus, status_remarks: normalizeStatusRemarks(remarks) }

    if (isApplicantDoc) {
      const { data: docData, error: docError } = await supabase
        .schema('applicants')
        .from('applicant_requirement_media')
        .select('applicant_requirement_id')
        .eq('id', documentId)
        .single()

      if (docError || !docData?.applicant_requirement_id) {
        throw new Error(docError?.message || 'Document or requirement link not found')
      }

      const { error: updateError } = await supabase
        .schema('applicants')
        .from('applicant_requirements')
        .update(update as any)
        .eq('id', docData.applicant_requirement_id)

      if (updateError) throw new Error(updateError.message || 'Failed to update document status')
    } else {
      // Company uploads live in employers.employer_requirement_files (there is no employer_requirement_media)
      const { data: docData, error: docError } = await supabase
        .schema('employers')
        .from('employer_requirement_files')
        .select('employer_requirement_id')
        .eq('id', documentId)
        .single()

      if (docError || !docData?.employer_requirement_id) {
        throw new Error(docError?.message || 'Document or requirement link not found')
      }

      const { error: updateError } = await supabase
        .schema('employers')
        .from('employer_requirements')
        .update(update as any)
        .eq('id', docData.employer_requirement_id)

      if (updateError) throw new Error(updateError.message || 'Failed to update document status')
    }

    removePersistentCacheValue(SYSTEM_DIRECTORY_CACHE_KEY)
  },

  async viewSubmittedFile(doc: SubmittedDocument): Promise<void> {
    const resolvedUrl = await this.getDocumentViewUrl(doc.path)
    const finalUrl = resolvedUrl || doc.publicUrl

    if (finalUrl) {
      window.open(finalUrl, '_blank', 'noopener')
    }
  },

  async downloadSubmittedFile(doc: SubmittedDocument): Promise<void> {
    const resolvedUrl = await this.getDocumentViewUrl(doc.path)
    const finalUrl = resolvedUrl || doc.publicUrl
    if (!finalUrl) return

    try {
      const res = await fetch(finalUrl)
      if (!res.ok) throw new Error('Failed to fetch file')
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = doc.filename || doc.name || 'document'
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 5000)
    } catch {
      window.open(finalUrl, '_blank', 'noopener')
    }
  },
}