// ==============================================================================
// OpenAPI 3.1 spec for one API key: only the tables and methods that key was granted (migration 172).
// The admin docs (src/helpers/admin/apiDocsHelper.ts) describe the same routes for people; keep them in step.
// ==============================================================================

export interface ColumnDetail {
  name: string
  type: string
  nullable: boolean
  has_default: boolean
  generated: boolean
  enum_values: string[] | null
  description: string | null
}

export interface CatalogResource {
  schema_name: string
  table_name: string
  primary_key: string | null
  columns: string[]
  column_details: ColumnDetail[]
  has_personal_data: boolean
  read_only: boolean
  description: string | null
}

export interface Grant {
  schema: string
  table: string
  method: string
}

type JsonSchema = Record<string, unknown>

const MAX_LIMIT = 1000

/** Methods a table allows: read-only tables GET only; PATCH / DELETE need a single-column key */
function allowedMethods(resource: CatalogResource): string[] {
  if (resource.read_only) return ['GET']
  return resource.primary_key ? ['GET', 'POST', 'PATCH', 'DELETE'] : ['GET', 'POST']
}

function columnSchema(column: ColumnDetail): JsonSchema {
  const isArray = column.type.endsWith('[]')
  const base = column.type.replace(/\[\]$/, '').replace(/\(.*\)/, '').trim()
  let schema: JsonSchema
  if (column.enum_values?.length) schema = { type: 'string', enum: column.enum_values }
  else if (['smallint', 'integer', 'bigint'].includes(base)) schema = { type: 'integer' }
  else if (['numeric', 'real', 'double precision'].includes(base)) schema = { type: 'number' }
  else if (base === 'boolean') schema = { type: 'boolean' }
  else if (base === 'uuid') schema = { type: 'string', format: 'uuid' }
  else if (base === 'date') schema = { type: 'string', format: 'date' }
  else if (base.startsWith('timestamp')) schema = { type: 'string', format: 'date-time' }
  else if (base.startsWith('time')) schema = { type: 'string', format: 'time' }
  else if (base === 'json' || base === 'jsonb') schema = {}
  else schema = { type: 'string' }

  if (isArray) schema = { type: 'array', items: schema }
  if (column.nullable && Object.keys(schema).length) {
    schema = { ...schema, type: [schema.type, 'null'].flat().filter(Boolean) }
    if (Array.isArray(schema.enum)) schema.enum = [...schema.enum, null]
  }
  if (column.description) schema.description = column.description
  if (column.generated) schema.readOnly = true
  return schema
}

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` })

const errorResponse = (description: string) => ({
  description,
  content: { 'application/json': { schema: ref('Error') } },
})

const COMMON_ERRORS = {
  '400': errorResponse('Invalid request or data'),
  '401': errorResponse('Missing, invalid, expired or revoked key'),
  '403': errorResponse('Key not allowed on this endpoint'),
}

export function buildOpenApiSpec(options: {
  serverUrl: string
  keyName: string
  resources: Map<string, CatalogResource>
  grants: Grant[]
}): Record<string, unknown> {
  const granted = new Map<string, Set<string>>()
  for (const grant of options.grants) {
    const key = `${grant.schema}.${grant.table}`
    granted.set(key, (granted.get(key) ?? new Set()).add(grant.method))
  }

  const paths: Record<string, Record<string, unknown>> = {}
  const schemas: Record<string, JsonSchema> = {
    Error: { type: 'object', properties: { error: { type: 'string' } }, required: ['error'] },
  }
  const tags: { name: string; description?: string }[] = []

  for (const [key, methodSet] of [...granted].sort(([a], [b]) => a.localeCompare(b))) {
    const resource = options.resources.get(key)
    if (!resource) continue
    const methods = allowedMethods(resource).filter((method) => methodSet.has(method))
    if (!methods.length) continue

    const name = key
    const pk = resource.primary_key
    const pkColumn = resource.column_details.find((column) => column.name === pk)
    const writable = resource.column_details.filter((column) => !column.generated)

    schemas[name] = {
      type: 'object',
      ...(resource.description ? { description: resource.description } : {}),
      properties: Object.fromEntries(resource.column_details.map((column) => [column.name, columnSchema(column)])),
    }
    if (methods.includes('POST')) {
      schemas[`${name}.create`] = {
        type: 'object',
        properties: Object.fromEntries(writable.map((column) => [column.name, columnSchema(column)])),
        required: writable.filter((column) => !column.nullable && !column.has_default).map((column) => column.name),
      }
    }
    if (methods.includes('PATCH')) {
      schemas[`${name}.update`] = {
        type: 'object',
        properties: Object.fromEntries(writable.map((column) => [column.name, columnSchema(column)])),
      }
    }

    tags.push({
      name,
      ...(resource.description || resource.has_personal_data
        ? {
            description: [resource.description, resource.has_personal_data ? 'Contains personal data.' : null]
              .filter(Boolean)
              .join(' '),
          }
        : {}),
    })

    const listPath = `/${resource.schema_name}/${resource.table_name}`
    const onePath = `${listPath}/{${pk}}`
    const idParameter = pkColumn
      ? { name: pk, in: 'path', required: true, schema: columnSchema({ ...pkColumn, nullable: false, description: null }) }
      : null

    if (methods.includes('GET')) {
      paths[listPath] ??= {}
      paths[listPath].get = {
        tags: [name],
        operationId: `list_${resource.schema_name}_${resource.table_name}`,
        summary: 'List rows',
        parameters: [
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: MAX_LIMIT, default: 50 } },
          { name: 'offset', in: 'query', schema: { type: 'integer', minimum: 0, default: 0 } },
          { name: 'order', in: 'query', description: 'column.asc or column.desc', schema: { type: 'string' } },
          { name: 'select', in: 'query', description: 'Columns to return, comma-separated', schema: { type: 'string' } },
          // Every other query parameter is an equals filter on a column
          ...resource.columns
            .filter((column) => !['limit', 'offset', 'order', 'select'].includes(column))
            .map((column) => ({ name: column, in: 'query', description: 'Equals filter', schema: { type: 'string' } })),
        ],
        responses: {
          '200': {
            description: 'A page of rows and the total count',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    data: { type: 'array', items: ref(name) },
                    count: { type: ['integer', 'null'] },
                    limit: { type: 'integer' },
                    offset: { type: 'integer' },
                  },
                },
              },
            },
          },
          ...COMMON_ERRORS,
        },
      }
      if (idParameter) {
        paths[onePath] ??= {}
        paths[onePath].get = {
          tags: [name],
          operationId: `get_${resource.schema_name}_${resource.table_name}`,
          summary: 'Get one row',
          parameters: [idParameter],
          responses: {
            '200': {
              description: 'The row',
              content: { 'application/json': { schema: { type: 'object', properties: { data: ref(name) } } } },
            },
            ...COMMON_ERRORS,
            '404': errorResponse('Record not found'),
          },
        }
      }
    }

    // GET /applicants/by-location (173): see CUSTOM_ROUTES in index.ts
    if (key === 'applicants.applicants' && methods.includes('GET')) {
      const text = (param: string, description: string) => ({ name: param, in: 'query', description, schema: { type: 'string' } })
      paths['/applicants/by-location'] = {
        get: {
          tags: [name],
          operationId: 'list_applicants_by_location',
          summary: 'List applicants by location',
          description:
            'Applicants whose address is in the given province, municipality and barangay. Send at least one. Names match regardless of case, spacing or "City of". Newest first.',
          parameters: [
            text('province', 'e.g. Agusan del Sur'),
            text('municipality', 'City or municipality, e.g. San Francisco'),
            text('barangay', 'e.g. Poblacion'),
            { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: MAX_LIMIT, default: 50 } },
            { name: 'offset', in: 'query', schema: { type: 'integer', minimum: 0, default: 0 } },
          ],
          responses: {
            '200': {
              description: 'A page of applicants and the total count',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      data: { type: 'array', items: ref(name) },
                      count: { type: 'integer' },
                      limit: { type: 'integer' },
                      offset: { type: 'integer' },
                    },
                  },
                },
              },
            },
            ...COMMON_ERRORS,
          },
        },
      }
    }

    // POST /applicants/register (178): see CUSTOM_ROUTES in index.ts
    if (key === 'applicants.applicants' && methods.includes('POST')) {
      paths['/applicants/register'] = {
        post: {
          tags: [name],
          operationId: 'register_applicant',
          summary: 'Register an applicant (skips duplicates)',
          description:
            'Adds one applicant unless the same person is already in the registry: same date of birth, surname and first name, and the same middle name when both have one (case, spacing and accents ignored). One call instead of a GET then a POST.',
          requestBody: { required: true, content: { 'application/json': { schema: ref(name) } } },
          responses: {
            '201': {
              description: 'Added',
              content: { 'application/json': { schema: { type: 'object', properties: { id: { type: 'string' } } } } },
            },
            '409': errorResponse('Already in the registry'),
            ...COMMON_ERRORS,
          },
        },
      }
    }

    if (methods.includes('POST')) {
      paths[listPath] ??= {}
      paths[listPath].post = {
        tags: [name],
        operationId: `create_${resource.schema_name}_${resource.table_name}`,
        summary: 'Create rows',
        description: 'Send an object or an array of objects. Bodies up to 1 MB.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { oneOf: [ref(`${name}.create`), { type: 'array', items: ref(`${name}.create`) }] },
            },
          },
        },
        responses: {
          '201': {
            description: 'The saved rows',
            content: { 'application/json': { schema: { type: 'object', properties: { data: { type: 'array', items: ref(name) } } } } },
          },
          ...COMMON_ERRORS,
          '413': errorResponse('Body over 1 MB'),
        },
      }
    }

    if (methods.includes('PATCH') && idParameter) {
      paths[onePath] ??= {}
      paths[onePath].patch = {
        tags: [name],
        operationId: `update_${resource.schema_name}_${resource.table_name}`,
        summary: 'Update one row',
        description: 'Send only the fields to change.',
        parameters: [idParameter],
        requestBody: { required: true, content: { 'application/json': { schema: ref(`${name}.update`) } } },
        responses: {
          '200': {
            description: 'The updated row',
            content: { 'application/json': { schema: { type: 'object', properties: { data: ref(name) } } } },
          },
          ...COMMON_ERRORS,
          '404': errorResponse('Record not found'),
        },
      }
    }

    if (methods.includes('DELETE') && idParameter) {
      paths[onePath] ??= {}
      paths[onePath].delete = {
        tags: [name],
        operationId: `delete_${resource.schema_name}_${resource.table_name}`,
        summary: 'Delete one row',
        description: 'Cannot be undone.',
        parameters: [idParameter],
        responses: {
          '200': {
            description: 'The id of the deleted row',
            content: { 'application/json': { schema: { type: 'object', properties: { deleted: { type: 'string' } } } } },
          },
          ...COMMON_ERRORS,
          '404': errorResponse('Record not found'),
        },
      }
    }
  }

  return {
    openapi: '3.1.0',
    info: {
      title: 'AGSURJOBS API',
      version: '1',
      description: `Endpoints granted to ${options.keyName}. Call from a server only. Every call is logged; data values are never logged.`,
    },
    servers: [{ url: options.serverUrl }],
    security: [{ apiKey: [] }],
    tags,
    paths,
    components: {
      securitySchemes: { apiKey: { type: 'apiKey', in: 'header', name: 'x-api-key' } },
      schemas,
    },
  }
}
