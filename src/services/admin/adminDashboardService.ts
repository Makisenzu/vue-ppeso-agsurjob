import { supabase } from '@/lib/supabaseClient'
import { ACCOUNT_ROLE_OPTIONS } from '@/helpers/admin/userAccountsHelper'
import type { AdminDashboardCounts } from '@/types/admin/dashboard'

type CountResult = { count: number | null; error: { message: string } | null }

async function readCount(query: PromiseLike<CountResult>): Promise<number> {
  const { count, error } = await query
  if (error) throw new Error(error.message || 'Failed to load the dashboard counts.')
  return count ?? 0
}

const countProfiles = () => supabase.schema('core').from('profiles').select('id', { count: 'exact', head: true })

export const adminDashboardService = {
  /** Totals counted in the database; no rows are downloaded */
  async fetchCounts(): Promise<AdminDashboardCounts> {
    const [accounts, pendingAccounts, companies, openPrivacyRequests, ...roleCounts] = await Promise.all([
      readCount(countProfiles()),
      readCount(countProfiles().eq('status', 'pending')),
      readCount(supabase.schema('employers').from('companies').select('id', { count: 'exact', head: true })),
      readCount(
        // Migration 073's table is not in database.types.ts until `npm run types:gen` is re-run
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (supabase.schema('core') as any)
          .from('data_subject_requests')
          .select('id', { count: 'exact', head: true })
          .in('status', ['Pending', 'In progress'])
      ),
      ...ACCOUNT_ROLE_OPTIONS.map((role) => readCount(countProfiles().eq('role', role.value))),
    ])

    return {
      accounts,
      pendingAccounts,
      companies,
      openPrivacyRequests,
      byRole: ACCOUNT_ROLE_OPTIONS.map((role, index) => ({ label: role.label, value: roleCounts[index] ?? 0 })),
    }
  },
}
