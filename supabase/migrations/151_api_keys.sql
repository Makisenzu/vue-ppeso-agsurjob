-- ════════════════════════════════════════════════════════════════════════════
-- 151 · API keys: outside systems read and write portal data through the public-api Edge Function
-- ════════════════════════════════════════════════════════════════════════════
-- An admin creates a key (Admin → API) and ticks which endpoints it may call: one table and one HTTP method
-- (GET, POST, PATCH, DELETE) at a time. The key is shown once; only its SHA-256 hash is stored.
--
-- The endpoint catalog is read from the database itself (system.api_resource_catalog), so every table in the
-- app schemas is an endpoint as soon as it exists. A table holds personal data when it carries the
-- trg_audit_personal_data trigger (073); the admin page marks those endpoints.
--
-- Every API call is logged in system.api_request_logs (key, method, table, record id, status: no values).
-- Calls on personal-data tables are also written to system.system_audit_logs with actor_role 'api_key', since the
-- audit trigger (073) skips writes without a signed-in user (PRIVACY.md rule 5).
--
-- Tables:    system.api_keys, system.api_key_permissions, system.api_request_logs
-- Functions: system.api_resource_catalog, system.create_api_key, system.set_api_key_permissions,
--            system.revoke_api_key (admin); system.authorize_api_request, system.log_api_request (service role)
-- Retention: api_request_logs, 365 days (system.retention_policies, purged daily by pg_cron)
-- Safe to re-run.

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- ─── 1. Tables ──────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS system.api_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 100),
  -- Shown in the admin list so a key can be recognised without its secret
  key_prefix TEXT NOT NULL UNIQUE,
  key_hash TEXT NOT NULL UNIQUE,
  created_by UUID REFERENCES core.profiles (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ,
  last_used_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ
);

COMMENT ON TABLE system.api_keys IS
  'Keys for the public-api Edge Function (151). The key itself is never stored, only its SHA-256 hash.';

CREATE TABLE IF NOT EXISTS system.api_key_permissions (
  key_id UUID NOT NULL REFERENCES system.api_keys (id) ON DELETE CASCADE,
  schema_name TEXT NOT NULL,
  table_name TEXT NOT NULL,
  method TEXT NOT NULL CHECK (method IN ('GET', 'POST', 'PATCH', 'DELETE')),
  PRIMARY KEY (key_id, schema_name, table_name, method)
);

COMMENT ON TABLE system.api_key_permissions IS
  'Endpoints an API key may call: one table and one HTTP method per row (151).';

