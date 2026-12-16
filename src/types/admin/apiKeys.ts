export const API_METHODS = ['GET', 'POST', 'PATCH', 'DELETE'] as const
export type ApiMethod = (typeof API_METHODS)[number]

/** A row of system.api_keys (migration 151); the hash is never readable */
export interface ApiKeyRow {
  id: string
  name: string
  key_prefix: string
  created_by: string | null
  created_at: string
  expires_at: string | null
  last_used_at: string | null
  revoked_at: string | null
  permission_count: number
}

export type ApiKeyStatus = 'Active' | 'Expired' | 'Revoked'

/** One column of a table, as the API documentation shows it */
export interface ApiColumn {
  name: string
  /** Postgres type, e.g. "uuid", "text", "timestamp with time zone", "integer[]" */
  type: string
  nullable: boolean
  has_default: boolean
  /** Set by the database (identity / generated column): never sent in POST or PATCH */
  generated: boolean
  enum_values: string[] | null
  description: string | null
}

/** A row of system.api_resource_catalog(): one table the API serves */
export interface ApiResource {
  schema_name: string
  table_name: string
  primary_key: string | null
  columns: string[]
  column_details: ApiColumn[]
  has_personal_data: boolean
  read_only: boolean
  description: string | null
}

/** A table as one key's documentation shows it: only the methods granted to that key */
export interface ApiScopedResource {
  resource: ApiResource
  methods: ApiMethod[]
}

/** One endpoint a key may call */
export interface ApiPermission {
  schema: string
  table: string
  method: ApiMethod
}

/** A row of system.api_request_logs */
export interface ApiRequestLog {
  id: number
  method: string
  schema_name: string | null
  table_name: string | null
  record_id: string | null
  status: number
  row_count: number | null
  created_at: string
}

/** One HTTP route of the public-api Edge Function */
export interface ApiEndpoint {
  method: ApiMethod
  path: string
  summary: string
}

export type ApiCodeLanguage = 'curl' | 'javascript' | 'python'

export interface ApiParameter {
  name: string
  in: 'path' | 'query' | 'header'
  type: string
  required: boolean
  description: string
}

/** Everything the reference page shows for one endpoint */
export interface ApiEndpointDoc extends ApiEndpoint {
  id: string
  description: string
  parameters: ApiParameter[]
  requestBody: string | null
  response: string
  responseStatus: number
  /** curl / JavaScript / Python versions of the same call */
  examples: Record<ApiCodeLanguage, string>
}
