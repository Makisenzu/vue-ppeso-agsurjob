import { API_BASE_URL, endpointsFor } from '@/helpers/admin/apiKeyHelper'
import {
  API_LIST_PARAMETERS,
  API_LIST_RESPONSE_EXAMPLE,
  API_SCHEMA_DESCRIPTIONS,
  API_STATUS_CODES,
  endpointDocsFor,
  errorExample,
  exampleResource,
  fieldDocsFor,
  listExample,
  quickStartExamples,
} from '@/helpers/admin/apiDocsHelper'
import type { ApiCodeLanguage, ApiScopedResource } from '@/types/admin/apiKeys'

/**
 * One key's API documentation as a single HTML file to send to the partner system.
 * Only the tables and methods granted to the key are in it; the key itself never is.
 */
export interface ApiDocsExportInput {
  keyName: string
  /** Already formatted for display (MM/DD/YYYY) */
  generatedOn: string
  scoped: ApiScopedResource[]
}

const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')

const LANGUAGE_LABELS: Record<ApiCodeLanguage, string> = { curl: 'cURL', javascript: 'JavaScript', python: 'Python' }

const code = (value: string, label?: string) =>
  `<div class="code">${label ? `<div class="code-label">${escapeHtml(label)}</div>` : ''}<pre><code>${escapeHtml(value)}</code></pre></div>`

const table = (headers: { text: string; left?: boolean }[], rows: { html: string; left?: boolean }[][]) =>
  `<table><thead><tr>${headers.map((h) => `<th${h.left ? ' class="left"' : ''}>${escapeHtml(h.text)}</th>`).join('')}</tr></thead><tbody>${rows
    .map((row) => `<tr>${row.map((cell) => `<td${cell.left ? ' class="left"' : ''}>${cell.html}</td>`).join('')}</tr>`)
    .join('')}</tbody></table>`

const anchor = (schema: string, tableName: string) => `${schema}-${tableName}`

const badge = (text: string, kind: string) => `<span class="badge ${kind}">${escapeHtml(text)}</span>`

function examplesBlock(examples: Record<ApiCodeLanguage, string>): string {
  return (Object.keys(LANGUAGE_LABELS) as ApiCodeLanguage[])
    .map((language, index) =>
      index === 0
        ? code(examples[language], `Request (${LANGUAGE_LABELS[language]})`)
        : `<details class="lang"><summary>${LANGUAGE_LABELS[language]}</summary>${code(examples[language])}</details>`
    )
    .join('')
}

function resourceSection({ resource, methods }: ApiScopedResource): string {
  const name = `${resource.schema_name}.${resource.table_name}`
  const description = resource.description || API_SCHEMA_DESCRIPTIONS[resource.schema_name] || ''
  const fields = fieldDocsFor(resource)
  const endpoints = endpointDocsFor(resource, methods)

  const fieldRows = fields.map((field) => [
    { html: `<code>${escapeHtml(field.name)}</code>${field.isPrimaryKey ? ' ' + badge('PK', 'muted') : ''}`, left: true },
    { html: `<code>${escapeHtml(field.type)}</code>` },
    { html: escapeHtml(field.usage) },
    { html: escapeHtml(field.notes || '—'), left: true },
  ])

  const endpointHtml = endpoints
    .map((endpoint) => {
      const parameters = endpoint.parameters.filter((parameter) => parameter.in !== 'header')
      return `<details class="endpoint">
  <summary class="endpoint-head">${badge(endpoint.method, endpoint.method.toLowerCase())} <code>${escapeHtml(endpoint.path)}</code></summary>
  <div class="endpoint-body">
  <p><strong>${escapeHtml(endpoint.summary)}.</strong> ${escapeHtml(endpoint.description)}</p>
  ${
    parameters.length
      ? table(
          [{ text: 'Parameter', left: true }, { text: 'Type' }, { text: 'Use', left: true }],
          parameters.map((parameter) => [
            { html: `<code>${escapeHtml(parameter.name)}</code>${parameter.required ? '<span class="req">*</span>' : ''}`, left: true },
            { html: `<code>${escapeHtml(parameter.type)}</code>` },
            { html: escapeHtml(parameter.description), left: true },
          ])
        )
      : ''
  }
  ${endpoint.requestBody ? code(endpoint.requestBody, 'Body') : ''}
  ${examplesBlock(endpoint.examples)}
  ${code(endpoint.response, `Response ${endpoint.responseStatus}`)}
  </div>
</details>`
    })
    .join('\n')

  return `<section id="${anchor(resource.schema_name, resource.table_name)}" class="resource">
  <h2><code>${escapeHtml(name)}</code> ${resource.has_personal_data ? badge('Personal data', 'warn') : ''} ${resource.read_only ? badge('Read-only', 'muted') : ''}</h2>
  ${description ? `<p class="muted">${escapeHtml(description)}</p>` : ''}
  <p class="small muted">${resource.primary_key ? `Primary key: <code>${escapeHtml(resource.primary_key)}</code>` : 'No primary key: list and create only.'}</p>
  <h3>Fields</h3>
  ${table([{ text: 'Field', left: true }, { text: 'Type' }, { text: 'On create' }, { text: 'Notes', left: true }], fieldRows)}
  <h3>Endpoints</h3>
  ${endpointHtml}
</section>`
}