CREATE TABLE IF NOT EXISTS system.api_request_logs (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  key_id UUID REFERENCES system.api_keys (id) ON DELETE SET NULL,
  method TEXT NOT NULL,
  schema_name TEXT,
  table_name TEXT,
  record_id TEXT,
  status INT NOT NULL,
  row_count INT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE system.api_request_logs IS
  'One row per public-api call (151): which key, method, table and record, and the HTTP status. Never the data.';

CREATE INDEX IF NOT EXISTS api_request_logs_key_idx ON system.api_request_logs (key_id, created_at DESC);
CREATE INDEX IF NOT EXISTS api_request_logs_created_idx ON system.api_request_logs (created_at);

-- ─── 2. Access: admins read; every write goes through the functions below ───

ALTER TABLE system.api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE system.api_key_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE system.api_request_logs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON system.api_keys, system.api_key_permissions, system.api_request_logs FROM anon, authenticated;
-- key_hash is left out on purpose: not even admins read it back
GRANT SELECT (id, name, key_prefix, created_by, created_at, expires_at, last_used_at, revoked_at)
  ON system.api_keys TO authenticated;
GRANT SELECT ON system.api_key_permissions, system.api_request_logs TO authenticated;

DROP POLICY IF EXISTS admin_select ON system.api_keys;
CREATE POLICY admin_select ON system.api_keys FOR SELECT TO authenticated
  USING ((SELECT core.has_role('admin')));
DROP POLICY IF EXISTS admin_select ON system.api_key_permissions;
CREATE POLICY admin_select ON system.api_key_permissions FOR SELECT TO authenticated
  USING ((SELECT core.has_role('admin')));
DROP POLICY IF EXISTS admin_select ON system.api_request_logs;
CREATE POLICY admin_select ON system.api_request_logs FOR SELECT TO authenticated
  USING ((SELECT core.has_role('admin')));

-- ─── 3. Endpoint catalog ────────────────────────────────────────────────────

/**
 * Every table the API serves. primary_key is set only for a single-column key: tables without one have no
 * /{id} routes, so they get GET (list) and POST only. read_only tables are records the portal must not let an
 * outside system rewrite (the audit trail, consents, data subject requests): GET only.
 */
-- The return type gained column_details: drop an earlier copy first
DROP FUNCTION IF EXISTS system.api_resource_catalog();

CREATE OR REPLACE FUNCTION system.api_resource_catalog()
RETURNS TABLE (
  schema_name TEXT,
  table_name TEXT,
  primary_key TEXT,
  columns TEXT[],
  column_details JSONB,
  has_personal_data BOOLEAN,
  read_only BOOLEAN,
  description TEXT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT (core.has_role('admin') OR coalesce(auth.jwt() ->> 'role', '') = 'service_role') THEN
    RAISE EXCEPTION 'Only admins can view the API catalog' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    n.nspname::TEXT,
    c.relname::TEXT,
    (
      SELECT a.attname::TEXT
      FROM pg_catalog.pg_constraint k
      JOIN pg_catalog.pg_attribute a ON a.attrelid = k.conrelid AND a.attnum = k.conkey[1]
      WHERE k.conrelid = c.oid AND k.contype = 'p' AND cardinality(k.conkey) = 1
    ),
    ARRAY(
      SELECT a.attname::TEXT
      FROM pg_catalog.pg_attribute a
      WHERE a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
      ORDER BY a.attnum
    ),
    -- For the API documentation: type, whether POST must send it, enum labels, the column comment
    coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'name', a.attname,
        'type', pg_catalog.format_type(a.atttypid, a.atttypmod),
        'nullable', NOT a.attnotnull,
        'has_default', a.atthasdef OR a.attidentity <> '',
        'generated', a.attidentity = 'a' OR a.attgenerated <> '',
        'enum_values', (
          SELECT jsonb_agg(e.enumlabel ORDER BY e.enumsortorder)
          FROM pg_catalog.pg_enum e
          WHERE e.enumtypid = a.atttypid
        ),
        'description', pg_catalog.col_description(c.oid, a.attnum)
      ) ORDER BY a.attnum)
      FROM pg_catalog.pg_attribute a
      WHERE a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
    ), '[]'::JSONB),
    EXISTS (
      SELECT 1 FROM pg_catalog.pg_trigger t
      WHERE t.tgrelid = c.oid AND t.tgname = 'trg_audit_personal_data'
    ),
    (n.nspname = 'system' AND c.relname = 'system_audit_logs')
      OR (n.nspname = 'core' AND c.relname IN ('privacy_consents', 'data_subject_requests')),
    pg_catalog.obj_description(c.oid, 'pg_class')
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE c.relkind IN ('r', 'p')
    AND NOT c.relispartition
    AND n.nspname IN ('public', 'core', 'applicants', 'employers', 'jobs', 'esmdd', 'system')
    -- The API never serves its own keys, permissions or logs
    AND NOT (n.nspname = 'system' AND c.relname IN ('api_keys', 'api_key_permissions', 'api_request_logs'))
    AND c.relname NOT LIKE '%backup%'
  ORDER BY n.nspname, c.relname;
END;
$$;

REVOKE ALL ON FUNCTION system.api_resource_catalog() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION system.api_resource_catalog() TO authenticated, service_role;

-- ─── 4. Admin functions ─────────────────────────────────────────────────────

/**
 * Replaces a key's permissions. p_permissions: [{"schema": "esmdd", "table": "tupad", "method": "GET"}, ...].
 * Internal: the admin functions below check the caller first.
 */
CREATE OR REPLACE FUNCTION system.apply_api_key_permissions(p_key_id UUID, p_permissions JSONB)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_bad TEXT;
BEGIN
  IF jsonb_typeof(coalesce(p_permissions, '[]'::JSONB)) <> 'array' THEN
    RAISE EXCEPTION 'Permissions must be a list' USING ERRCODE = '22023';
  END IF;

  -- Each permission must name a catalog table, a known method, a method the table allows
  SELECT concat_ws('.', p ->> 'schema', p ->> 'table') || ' ' || coalesce(p ->> 'method', '?')
  INTO v_bad
  FROM jsonb_array_elements(coalesce(p_permissions, '[]'::JSONB)) AS p
  LEFT JOIN system.api_resource_catalog() r
    ON r.schema_name = p ->> 'schema' AND r.table_name = p ->> 'table'
  WHERE r.table_name IS NULL
    OR coalesce(p ->> 'method', '') NOT IN ('GET', 'POST', 'PATCH', 'DELETE')
    OR (r.read_only AND p ->> 'method' <> 'GET')
    OR (r.primary_key IS NULL AND p ->> 'method' IN ('PATCH', 'DELETE'))
  LIMIT 1;

  IF v_bad IS NOT NULL THEN
    RAISE EXCEPTION 'Not an endpoint the API offers: %', v_bad USING ERRCODE = '22023';
  END IF;

  DELETE FROM system.api_key_permissions WHERE key_id = p_key_id;

  INSERT INTO system.api_key_permissions (key_id, schema_name, table_name, method)
  SELECT DISTINCT p_key_id, p ->> 'schema', p ->> 'table', p ->> 'method'
  FROM jsonb_array_elements(coalesce(p_permissions, '[]'::JSONB)) AS p;
