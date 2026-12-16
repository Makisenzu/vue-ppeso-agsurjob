import { API_BASE_URL, endpointsFor } from '@/helpers/admin/apiKeyHelper'
import { API_CUSTOM_ENDPOINTS } from '@/helpers/admin/apiCustomEndpoints'
import type {
  ApiCodeLanguage,
  ApiColumn,
  ApiEndpoint,
  ApiEndpointDoc,
  ApiMethod,
  ApiParameter,
  ApiResource,
  ApiScopedResource,
} from '@/types/admin/apiKeys'

/** What each schema holds (DATABASE.md §2) */
export const API_SCHEMA_DESCRIPTIONS: Record<string, string> = {
  public: 'Locations, job postings, templates',
  core: 'Profiles, reference lists, privacy records',
  applicants: 'Job seekers',
  employers: 'Companies and establishments',
  jobs: 'Applications, interviews, referrals',
  esmdd: 'PESO programs: GIP, SPES, TUPAD, job fairs, trainings',
  system: 'Notifications, announcements, site content, audit trail',
}

export const API_CODE_LANGUAGES: { value: ApiCodeLanguage; label: string }[] = [
  { value: 'curl', label: 'cURL' },
  { value: 'javascript', label: 'JavaScript' },
  { value: 'python', label: 'Python' },
]

export const API_STATUS_CODES: { status: number; meaning: string }[] = [
  { status: 200, meaning: 'OK' },
  { status: 201, meaning: 'Created' },
  { status: 400, meaning: 'Invalid request or data' },
  { status: 401, meaning: 'Missing, invalid, expired or revoked key' },
  { status: 403, meaning: 'Key not allowed on this endpoint' },
  { status: 404, meaning: 'Table or record not found' },
  { status: 405, meaning: 'Method not supported' },
  { status: 413, meaning: 'Body over 1 MB' },
  { status: 500, meaning: 'Server error, try again' },
]

export const API_LIST_PARAMETERS: ApiParameter[] = [
  { name: 'limit', in: 'query', type: 'integer', required: false, description: 'Rows per page (1–1000, default 50)' },
  { name: 'offset', in: 'query', type: 'integer', required: false, description: 'Rows to skip (default 0)' },
  { name: 'order', in: 'query', type: 'string', required: false, description: 'column.asc or column.desc' },
  { name: 'select', in: 'query', type: 'string', required: false, description: 'Columns to return, comma-separated' },
  { name: '{column}', in: 'query', type: 'string', required: false, description: 'Equals filter, e.g. status=Approved' },
]

const KEY_HEADER: ApiParameter = {
  name: 'x-api-key',
  in: 'header',
  type: 'string',
  required: true,
  description: 'Your API key',
}

/** A short, readable type for the docs: "uuid", "string", "integer[]", "timestamp" … */
export function displayType(column: ApiColumn): string {
  if (column.enum_values?.length) return 'enum'
  const isArray = column.type.endsWith('[]')
  const base = column.type.replace(/\[\]$/, '').replace(/\(.*\)/, '').trim()
  const map: Record<string, string> = {
    'character varying': 'string',
    character: 'string',
    text: 'string',
    citext: 'string',
    smallint: 'integer',
    integer: 'integer',
    bigint: 'integer',
    numeric: 'number',
    real: 'number',
    'double precision': 'number',
    boolean: 'boolean',
    date: 'date',
    'timestamp with time zone': 'timestamp',
    'timestamp without time zone': 'timestamp',
    'time without time zone': 'time',
    'time with time zone': 'time',
    jsonb: 'object',
    json: 'object',
    uuid: 'uuid',
  }
  const name = map[base] ?? base
  return isArray ? `${name}[]` : name
}

/** POST must send it: not null, no default, not set by the database */
export const isRequiredOnInsert = (column: ApiColumn) => !column.nullable && !column.has_default && !column.generated

