// ==============================================================================
// Supabase Edge Function: public-api
// Description: The portal's data API for outside systems (migration 151). Every table in the app schemas
//              is an endpoint; an API key reaches only the tables and methods an admin granted it.
//
//   Every route is under the API version, /v1:
//   GET    /public-api/v1/{schema}/{table}        list (?limit=50&offset=0&order=col.desc&select=a,b&col=value)
//   GET    /public-api/v1/{schema}/{table}/{id}   one row
//   POST   /public-api/v1/{schema}/{table}        insert a JSON object or array of objects
//   PATCH  /public-api/v1/{schema}/{table}/{id}   update one row with a JSON object
//   DELETE /public-api/v1/{schema}/{table}/{id}   delete one row
//   GET    /public-api/v1/openapi.json            OpenAPI 3.1 spec of only what the calling key may do (172)
//   GET    /public-api/v1/applicants/by-location  applicants by ?province=&municipality=&barangay= (173);
//                                                 needs GET on applicants.applicants
//
// Access:      Header `x-api-key: agsur_…`. The key's SHA-256 is checked by system.authorize_api_request.
//              Deploy with --no-verify-jwt: callers send an API key, not a Supabase session.
//              Server-to-server only: no CORS, so a browser page can't use a key.
// Secrets:     SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (set by Supabase)
// ==============================================================================

import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.39.8'
import { buildOpenApiSpec, type CatalogResource, type Grant } from './openapi.ts'

const KEY_PATTERN = /^agsur_[0-9a-f]{8}_[0-9a-f]{48}$/
const IDENTIFIER = /^[a-z_][a-z0-9_]*$/
const METHODS = ['GET', 'POST', 'PATCH', 'DELETE'] as const
type Method = (typeof METHODS)[number]
const RESERVED_PARAMS = new Set(['limit', 'offset', 'order', 'select'])
const MAX_LIMIT = 1000
const MAX_BODY_BYTES = 1_000_000

/** The one API version; a breaking change gets /v2 next to it */
const API_VERSION = 'v1'
const OPENAPI_PATH = 'openapi.json'

type Resource = CatalogResource

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

// The catalog changes only with migrations: keep it for 5 minutes per instance. Concurrent requests on a cold
// instance share one load instead of each reading pg_catalog.
const CATALOG_TTL_MS = 5 * 60_000
let catalogCache: { at: number; resources: Map<string, Resource> } | null = null
let catalogLoad: Promise<Map<string, Resource>> | null = null

function loadCatalog(admin: SupabaseClient): Promise<Map<string, Resource>> {
  if (catalogCache && Date.now() - catalogCache.at < CATALOG_TTL_MS) return Promise.resolve(catalogCache.resources)
  catalogLoad ??= (async () => {
    try {
      const { data, error } = await admin.schema('system').rpc('api_resource_catalog')
      if (error) throw new HttpError(500, 'The API catalog is unavailable.')
      const resources = new Map<string, Resource>()
      for (const row of (data ?? []) as Resource[]) resources.set(`${row.schema_name}.${row.table_name}`, row)
      catalogCache = { at: Date.now(), resources }
      return resources
    } finally {
      catalogLoad = null
    }
  })()
  return catalogLoad
}

// One client per instance: its HTTP connections are reused across requests
const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? ''
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
const adminClient = SUPABASE_URL && SERVICE_KEY ? createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } }) : null

/** Runs work after the response is sent (the instance stays up until it finishes); awaits it where unsupported */
declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void } | undefined
function afterResponse(work: Promise<unknown>): Promise<unknown> | void {
  if (typeof EdgeRuntime !== 'undefined' && EdgeRuntime?.waitUntil) return EdgeRuntime.waitUntil(work)
  return work
}

function checkColumns(resource: Resource, names: string[]) {
  for (const name of names) {
    if (!resource.columns.includes(name)) throw new HttpError(400, `Unknown column: ${name}`)
  }
}

async function readBody(req: Request): Promise<unknown> {
  const text = await req.text()
  if (text.length > MAX_BODY_BYTES) throw new HttpError(413, 'The request body is too large.')
  try {
    return JSON.parse(text)
  } catch {
    throw new HttpError(400, 'The request body must be JSON.')
  }
}

