import type { ApiMethod, ApiParameter, ApiResource } from '@/types/admin/apiKeys'

/**
 * Endpoints of the public-api Edge Function that are not one table's rows (CUSTOM_ROUTES in
 * supabase/functions/public-api/index.ts; also in its openapi.ts: keep the three in step).
 * Each belongs to a table: a key that may `method` that table may call it, so the docs show it with the table.
 */
export interface ApiCustomEndpoint {
  schema: string
  table: string
  method: ApiMethod
  path: string
  summary: string
  description: string
  parameters: ApiParameter[]
  /** Query string of the docs' example call ('' for none) */
  exampleQuery: string
  /** POST: the docs show a sample row of the table as the body */
  sendsRow?: boolean
  /** The docs' example answer; default a page of rows */
  exampleResponse?: unknown
  /** Default 200 */
  responseStatus?: number
}

export const API_CUSTOM_ENDPOINTS: ApiCustomEndpoint[] = [
  {
    schema: 'applicants',
    table: 'applicants',
    method: 'GET',
    path: '/applicants/by-location',
    summary: 'List applicants by location',
    description:
      'Applicants whose address is in the given province, municipality and barangay. Send at least one. Names match regardless of case, spacing or "City of". Newest first.',
    parameters: [
      { name: 'province', in: 'query', type: 'string', required: false, description: 'e.g. Agusan del Sur' },
      { name: 'municipality', in: 'query', type: 'string', required: false, description: 'City or municipality, e.g. San Francisco' },
      { name: 'barangay', in: 'query', type: 'string', required: false, description: 'e.g. Poblacion' },
      { name: 'limit', in: 'query', type: 'integer', required: false, description: 'Rows per page (1–1000, default 50)' },
      { name: 'offset', in: 'query', type: 'integer', required: false, description: 'Rows to skip (default 0)' },
    ],
    exampleQuery: 'province=Agusan%20del%20Sur&municipality=San%20Francisco&barangay=Poblacion&limit=10',
  },
  {
    schema: 'applicants',
    table: 'applicants',
    method: 'POST',
    path: '/applicants/register',
    summary: 'Register an applicant (skips duplicates)',
    description:
      'Adds one applicant unless the same person is already in the registry: same date of birth, surname and first name, and the same middle name when both have one (case, spacing and accents ignored). Answers 409 for a duplicate. One call instead of a GET then a POST.',
    parameters: [],
    exampleQuery: '',
    sendsRow: true,
    exampleResponse: { id: '3f6c2a9e-1b4d-4c8a-9e2f-7a5b6c4d3e21' },
    responseStatus: 201,
  },
]

/** The extra endpoints a table offers for the granted methods */
export function customEndpointsFor(resource: ApiResource, methods: readonly ApiMethod[]): ApiCustomEndpoint[] {
  return API_CUSTOM_ENDPOINTS.filter(
    (endpoint) => endpoint.schema === resource.schema_name && endpoint.table === resource.table_name && methods.includes(endpoint.method)
  )
}
