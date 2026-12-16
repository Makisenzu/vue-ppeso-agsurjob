import { customEndpointsFor } from '@/helpers/admin/apiCustomEndpoints'
import type { ApiEndpoint, ApiKeyRow, ApiKeyStatus, ApiMethod, ApiPermission, ApiResource, ApiScopedResource } from '@/types/admin/apiKeys'

/** Base address of the public-api Edge Function (migration 151): every route is under the API version, /v1 */
export const API_BASE_URL = `${String(import.meta.env.VITE_SUPABASE_URL ?? '').replace(/\/+$/, '')}/functions/v1/public-api/v1`

export const resourceKey = (schema: string, table: string) => `${schema}.${table}`
export const permissionKey = (schema: string, table: string, method: ApiMethod) => `${schema}.${table}:${method}`

/** Methods a table allows: read-only tables GET only; PATCH / DELETE need a single-column key */
export function allowedMethods(resource: ApiResource): ApiMethod[] {
  if (resource.read_only) return ['GET']
  return resource.primary_key ? ['GET', 'POST', 'PATCH', 'DELETE'] : ['GET', 'POST']
}

/** The routes the API offers for one table; `methods` narrows them to what a key was granted */
export function endpointsFor(resource: ApiResource, methods: readonly ApiMethod[] = allowedMethods(resource)): ApiEndpoint[] {
  const path = `/${resource.schema_name}/${resource.table_name}`
  const byId = `${path}/{${resource.primary_key}}`
  const endpoints: ApiEndpoint[] = []
  for (const method of allowedMethods(resource)) {
    if (!methods.includes(method)) continue
    if (method === 'GET') {
      endpoints.push({ method, path, summary: 'List rows' })
      if (resource.primary_key) endpoints.push({ method, path: byId, summary: 'Get one row' })
    }
    if (method === 'POST') endpoints.push({ method, path, summary: 'Create rows' })
    if (method === 'PATCH') endpoints.push({ method, path: byId, summary: 'Update one row' })
    if (method === 'DELETE') endpoints.push({ method, path: byId, summary: 'Delete one row' })
  }
  for (const custom of customEndpointsFor(resource, methods)) {
    endpoints.push({ method: custom.method, path: custom.path, summary: custom.summary })
  }
  return endpoints
}

/**
 * The tables a set of grants reaches, each with its granted methods, in catalog order.
 * With no grants (null) every table and every method it allows: the full reference admins see.
 */
export function scopeCatalog(resources: ApiResource[], permissions: ApiPermission[] | null): ApiScopedResource[] {
  if (!permissions) return resources.map((resource) => ({ resource, methods: allowedMethods(resource) }))
  const granted = new Map<string, Set<ApiMethod>>()
  for (const permission of permissions) {
    const key = resourceKey(permission.schema, permission.table)
    granted.set(key, (granted.get(key) ?? new Set()).add(permission.method))
  }
  const scoped: ApiScopedResource[] = []
  for (const resource of resources) {
    const methods = granted.get(resourceKey(resource.schema_name, resource.table_name))
    if (!methods) continue
    const allowed = allowedMethods(resource).filter((method) => methods.has(method))
    if (allowed.length) scoped.push({ resource, methods: allowed })
  }
  return scoped
}

export function getApiKeyStatus(key: Pick<ApiKeyRow, 'revoked_at' | 'expires_at'>): ApiKeyStatus {
  if (key.revoked_at) return 'Revoked'
  if (key.expires_at && new Date(key.expires_at) <= new Date()) return 'Expired'
  return 'Active'
}

export function getApiKeyStatusBadgeClass(status: ApiKeyStatus): string {
  if (status === 'Active') return 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
  if (status === 'Expired') return 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400'
  return 'border-destructive/40 bg-destructive/10 text-destructive'
}

export function getApiMethodBadgeClass(method: string): string {
  switch (method) {
    case 'GET':
      return 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-400'
    case 'POST':
      return 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
    case 'PATCH':
      return 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400'
    default:
      return 'border-destructive/40 bg-destructive/10 text-destructive'
  }
}

export function getHttpStatusClass(status: number): string {
  if (status < 300) return 'text-emerald-700 dark:text-emerald-400'
  if (status < 500) return 'text-amber-700 dark:text-amber-400'
  return 'text-destructive'
}

export function toPermissionList(keys: Iterable<string>): ApiPermission[] {
  return [...keys].map((key) => {
    const [table, method] = key.split(':')
    const [schema, ...rest] = table.split('.')
    return { schema, table: rest.join('.'), method: method as ApiMethod }
  })
}