function bodyColumns(body: unknown): string[] {
  const rows = Array.isArray(body) ? body : [body]
  if (!rows.length || rows.some((row) => !row || typeof row !== 'object' || Array.isArray(row))) {
    throw new HttpError(400, 'Send a JSON object, or an array of objects for POST.')
  }
  return [...new Set(rows.flatMap((row) => Object.keys(row as Record<string, unknown>)))]
}

/** Runs the call; returns the response body and the number of rows it touched. */
async function handle(
  admin: SupabaseClient,
  req: Request,
  url: URL,
  resource: Resource,
  method: Method,
  id: string | null
): Promise<{ status: number; body: unknown; rows: number }> {
  const table = admin.schema(resource.schema_name).from(resource.table_name)
  const pk = resource.primary_key

  if (id !== null && !pk) throw new HttpError(400, 'This table has no single-column key: use the list endpoint.')
  if ((method === 'PATCH' || method === 'DELETE') && id === null) {
    throw new HttpError(400, `${method} needs a record id: /${API_VERSION}/{schema}/{table}/{id}`)
  }
  if (method === 'POST' && id !== null) throw new HttpError(400, `POST goes to /${API_VERSION}/{schema}/{table}, without an id.`)

  if (method === 'GET') {
    const select = url.searchParams.get('select')
    const selectColumns = select ? select.split(',').map((name) => name.trim()).filter(Boolean) : []
    checkColumns(resource, selectColumns)
    const columns = selectColumns.length ? selectColumns.join(',') : '*'

    if (id !== null) {
      const { data, error } = await table.select(columns).eq(pk!, id).maybeSingle()
      if (error) throw new HttpError(400, error.message)
      if (!data) throw new HttpError(404, 'Record not found.')
      return { status: 200, body: { data }, rows: 1 }
    }

    const limit = Math.min(Math.max(Number(url.searchParams.get('limit') ?? 50) || 50, 1), MAX_LIMIT)
    const offset = Math.max(Number(url.searchParams.get('offset') ?? 0) || 0, 0)
    let query = table.select(columns, { count: 'exact' }).range(offset, offset + limit - 1)

    const order = url.searchParams.get('order')
    if (order) {
      const [column, direction = 'asc'] = order.split('.')
      checkColumns(resource, [column])
      if (direction !== 'asc' && direction !== 'desc') throw new HttpError(400, 'order is column.asc or column.desc')
      query = query.order(column, { ascending: direction === 'asc' })
    } else if (pk) {
      query = query.order(pk, { ascending: true })
    }

    // Every other parameter is an equals filter on a column
    for (const [column, value] of url.searchParams) {
      if (RESERVED_PARAMS.has(column)) continue
      checkColumns(resource, [column])
      query = query.eq(column, value)
    }

    const { data, error, count } = await query
    if (error) throw new HttpError(400, error.message)
    const rows = data ?? []
    return { status: 200, body: { data: rows, count, limit, offset }, rows: rows.length }
  }

  const body = await readBody(req)
  checkColumns(resource, bodyColumns(body))

  if (method === 'POST') {
    const { data, error } = await table.insert(body as Record<string, unknown>).select()
    if (error) throw new HttpError(400, error.message)
    return { status: 201, body: { data }, rows: data?.length ?? 0 }
  }

  if (method === 'PATCH') {
    if (Array.isArray(body)) throw new HttpError(400, 'PATCH takes one JSON object.')
    const { data, error } = await table.update(body as Record<string, unknown>).eq(pk!, id!).select()
    if (error) throw new HttpError(400, error.message)
    if (!data?.length) throw new HttpError(404, 'Record not found.')
    return { status: 200, body: { data: data[0] }, rows: 1 }
  }

  const { data, error } = await table.delete().eq(pk!, id!).select(pk!)
  if (error) throw new HttpError(400, error.message)
  if (!data?.length) throw new HttpError(404, 'Record not found.')
  return { status: 200, body: { deleted: id }, rows: 1 }
}

