# Supabase Edge Function: `public-api`

The portal's data API for outside systems. Every table in the app schemas (`public`, `core`, `applicants`,
`employers`, `jobs`, `esmdd`, `system`) is an endpoint. A key reaches only the tables and methods an admin
ticked for it under **Admin → API** (migration `151_api_keys.sql`).

## Deploy

```bash
supabase db push                                   # migration 151
supabase functions deploy public-api --no-verify-jwt
```

`--no-verify-jwt` is required: callers send an API key, not a Supabase session. The function checks the key
itself. It uses `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, which Supabase sets.

Every schema above must be in **Project Settings → Data API → Exposed schemas**, and `service_role` needs
table privileges in it (it does for the schemas the app already uses).

## Calls

Send the key in `x-api-key`, from a server only (the function sends no CORS headers).

| Method   | Path                          | Does                                   |
| -------- | ----------------------------- | -------------------------------------- |
| `GET`    | `/{schema}/{table}`           | List rows                              |
| `GET`    | `/{schema}/{table}/{id}`      | One row by its primary key             |
| `POST`   | `/{schema}/{table}`           | Insert a JSON object or array          |
| `PATCH`  | `/{schema}/{table}/{id}`      | Update one row with a JSON object      |
| `DELETE` | `/{schema}/{table}/{id}`      | Delete one row                         |

List parameters: `limit` (1–1000, default 50), `offset`, `order=column.asc|desc`, `select=col1,col2`, and any
`column=value` as an equals filter. Unknown columns are refused.

Tables without a single-column primary key have no `/{id}` routes. The audit trail, privacy consents and data
subject requests are read-only.

```bash
curl "https://<project>.supabase.co/functions/v1/public-api/esmdd/tupad?limit=10" \
  -H "x-api-key: agsur_xxxxxxxx_..."
```

## Logging and privacy

Every call with a known key goes to `system.api_request_logs` (key, method, table, record id, status, row count;
never values), kept 365 days. Successful calls on tables with personal data are also written to
`system.system_audit_logs` with `actor_role = 'api_key'`.

Before a key gets personal-data endpoints, PRIVACY.md rule 8 applies: a processing or data sharing agreement
with the receiving system and a line in the Privacy Notice (with a version bump).