function sampleValue(column: ApiColumn): unknown {
  if (column.enum_values?.length) return column.enum_values[0]
  const type = displayType(column)
  const isArray = type.endsWith('[]')
  const base = type.replace(/\[\]$/, '')
  let value: unknown
  switch (base) {
    case 'uuid':
      value = '3fa85f64-5717-4562-b3fc-2c963f66afa6'
      break
    case 'integer':
      value = column.name === 'id' ? 1 : 0
      break
    case 'number':
      value = 0
      break
    case 'boolean':
      value = false
      break
    case 'date':
      value = '2026-01-31'
      break
    case 'timestamp':
      value = '2026-01-31T08:00:00+00:00'
      break
    case 'time':
      value = '08:00:00'
      break
    case 'object':
      value = {}
      break
    default:
      value = 'string'
  }
  return isArray ? [value] : value
}

const toJson = (value: unknown) => JSON.stringify(value, null, 2)

function sampleRow(resource: ApiResource): Record<string, unknown> {
  return Object.fromEntries(resource.column_details.map((column) => [column.name, sampleValue(column)]))
}

/** The columns a POST would send: the required ones, or the first few writable ones */
function sampleInsert(resource: ApiResource): Record<string, unknown> {
  const writable = resource.column_details.filter((column) => !column.generated && column.name !== resource.primary_key)
  const required = writable.filter(isRequiredOnInsert)
  const chosen = required.length ? required : writable.slice(0, 3)
  return Object.fromEntries(chosen.map((column) => [column.name, sampleValue(column)]))
}

function sampleUpdate(resource: ApiResource): Record<string, unknown> {
  const column = resource.column_details.find(
    (item) => !item.generated && item.name !== resource.primary_key && !['created_at', 'updated_at'].includes(item.name)
  )
  return column ? { [column.name]: sampleValue(column) } : {}
}

function snippets(method: string, url: string, body: string | null): Record<ApiCodeLanguage, string> {
  const curl = [`curl -X ${method} "${url}"`, '  -H "x-api-key: $AGSURJOBS_API_KEY"']
  if (body) curl.push('  -H "Content-Type: application/json"', `  -d '${body.replace(/\n\s*/g, ' ')}'`)

  const jsOptions = [`  method: '${method}',`, '  headers: {', "    'x-api-key': process.env.AGSURJOBS_API_KEY,"]
  if (body) jsOptions.push("    'Content-Type': 'application/json',")
  jsOptions.push('  },')
  if (body) jsOptions.push(`  body: JSON.stringify(${body.replace(/\n/g, '\n  ')}),`)

  const pyArgs = [`    "${url}",`, '    headers={"x-api-key": os.environ["AGSURJOBS_API_KEY"]},']
  if (body) pyArgs.push(`    json=${body.replace(/\n/g, '\n    ').replace(/\btrue\b/g, 'True').replace(/\bfalse\b/g, 'False').replace(/\bnull\b/g, 'None')},`)

  return {
    curl: curl.join(' \\\n'),
    javascript: [
      `const response = await fetch('${url}', {`,
      ...jsOptions,
      '})',
      'const result = await response.json()',
    ].join('\n'),
    python: [
      'import os',
      'import requests',
      '',
      `response = requests.${method.toLowerCase()}(`,
      ...pyArgs,
      ')',
      'result = response.json()',
    ].join('\n'),
  }
}

function describe(endpoint: ApiEndpoint): string {
  const byId = endpoint.path.includes('{')
  switch (endpoint.method) {
    case 'GET':
      return byId ? 'Returns one row.' : 'Returns a page of rows and the total count.'
    case 'POST':
      return 'Send an object or an array. Returns the saved rows.'
    case 'PATCH':
      return 'Send only the fields to change. Returns the row.'
    default:
      return 'Deletes the row. Cannot be undone.'
  }
}

