import { supabase } from '@/lib/supabaseClient'
import type { ApiKeyRow, ApiPermission, ApiRequestLog, ApiResource } from '@/types/admin/apiKeys'

// Migration 151's tables and functions are not in database.types.ts until `npm run types:gen` is re-run
const system = () => supabase.schema('system') as any

const KEY_COLUMNS = 'id, name, key_prefix, created_by, created_at, expires_at, last_used_at, revoked_at'

type KeyRecord = Omit<ApiKeyRow, 'permission_count'> & { api_key_permissions: { count: number }[] }

const toKeyRow = (record: KeyRecord): ApiKeyRow => {
  const { api_key_permissions, ...key } = record
  return { ...key, permission_count: api_key_permissions?.[0]?.count ?? 0 }
}

/** API keys for the public-api Edge Function (migration 151). Admin only. */
export const apiKeyService = {
  async fetchKeys(): Promise<ApiKeyRow[]> {
    const { data, error } = await system()
      .from('api_keys')
      .select(`${KEY_COLUMNS}, api_key_permissions(count)`)
      .order('created_at', { ascending: false })
    if (error) throw new Error(error.message || 'Failed to load API keys.')
    return ((data ?? []) as KeyRecord[]).map(toKeyRow)
  },

  async fetchKey(id: string): Promise<{ key: ApiKeyRow; permissions: ApiPermission[] } | null> {
    const [keyResult, permissionResult] = await Promise.all([
      system().from('api_keys').select(`${KEY_COLUMNS}, api_key_permissions(count)`).eq('id', id).maybeSingle(),
      system().from('api_key_permissions').select('schema_name, table_name, method').eq('key_id', id),
    ])
    if (keyResult.error) throw new Error(keyResult.error.message || 'Failed to load the API key.')
    if (permissionResult.error) throw new Error(permissionResult.error.message || 'Failed to load permissions.')
    if (!keyResult.data) return null
    return {
      key: toKeyRow(keyResult.data as KeyRecord),
      permissions: (permissionResult.data ?? []).map((row: { schema_name: string; table_name: string; method: ApiPermission['method'] }) => ({
        schema: row.schema_name,
        table: row.table_name,
        method: row.method,
      })),
    }
  },

  async fetchCatalog(): Promise<ApiResource[]> {
    const { data, error } = await system().rpc('api_resource_catalog')
    if (error) throw new Error(error.message || 'Failed to load the API catalog.')
    return (data ?? []) as ApiResource[]
  },

  async fetchRequestLogs(keyId: string, limit = 50): Promise<ApiRequestLog[]> {
    const { data, error } = await system()
      .from('api_request_logs')
      .select('id, method, schema_name, table_name, record_id, status, row_count, created_at')
      .eq('key_id', keyId)
      .order('created_at', { ascending: false })
      .limit(limit)
    if (error) throw new Error(error.message || 'Failed to load the request log.')
    return (data ?? []) as ApiRequestLog[]
  },

  /** Returns the full key: it is shown once and can't be read again */
  async createKey(name: string, expiresAt: string | null, permissions: ApiPermission[]): Promise<{ id: string; apiKey: string }> {
    const { data, error } = await system().rpc('create_api_key', {
      p_name: name.trim(),
      p_expires_at: expiresAt,
      p_permissions: permissions,
    })
    if (error) throw new Error(error.message || 'Failed to create the API key.')
    const row = (data as { id: string; api_key: string }[])[0]
    return { id: row.id, apiKey: row.api_key }
  },

  async setPermissions(keyId: string, permissions: ApiPermission[]): Promise<void> {
    const { error } = await system().rpc('set_api_key_permissions', { p_key_id: keyId, p_permissions: permissions })
    if (error) throw new Error(error.message || 'Failed to save permissions.')
  },

  async revokeKey(keyId: string): Promise<void> {
    const { error } = await system().rpc('revoke_api_key', { p_key_id: keyId })
    if (error) throw new Error(error.message || 'Failed to revoke the API key.')
  },
}