/**
 * Endpoints that are not one table's rows: each is allowed by, and logged and audited as, its method on its table.
 * The docs list them in src/helpers/admin/apiCustomEndpoints.ts and openapi.ts: keep the three in step.
 */
interface CustomRoute {
  path: string
  method: Method
  schema: string
  table: string
  handle: (admin: SupabaseClient, url: URL, req: Request) => Promise<{ status: number; body: unknown; rows: number }>
}

const LOCATION_PARAMS = new Set(['province', 'municipality', 'barangay', 'limit', 'offset'])

const CUSTOM_ROUTES: CustomRoute[] = [
  {
    // GET /v1/applicants/by-location?province=&municipality=&barangay=&limit=&offset= (migration 173)
    path: 'applicants/by-location',
    method: 'GET',
    schema: 'applicants',
    table: 'applicants',
    async handle(admin, url) {
      for (const name of url.searchParams.keys()) {
        if (!LOCATION_PARAMS.has(name)) throw new HttpError(400, `Unknown parameter: ${name}`)
      }
      const text = (name: string) => url.searchParams.get(name)?.trim() || null
      const filters = { province: text('province'), municipality: text('municipality'), barangay: text('barangay') }
      if (!filters.province && !filters.municipality && !filters.barangay) {
        throw new HttpError(400, 'Filter by at least one of province, municipality or barangay.')
      }
      const limit = Math.min(Math.max(Number(url.searchParams.get('limit') ?? 50) || 50, 1), MAX_LIMIT)
      const offset = Math.max(Number(url.searchParams.get('offset') ?? 0) || 0, 0)

      const { data, error } = await admin.schema('applicants').rpc('api_applicants_by_location', {
        p_province: filters.province,
        p_municipality: filters.municipality,
        p_barangay: filters.barangay,
        p_limit: limit,
        p_offset: offset,
      })
      if (error) throw new HttpError(400, error.message)
      const body = data as { data: unknown[]; count: number; limit: number; offset: number }
      return { status: 200, body, rows: body.data?.length ?? 0 }
    },
  },
  {
    // POST /v1/applicants/register (migration 178): adds one applicant unless the same person (date of birth,
    // surname, first name, middle name when both have one) is already in the registry. One call instead of GET + POST.
    path: 'applicants/register',
    method: 'POST',
    schema: 'applicants',
    table: 'applicants',
    async handle(admin, _url, req) {
      const row = await readBody(req)
      if (!row || typeof row !== 'object' || Array.isArray(row)) throw new HttpError(400, 'Send one applicant as a JSON object.')
      const { data, error } = await admin.schema('applicants').rpc('api_register_applicant', { p_row: row })
      if (error) throw new HttpError(400, error.message)
      const result = data as { status: 'created' | 'duplicate'; id?: string }
      if (result.status === 'duplicate') {
        return { status: 409, body: { error: 'This applicant is already in the registry.', duplicate: true }, rows: 0 }
      }
      return { status: 201, body: { id: result.id }, rows: 1 }
    },
  },
]

