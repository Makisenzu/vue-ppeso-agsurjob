# Supabase Edge Function: `public-api`

The portal's data API for outside systems. Every table in the app schemas (`public`, `core`, `applicants`,
`employers`, `jobs`, `esmdd`, `system`) is an endpoint. A key reaches only the tables and methods an admin
ticked for it under **Admin → API** (migration `151_api_keys.sql`).

## Deploy

```bash
supabase db push                                   # migrations 151, 172 and 173
supabase functions deploy public-api --no-verify-jwt
```

`--no-verify-jwt` is required: callers send an API key, not a Supabase session. The function checks the key
itself. It uses `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, which Supabase sets.

Every schema above must be in **Project Settings → Data API → Exposed schemas**, and `service_role` needs
table privileges in it (it does for the schemas the app already uses).

## Calls

Send the key in `x-api-key`, from a server only (the function sends no CORS headers). Every route starts with
the API version, `/v1`; a breaking change would get `/v2` next to it.

| Method   | Path                          | Does                                              |
| -------- | ----------------------------- | ------------------------------------------------- |
| `GET`    | `/v1/{schema}/{table}`        | List rows                                         |
| `GET`    | `/v1/{schema}/{table}/{id}`   | One row by its primary key                        |
| `POST`   | `/v1/{schema}/{table}`        | Insert a JSON object or array                     |
| `PATCH`  | `/v1/{schema}/{table}/{id}`   | Update one row with a JSON object                 |
| `DELETE` | `/v1/{schema}/{table}/{id}`   | Delete one row                                    |
| `GET`    | `/v1/openapi.json`            | OpenAPI 3.1 spec of only what the calling key may do |
| `GET`    | `/v1/applicants/by-location`  | Applicants by `province`, `municipality`, `barangay` (at least one; plus `limit`, `offset`). Needs `GET` on `applicants.applicants` |
| `POST`   | `/v1/applicants/register`     | One applicant, unless the same person (birthdate, surname, first name, middle name when both have one) is already there: `201 { id }` or `409`. Needs `POST` on `applicants.applicants` (migration 178) |

List parameters: `limit` (1–1000, default 50), `offset`, `order=column.asc|desc`, `select=col1,col2`, and any
`column=value` as an equals filter. Unknown columns are refused.

`/v1/applicants/by-location` matches the address's province, town and barangay through the indexed
`province_key`, `municipality_key` and `barangay_key` columns (migration 173), so case, spacing and "City of"
don't matter. Each extra route is listed in `CUSTOM_ROUTES` (index.ts), `openapi.ts` and
`src/helpers/admin/apiCustomEndpoints.ts`.

Tables without a single-column primary key have no `/{id}` routes. The audit trail, privacy consents and data
subject requests are read-only.

```bash
curl "https://<project>.supabase.co/functions/v1/public-api/v1/esmdd/tupad?limit=10" \
  -H "x-api-key: agsur_xxxxxxxx_..."
```

## Documentation for a partner

A partner gets docs for its own key only, never the full catalog:

- **Admin → API → Documentation**, pick the key under *Docs for*: the pages show only its tables and methods.
  **Download docs** (there, or on the key's page) saves one self-contained HTML file to send them. The key
  itself is never in it.
- `GET /v1/openapi.json` with their key returns the same scope as an OpenAPI spec (`system.api_key_grants`,
  migration 172), for Postman, Swagger UI or a client generator.

Granting the key more endpoints grows both; re-download the HTML after a change.

## Speed

- One Supabase client per instance; the table catalog is cached 5 minutes per instance and loaded once even
  when cold requests arrive together. The key check and the catalog load run in parallel.
- The request log (and the personal-data audit row) is written after the response is sent
  (`EdgeRuntime.waitUntil`), so it adds no time to a call.
- A key's `last_used_at` is written at most once a minute (migration 175), not on every call.
- `/v1/applicants/by-location` counts from the location indexes and turns only the returned page into JSON
  (migration 176).
- List filters (`?column=value`) and `order` on a column without an index scan the table: index any column a
  partner filters or sorts on.

## Logging and privacy

Every call with a known key goes to `system.api_request_logs` (key, method, table, record id, status, row count;
never values), kept 365 days. Successful calls on tables with personal data are also written to
`system.system_audit_logs` with `actor_role = 'api_key'`.

Before a key gets personal-data endpoints, PRIVACY.md rule 8 applies: a processing or data sharing agreement
with the receiving system and a line in the Privacy Notice (with a version bump).