END;
$$;

REVOKE ALL ON FUNCTION system.apply_api_key_permissions(UUID, JSONB) FROM PUBLIC, anon, authenticated;

/** Creates a key and returns it once, in full. Only its hash is kept. */
CREATE OR REPLACE FUNCTION system.create_api_key(
  p_name TEXT,
  p_expires_at TIMESTAMPTZ DEFAULT NULL,
  p_permissions JSONB DEFAULT '[]'::JSONB
)
RETURNS TABLE (id UUID, api_key TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_prefix TEXT := encode(extensions.gen_random_bytes(4), 'hex');
  v_key TEXT;
  v_id UUID;
BEGIN
  IF NOT core.has_role('admin') THEN
    RAISE EXCEPTION 'Only admins can create API keys' USING ERRCODE = '42501';
  END IF;
  IF p_expires_at IS NOT NULL AND p_expires_at <= now() THEN
    RAISE EXCEPTION 'The expiry date must be in the future' USING ERRCODE = '22023';
  END IF;

  v_key := 'agsur_' || v_prefix || '_' || encode(extensions.gen_random_bytes(24), 'hex');

  INSERT INTO system.api_keys (name, key_prefix, key_hash, created_by, expires_at)
  VALUES (btrim(p_name), v_prefix, encode(extensions.digest(v_key, 'sha256'), 'hex'), auth.uid(), p_expires_at)
  RETURNING system.api_keys.id INTO v_id;

  PERFORM system.apply_api_key_permissions(v_id, p_permissions);
  PERFORM system.write_audit_log('API_KEY_CREATE', 'system.api_keys', v_id::TEXT, NULL);

  RETURN QUERY SELECT v_id, v_key;
END;
$$;

REVOKE ALL ON FUNCTION system.create_api_key(TEXT, TIMESTAMPTZ, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION system.create_api_key(TEXT, TIMESTAMPTZ, JSONB) TO authenticated;

CREATE OR REPLACE FUNCTION system.set_api_key_permissions(p_key_id UUID, p_permissions JSONB)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT core.has_role('admin') THEN
    RAISE EXCEPTION 'Only admins can change API keys' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM system.api_keys k WHERE k.id = p_key_id AND k.revoked_at IS NULL) THEN
    RAISE EXCEPTION 'This key is revoked or does not exist' USING ERRCODE = 'P0002';
  END IF;

  PERFORM system.apply_api_key_permissions(p_key_id, p_permissions);
  PERFORM system.write_audit_log('API_KEY_PERMISSIONS', 'system.api_keys', p_key_id::TEXT, NULL);
END;
$$;

REVOKE ALL ON FUNCTION system.set_api_key_permissions(UUID, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION system.set_api_key_permissions(UUID, JSONB) TO authenticated;

/** Revoking is final: a revoked key never works again. Its logs stay. */
CREATE OR REPLACE FUNCTION system.revoke_api_key(p_key_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT core.has_role('admin') THEN
    RAISE EXCEPTION 'Only admins can revoke API keys' USING ERRCODE = '42501';
  END IF;

  UPDATE system.api_keys SET revoked_at = now() WHERE id = p_key_id AND revoked_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This key is already revoked or does not exist' USING ERRCODE = 'P0002';
  END IF;

  PERFORM system.write_audit_log('API_KEY_REVOKE', 'system.api_keys', p_key_id::TEXT, NULL);
END;
$$;

REVOKE ALL ON FUNCTION system.revoke_api_key(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION system.revoke_api_key(UUID) TO authenticated;

-- ─── 5. Edge Function functions (service role only) ─────────────────────────

/**
 * Checks a key for one call. Returns {"status": "ok", "key_id": ...}, or status 'invalid' (unknown, revoked or
 * expired key) or 'forbidden' (the key lacks this endpoint, key_id set so the refusal is logged).
 */
CREATE OR REPLACE FUNCTION system.authorize_api_request(
  p_key_hash TEXT,
  p_schema TEXT,
  p_table TEXT,
  p_method TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_key_id UUID;
BEGIN
  SELECT k.id INTO v_key_id
  FROM system.api_keys k
  WHERE k.key_hash = p_key_hash
    AND k.revoked_at IS NULL
    AND (k.expires_at IS NULL OR k.expires_at > now());

  IF v_key_id IS NULL THEN
    RETURN jsonb_build_object('status', 'invalid');
  END IF;

  UPDATE system.api_keys SET last_used_at = now() WHERE id = v_key_id;

  IF NOT EXISTS (
    SELECT 1 FROM system.api_key_permissions p
    WHERE p.key_id = v_key_id AND p.schema_name = p_schema AND p.table_name = p_table AND p.method = p_method
  ) THEN
    RETURN jsonb_build_object('status', 'forbidden', 'key_id', v_key_id);
  END IF;

  RETURN jsonb_build_object('status', 'ok', 'key_id', v_key_id);
END;
$$;

REVOKE ALL ON FUNCTION system.authorize_api_request(TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION system.authorize_api_request(TEXT, TEXT, TEXT, TEXT) TO service_role;

/**
 * Logs one call. A successful call on a personal-data table is also audited (who: the key; what: the table and
 * record; never the values): GET of one row is a VIEW, a GET list an EXPORT, writes INSERT / UPDATE / DELETE.
 */
CREATE OR REPLACE FUNCTION system.log_api_request(
  p_key_id UUID,
  p_method TEXT,
  p_schema TEXT,
  p_table TEXT,
  p_record_id TEXT,
  p_status INT,
  p_row_count INT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_ip TEXT;
BEGIN
  INSERT INTO system.api_request_logs (key_id, method, schema_name, table_name, record_id, status, row_count)
  VALUES (p_key_id, p_method, p_schema, p_table, p_record_id, p_status, p_row_count);

  IF p_status >= 300 OR p_schema IS NULL OR NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_trigger t
    JOIN pg_catalog.pg_class c ON c.oid = t.tgrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = p_schema AND c.relname = p_table AND t.tgname = 'trg_audit_personal_data'
  ) THEN
    RETURN;
  END IF;

  BEGIN
    v_ip := split_part(current_setting('request.headers', true)::JSONB ->> 'x-forwarded-for', ',', 1);
  EXCEPTION WHEN OTHERS THEN
    v_ip := NULL;
  END;

  INSERT INTO system.system_audit_logs (user_id, actor_role, action, table_name, record_id, new_values, ip_address)
  VALUES (
    NULL,
    'api_key',
    CASE p_method
      WHEN 'GET' THEN CASE WHEN p_record_id IS NULL THEN 'EXPORT' ELSE 'VIEW' END
      WHEN 'POST' THEN 'INSERT'
      WHEN 'PATCH' THEN 'UPDATE'
      ELSE 'DELETE'
    END,
    p_schema || '.' || p_table,
    p_record_id,
    jsonb_build_object('api_key_id', p_key_id, 'rows', p_row_count),
    NULLIF(btrim(v_ip), '')
  );
END;
$$;

REVOKE ALL ON FUNCTION system.log_api_request(UUID, TEXT, TEXT, TEXT, TEXT, INT, INT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION system.log_api_request(UUID, TEXT, TEXT, TEXT, TEXT, INT, INT) TO service_role;

-- ─── 6. Retention ───────────────────────────────────────────────────────────

INSERT INTO system.retention_policies (data_category, keep_days, description) VALUES
  ('api_request_logs', 365, 'Log of calls made with API keys (which key, table and record; no values)')
ON CONFLICT (data_category) DO NOTHING;

CREATE OR REPLACE FUNCTION system.purge_api_request_logs()
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_days INT;
  v_count INT := 0;
BEGIN
  SELECT keep_days INTO v_days FROM system.retention_policies WHERE data_category = 'api_request_logs';
  IF v_days IS NOT NULL THEN
    DELETE FROM system.api_request_logs WHERE created_at < now() - make_interval(days => v_days);
    GET DIAGNOSTICS v_count = ROW_COUNT;
  END IF;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION system.purge_api_request_logs() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION system.purge_api_request_logs() TO service_role;

-- 19:15 UTC = 03:15 Asia/Manila, after personal-data-retention (073)
SELECT cron.schedule('api-request-log-retention', '15 19 * * *', $$SELECT system.purge_api_request_logs();$$);

COMMIT;