/** Full reference for the endpoints of one table: all it allows, or only the granted `methods` */
export function endpointDocsFor(resource: ApiResource, methods?: readonly ApiMethod[]): ApiEndpointDoc[] {
  const pk = resource.primary_key
  const pkColumn = resource.column_details.find((column) => column.name === pk)
  const row = sampleRow(resource)
  const idValue = pkColumn ? sampleValue(pkColumn) : 1
  const customs = API_CUSTOM_ENDPOINTS.filter(
    (custom) => custom.schema === resource.schema_name && custom.table === resource.table_name
  )

  return endpointsFor(resource, methods).map((endpoint) => {
    const custom = customs.find((item) => item.path === endpoint.path && item.method === endpoint.method)
    if (custom) {
      const body = custom.sendsRow ? toJson(row) : null
      const query = custom.exampleQuery ? `?${custom.exampleQuery}` : ''
      return {
        ...endpoint,
        id: `${custom.method}-${custom.path.split('/').pop()}`.toLowerCase(),
        description: custom.description,
        parameters: [KEY_HEADER, ...custom.parameters],
        requestBody: body,
        response: toJson(custom.exampleResponse ?? { data: [row], count: 1, limit: 10, offset: 0 }),
        responseStatus: custom.responseStatus ?? 200,
        examples: snippets(custom.method, `${API_BASE_URL}${custom.path}${query}`, body),
      }
    }
    const byId = endpoint.path.includes('{')
    const url = `${API_BASE_URL}${byId ? endpoint.path.replace(/\{[^}]+\}/, String(idValue)) : endpoint.path}${
      endpoint.method === 'GET' && !byId ? '?limit=10' : ''
    }`
    const parameters: ApiParameter[] = [KEY_HEADER]
    if (byId && pkColumn) {
      parameters.push({ name: pk!, in: 'path', type: displayType(pkColumn), required: true, description: 'Primary key' })
    }
    if (endpoint.method === 'GET' && !byId) parameters.push(...API_LIST_PARAMETERS)

    let requestBody: string | null = null
    if (endpoint.method === 'POST') requestBody = toJson(sampleInsert(resource))
    if (endpoint.method === 'PATCH') requestBody = toJson(sampleUpdate(resource))

    let response: unknown
    let responseStatus = 200
    if (endpoint.method === 'GET') response = byId ? { data: row } : { data: [row], count: 1, limit: 10, offset: 0 }
    else if (endpoint.method === 'POST') {
      response = { data: [row] }
      responseStatus = 201
    } else if (endpoint.method === 'PATCH') response = { data: row }
    else response = { deleted: String(idValue) }

    return {
      ...endpoint,
      id: `${endpoint.method}-${byId ? 'one' : 'many'}`.toLowerCase(),
      description: describe(endpoint),
      parameters,
      requestBody,
      response: toJson(response),
      responseStatus,
      examples: snippets(endpoint.method, url, requestBody),
    }
  })
}

/** The table the guide's examples use: the first one that can be listed, so a key's docs show a call it may make */
export function exampleResource(scoped: ApiScopedResource[]): ApiResource | null {
  return scoped.find((item) => item.methods.includes('GET'))?.resource ?? null
}

const examplePath = (resource: ApiResource | null) =>
  resource ? `/${resource.schema_name}/${resource.table_name}` : '/public/municipalities'

/** The quick-start call shown on the docs home */
export function quickStartExamples(resource: ApiResource | null): Record<ApiCodeLanguage, string> {
  return snippets('GET', `${API_BASE_URL}${examplePath(resource)}?limit=5`, null)
}

/** The list call shown under "Filters and paging" */
export function listExample(resource: ApiResource | null): string {
  const order = resource?.column_details.some((column) => column.name === 'created_at') ? 'created_at' : resource?.primary_key
  return `GET ${examplePath(resource)}?${order ? `order=${order}.desc&` : ''}limit=100`
}

/** An error body, named after a table the reader's key has, so the docs don't mention other tables */
export function errorExample(resource: ApiResource | null): string {
  const table = resource ? `${resource.schema_name}.${resource.table_name}` : 'public.municipalities'
  return toJson({ error: `This key may not DELETE ${table}.` })
}

/** One table's fields as the reference shows them: type, whether POST must send it, notes */
export function fieldDocsFor(resource: ApiResource) {
  return resource.column_details.map((column) => ({
    name: column.name,
    type: displayType(column),
    rawType: column.type,
    isPrimaryKey: column.name === resource.primary_key,
    // On create: Required, Optional, or Auto (filled in by the system)
    usage: column.generated ? 'Auto' : isRequiredOnInsert(column) ? 'Required' : 'Optional',
    notes: [column.description, column.enum_values?.length ? `One of: ${column.enum_values.join(', ')}` : null]
      .filter(Boolean)
      .join(' · '),
  }))
}
export const API_LIST_RESPONSE_EXAMPLE = toJson({ data: [{ id: 1, name: 'string' }], count: 120, limit: 50, offset: 0 })
