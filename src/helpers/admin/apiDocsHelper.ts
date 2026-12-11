import { API_BASE_URL, endpointsFor } from '@/helpers/admin/apiKeyHelper'
import type { ApiCodeLanguage, ApiColumn, ApiEndpoint, ApiEndpointDoc, ApiParameter, ApiResource } from '@/types/admin/apiKeys'

/** What each schema holds (DATABASE.md §2) */
export const API_SCHEMA_DESCRIPTIONS: Record<string, string> = {
  public: 'Shared reference data: regions, provinces, municipalities, barangays, job postings and templates.',
  core: 'User profiles and identity, reference lists (skills, courses, religions) and privacy records.',
  applicants: 'Job seeker data: applicant records, experience, skills and requirements.',
  employers: 'Company data: companies, members, establishments (NSRP Form 2) and employer requirements.',
  jobs: 'Hiring pipeline: job applications, interview schedules and referrals.',
  esmdd: 'PESO programs: GIP, SPES, TUPAD, job fairs, recruitment activities, skills training and wellness services.',
  system: 'Notifications, announcements, public site content and the audit trail.',
}

export const API_CODE_LANGUAGES: { value: ApiCodeLanguage; label: string }[] = [
  { value: 'curl', label: 'cURL' },
  { value: 'javascript', label: 'JavaScript' },
  { value: 'python', label: 'Python' },
]

export const API_STATUS_CODES: { status: number; meaning: string }[] = [
  { status: 200, meaning: 'OK. The request worked.' },
  { status: 201, meaning: 'Created. POST inserted the rows.' },
  { status: 400, meaning: 'Bad request: unknown column, invalid JSON, a missing id, or a database rule refused the data.' },
  { status: 401, meaning: 'The x-api-key header is missing, or the key is invalid, expired or revoked.' },
  { status: 403, meaning: 'The key is valid but may not call this method on this table.' },
  { status: 404, meaning: 'No such table, or no record with that id.' },
  { status: 405, meaning: 'The method is not GET, POST, PATCH or DELETE.' },
  { status: 413, meaning: 'The request body is larger than 1 MB.' },
  { status: 500, meaning: 'Something failed on the server. Try again later.' },
]

export const API_LIST_PARAMETERS: ApiParameter[] = [
  { name: 'limit', in: 'query', type: 'integer', required: false, description: 'Rows per page, 1 to 1000. Default 50.' },
  { name: 'offset', in: 'query', type: 'integer', required: false, description: 'Rows to skip. Default 0.' },
  { name: 'order', in: 'query', type: 'string', required: false, description: 'column.asc or column.desc. Default: the primary key, ascending.' },
  { name: 'select', in: 'query', type: 'string', required: false, description: 'Comma-separated columns to return. Default: every column.' },
  { name: '{column}', in: 'query', type: 'string', required: false, description: 'Any column name: returns only rows where it equals the value.' },
]

const KEY_HEADER: ApiParameter = {
  name: 'x-api-key',
  in: 'header',
  type: 'string',
  required: true,
  description: 'Your API key.',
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

function describe(endpoint: ApiEndpoint, resource: ApiResource): string {
  const name = `${resource.schema_name}.${resource.table_name}`
  const byId = endpoint.path.includes('{')
  switch (endpoint.method) {
    case 'GET':
      return byId
        ? `Returns one row of ${name} by its ${resource.primary_key}.`
        : `Returns a page of rows from ${name}, with the total count. Filter, sort and pick columns with the query parameters.`
    case 'POST':
      return `Inserts one row (JSON object) or many (JSON array) into ${name} and returns them as saved.`
    case 'PATCH':
      return `Changes the columns you send on one row of ${name} and returns the row. Columns you leave out keep their value.`
    default:
      return `Deletes one row of ${name}. This can't be undone.`
  }
}

/** Full reference for every endpoint of one table */
export function endpointDocsFor(resource: ApiResource): ApiEndpointDoc[] {
  const pk = resource.primary_key
  const pkColumn = resource.column_details.find((column) => column.name === pk)
  const row = sampleRow(resource)
  const idValue = pkColumn ? sampleValue(pkColumn) : 1

  return endpointsFor(resource).map((endpoint) => {
    const byId = endpoint.path.includes('{')
    const url = `${API_BASE_URL}${byId ? endpoint.path.replace(/\{[^}]+\}/, String(idValue)) : endpoint.path}${
      endpoint.method === 'GET' && !byId ? '?limit=10' : ''
    }`
    const parameters: ApiParameter[] = [KEY_HEADER]
    if (byId && pkColumn) {
      parameters.push({ name: pk!, in: 'path', type: displayType(pkColumn), required: true, description: 'The row\'s primary key.' })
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
      description: describe(endpoint, resource),
      parameters,
      requestBody,
      response: toJson(response),
      responseStatus,
      examples: snippets(endpoint.method, url, requestBody),
    }
  })
}

/** The quick-start call shown on the docs home */
export function quickStartExamples(): Record<ApiCodeLanguage, string> {
  return snippets('GET', `${API_BASE_URL}/public/municipalities?limit=5`, null)
}

export const API_ERROR_EXAMPLE = toJson({ error: 'This key may not GET esmdd.tupad.' })
export const API_LIST_RESPONSE_EXAMPLE = toJson({ data: [{ id: 1, name: 'string' }], count: 120, limit: 50, offset: 0 })
