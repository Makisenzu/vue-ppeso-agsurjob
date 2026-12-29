import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabaseClient'
import type { ListPage } from '@/types/common/listPage'
import { jobFairService } from '@/services/peso/provincialPeso/jobFairService'
import type {
  JobFairApplicantInsert,
  JobFairApplicantRow,
  JobFairApplicantUpdate,
  JobFairAttendee,
  JobFairAttendeePageQuery,
} from '@/types/peso/provincialPeso/jobFair'

/** Keeps .in() filters well under PostgREST's URL length limit. */
const IN_FILTER_CHUNK_SIZE = 150

async function withRegistry(rows: JobFairApplicantRow[]): Promise<JobFairAttendee[]> {
  const registry = await jobFairService.fetchRegistryApplicants(rows.map((row) => row.applicant_id))
  return rows.map((row) => ({ ...row, applicant: registry.get(row.applicant_id) ?? null }))
}

export const jobFairApplicantService = {
  /** One page of a job fair's attendees by name, filtered in the database (migration 207) */
  async fetchAttendeePage(jobFairId: string, query: JobFairAttendeePageQuery): Promise<ListPage<JobFairAttendee>> {
    const { data, error } = await (supabase as unknown as SupabaseClient).schema('esmdd').rpc('job_fair_attendees_page', {
      p_job_fair_id: jobFairId,
      p_search: query.search || null,
      p_status: query.status || null,
      p_limit: query.pageSize,
      p_offset: query.pageIndex * query.pageSize,
    })
    if (error) throw new Error(error.message || 'Failed to load job fair attendees.')
    return data as ListPage<JobFairAttendee>
  },

  async fetchAttendee(jobFairId: string, attendeeId: string): Promise<JobFairAttendee | null> {
    const { data, error } = await supabase
      .schema('esmdd')
      .from('job_fair_applicants')
      .select('*')
      .eq('id', attendeeId)
      .eq('job_fair_id', jobFairId)
      .maybeSingle()

    if (error) throw new Error(error.message || 'Failed to load the attendee.')
    if (!data) return null
    const [attendee] = await withRegistry([data])
    return attendee!
  },

  /** Of these applicants, the ones already on the job fair's list */
  async fetchListedApplicantIds(jobFairId: string, applicantIds: string[]): Promise<Set<string>> {
    if (applicantIds.length === 0) return new Set()
    const { data, error } = await supabase
      .schema('esmdd')
      .from('job_fair_applicants')
      .select('applicant_id')
      .eq('job_fair_id', jobFairId)
      .in('applicant_id', applicantIds)

    if (error) throw new Error(error.message || 'Failed to check the attendees.')
    return new Set((data ?? []).map((row) => row.applicant_id))
  },

  async createAttendee(payload: JobFairApplicantInsert): Promise<JobFairAttendee> {
    const { data, error } = await supabase
      .schema('esmdd')
      .from('job_fair_applicants')
      .insert(payload)
      .select()
      .single()

    // 23505 = unique_violation on (job_fair_id, applicant_id)
    if (error?.code === '23505') throw new Error('This applicant is already listed for this job fair.')
    if (error) throw new Error(error.message || 'Failed to add the attendee.')
    const [attendee] = await withRegistry([data])
    return attendee!
  },

  async updateAttendee(attendeeId: string, payload: JobFairApplicantUpdate): Promise<JobFairAttendee> {
    const { data, error } = await supabase
      .schema('esmdd')
      .from('job_fair_applicants')
      .update(payload)
      .eq('id', attendeeId)
      .select()
      .single()

    if (error) throw new Error(error.message || 'Failed to update the attendee.')
    const [attendee] = await withRegistry([data])
    return attendee!
  },

  /** Removes the attendees and returns the ids actually deleted. */
  async deleteAttendees(attendeeIds: string[]): Promise<string[]> {
    const deleted: string[] = []
    for (let i = 0; i < attendeeIds.length; i += IN_FILTER_CHUNK_SIZE) {
      const { data, error } = await supabase
        .schema('esmdd')
        .from('job_fair_applicants')
        .delete()
        .in('id', attendeeIds.slice(i, i + IN_FILTER_CHUNK_SIZE))
        .select('id')

      if (error) throw new Error(error.message || 'Failed to remove the attendees.')
      deleted.push(...(data ?? []).map((row) => row.id))
    }
    return deleted
  },
}