export function buildApiDocsHtml({ keyName, generatedOn, scoped }: ApiDocsExportInput): string {
  const example = exampleResource(scoped)
  const quickStart = quickStartExamples(example)
  const hasList = scoped.some((item) => item.methods.includes('GET'))
  const hasPersonalData = scoped.some((item) => item.resource.has_personal_data)
  const endpointCount = scoped.reduce((sum, item) => sum + endpointsFor(item.resource, item.methods).length, 0)

  const index = scoped
    .map(
      ({ resource, methods }) =>
        `<li><a href="#${anchor(resource.schema_name, resource.table_name)}"><code>${escapeHtml(`${resource.schema_name}.${resource.table_name}`)}</code></a> <span class="muted small">${methods.join(', ')}</span></li>`
    )
    .join('')

  const title = `AGSURJOBS API: ${keyName}`

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
  :root { color-scheme: light; --fg: #0f172a; --muted: #64748b; --line: #e2e8f0; --soft: #f8fafc; }
  * { box-sizing: border-box; }
  body { margin: 0; font: 14px/1.55 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: var(--fg); background: #fff; }
  main { max-width: 960px; margin: 0 auto; padding: 32px 20px 64px; }
  h1 { font-size: 28px; margin: 0 0 4px; }
  h2 { font-size: 20px; margin: 40px 0 8px; padding-top: 8px; border-top: 1px solid var(--line); }
  h3 { font-size: 15px; margin: 20px 0 8px; }
  code, pre { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 12px; }
  .muted { color: var(--muted); } .small { font-size: 12px; }
  .code { border: 1px solid var(--line); border-radius: 6px; background: var(--soft); margin: 8px 0; overflow: hidden; }
  .code-label { font-size: 11px; color: var(--muted); padding: 4px 10px; border-bottom: 1px solid var(--line); }
  pre { margin: 0; padding: 10px; overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; margin: 8px 0; font-size: 13px; }
  th, td { border-bottom: 1px solid var(--line); padding: 6px 8px; text-align: center; vertical-align: top; }
  th { font-size: 12px; color: var(--muted); font-weight: 600; }
  th.left, td.left { text-align: left; }
  .badge { display: inline-block; font: 600 11px/1.6 ui-monospace, monospace; padding: 0 6px; border-radius: 4px; border: 1px solid var(--line); vertical-align: middle; }
  .get { color: #0369a1; border-color: #7dd3fc; background: #f0f9ff; }
  .post { color: #047857; border-color: #6ee7b7; background: #ecfdf5; }
  .patch, .warn { color: #b45309; border-color: #fcd34d; background: #fffbeb; }
  .delete { color: #b91c1c; border-color: #fca5a5; background: #fef2f2; }
  .muted.badge { color: var(--muted); }
  .endpoint { border: 1px solid var(--line); border-radius: 8px; margin: 12px 0; }
  .endpoint-head { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; padding: 12px 14px; cursor: pointer; list-style: none; border-radius: 8px; }
  .endpoint-head::-webkit-details-marker { display: none; }
  .endpoint-head:hover { background: var(--soft); }
  .endpoint-head::after { content: "▾"; margin-left: auto; color: var(--muted); transition: transform .15s; }
  .endpoint[open] > .endpoint-head::after { transform: rotate(180deg); }
  .endpoint-body { padding: 0 14px 12px; }
  .endpoint p { margin: 8px 0; }
  .req { color: #b91c1c; }
  details.lang summary { cursor: pointer; font-size: 12px; color: var(--muted); margin: 4px 0; }
  .toolbar { display: flex; gap: 8px; justify-content: flex-end; margin: 8px 0; }
  .toolbar button { font: inherit; font-size: 12px; padding: 4px 10px; border: 1px solid var(--line); border-radius: 6px; background: #fff; cursor: pointer; }
  .toolbar button:hover { background: var(--soft); }
  ul.index { columns: 2; padding-left: 18px; } ul.index li { break-inside: avoid; margin: 2px 0; }
  @media (max-width: 640px) { ul.index { columns: 1; } }
  @media print { .toolbar, details.lang > summary { display: none; } .code { break-inside: avoid; } }
</style>
</head>
<body>
<main>
<h1>AGSURJOBS API</h1>
<p class="muted">For <strong>${escapeHtml(keyName)}</strong> · ${scoped.length} resources, ${endpointCount} endpoints · Generated ${escapeHtml(generatedOn)}</p>
${code(API_BASE_URL, 'Base URL')}
${code(quickStart.curl, 'Quick start')}

<h2 id="authentication">Authentication</h2>
<p>Send your key in the <code>x-api-key</code> header. Call from a server only: the API sends no CORS headers, so browser pages can't use a key.</p>
${code('x-api-key: agsur_1a2b3c4d_••••••••', 'Header')}
<ul>
  <li>Your key works only on the endpoints listed in this document.</li>
  <li>Keep the key secret. If it is exposed, ask the Provincial PESO to revoke it and issue a new one.</li>
</ul>

<h2 id="openapi">OpenAPI spec</h2>
<p>The same endpoints as an OpenAPI 3.1 spec, for Postman, Swagger UI or a client generator:</p>
${code(`curl "${API_BASE_URL}/openapi.json" \\\n  -H "x-api-key: $AGSURJOBS_API_KEY"`, 'Request')}

${
  hasList
    ? `<h2 id="listing">Filters and paging</h2>
${table(
  [{ text: 'Parameter', left: true }, { text: 'Type' }, { text: 'Use', left: true }],
  API_LIST_PARAMETERS.map((parameter) => [
    { html: `<code>${escapeHtml(parameter.name)}</code>`, left: true },
    { html: `<code>${escapeHtml(parameter.type)}</code>` },
    { html: escapeHtml(parameter.description), left: true },
  ])
)}
${code(listExample(example), 'Example')}
${code(API_LIST_RESPONSE_EXAMPLE, 'Response')}`
    : ''
}

<h2 id="errors">Errors</h2>
${table(
  [{ text: 'Status' }, { text: 'Meaning', left: true }],
  API_STATUS_CODES.map((status) => [{ html: `<code>${status.status}</code>` }, { html: escapeHtml(status.meaning), left: true }])
)}
${code(errorExample(example), 'Error body')}

<h2 id="privacy">Personal data</h2>
<ul>
  ${hasPersonalData ? `<li>${badge('Personal data', 'warn')} endpoints are covered by your data sharing agreement with the Provincial PESO. Use the data only for the purposes it names.</li>` : ''}
  <li>Every call is logged with the key, endpoint and status. Data values are never logged.</li>
</ul>

<h2 id="resources">Resources</h2>
<ul class="index">${index}</ul>

<div class="toolbar">
  <button type="button" data-toggle="open">Expand all</button>
  <button type="button" data-toggle="close">Collapse all</button>
</div>

${scoped.map(resourceSection).join('\n')}
</main>
<script>
  // Endpoints start collapsed; expand them all to read or print the whole reference
  const setAll = (open) => document.querySelectorAll('details').forEach((item) => { item.open = open })
  document.querySelectorAll('[data-toggle]').forEach((button) => {
    button.addEventListener('click', () => setAll(button.dataset.toggle === 'open'))
  })
  window.addEventListener('beforeprint', () => setAll(true))
</script>
</body>
</html>
`
}

/** Saves the HTML as a file in the browser */
export function downloadApiDocsHtml(html: string, keyName: string): void {
  const safeName = keyName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'api'
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `agsurjobs-api-${safeName}.html`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