Deno.serve(async (req: Request) => {
  const json = (body: unknown, status: number) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

  if (!adminClient) return json({ error: 'The API is not set up yet.' }, 500)
  const admin = adminClient
  const supabaseUrl = SUPABASE_URL

  const url = new URL(req.url)
  const method = req.method.toUpperCase() as Method
  // The path after the function name: /public-api/v1/{schema}/{table}/{id?}
  const parts = url.pathname.split('/').filter(Boolean)
  const start = parts.indexOf('public-api')
  const [version = '', ...route] = start >= 0 ? parts.slice(start + 1) : parts
  const isOpenApi = route.length === 1 && route[0] === OPENAPI_PATH
  const custom = CUSTOM_ROUTES.find((item) => item.path === route.join('/')) ?? null
  const [schema = '', tableName = '', rawId, ...extra] = isOpenApi ? [] : custom ? [custom.schema, custom.table] : route
  const id = rawId === undefined ? null : decodeURIComponent(rawId)

  let keyId: string | null = null
  let status = 500
  let rows: number | null = null

  try {
    if (!METHODS.includes(method)) throw new HttpError(405, 'Method not allowed.')

    const apiKey = req.headers.get('x-api-key') ?? ''
    if (!KEY_PATTERN.test(apiKey)) throw new HttpError(401, 'Send a valid API key in the x-api-key header.')

    if (version !== API_VERSION) {
      throw new HttpError(404, `Every route starts with the API version: /${API_VERSION}/{schema}/{table}`)
    }

    if (isOpenApi) {
      if (method !== 'GET') throw new HttpError(405, 'Method not allowed.')
      // The key check and the (usually cached) catalog in parallel
      const [{ data: grants, error: grantsError }, resources] = await Promise.all([
        admin.schema('system').rpc('api_key_grants', { p_key_hash: await sha256Hex(apiKey) }),
        loadCatalog(admin),
      ])
      if (grantsError) throw new HttpError(500, 'The key could not be checked.')
      const decision = grants as { status: string; key_id?: string; name?: string; permissions?: Grant[] }
      keyId = decision.key_id ?? null
      if (decision.status !== 'ok') throw new HttpError(401, 'This API key is invalid, expired or revoked.')

      const spec = buildOpenApiSpec({
        serverUrl: `${supabaseUrl.replace(/\/+$/, '')}/functions/v1/public-api/${API_VERSION}`,
        keyName: decision.name ?? 'this key',
        resources,
        grants: decision.permissions ?? [],
      })
      status = 200
      return json(spec, 200)
    }

    if (custom && method !== custom.method) throw new HttpError(405, `Use ${custom.method} /${API_VERSION}/${custom.path}.`)

    if (!IDENTIFIER.test(schema) || !IDENTIFIER.test(tableName) || extra.length) {
      throw new HttpError(404, `Use /${API_VERSION}/{schema}/{table} or /${API_VERSION}/{schema}/{table}/{id}.`)
    }

    // The key check and the (usually cached) catalog in parallel
    const [{ data: auth, error: authError }, catalog] = await Promise.all([
      admin.schema('system').rpc('authorize_api_request', {
        p_key_hash: await sha256Hex(apiKey),
        p_schema: schema,
        p_table: tableName,
        p_method: method,
      }),
      loadCatalog(admin),
    ])
    if (authError) throw new HttpError(500, 'The key could not be checked.')
    const decision = auth as { status: string; key_id?: string }
    keyId = decision.key_id ?? null
    // Unknown keys are not logged: there is no key to attach the row to
    if (decision.status === 'invalid') throw new HttpError(401, 'This API key is invalid, expired or revoked.')

    const resource = catalog.get(`${schema}.${tableName}`)
    if (!resource) throw new HttpError(404, 'No such endpoint.')
    if (decision.status !== 'ok') throw new HttpError(403, `This key may not ${method} ${schema}.${tableName}.`)
    if (resource.read_only && method !== 'GET') throw new HttpError(403, 'This table is read-only through the API.')

    const result = custom ? await custom.handle(admin, url, req) : await handle(admin, req, url, resource, method, id)
    status = result.status
    rows = result.rows
    return json(result.body, result.status)
  } catch (error) {
    if (error instanceof HttpError) {
      status = error.status
      return json({ error: error.message }, error.status)
    }
    console.error('public-api failed:', error instanceof Error ? error.message : 'unknown error')
    status = 500
    return json({ error: 'Something went wrong.' }, 500)
  } finally {
    if (keyId) {
      // The log (and the personal-data audit row) is written after the response goes out, not before it
      const log = admin
        .schema('system')
        .rpc('log_api_request', {
          p_key_id: keyId,
          p_method: method,
          p_schema: schema || null,
          // The spec has no table: it is logged as table 'openapi.json' with no schema
          p_table: isOpenApi ? OPENAPI_PATH : tableName || null,
          p_record_id: id,
          p_status: status,
          p_row_count: rows,
        })
        .then(({ error }) => {
          if (error) console.error('public-api log failed:', error.message)
        })
      const pending = afterResponse(log)
      if (pending) await pending
    }
  }
})
