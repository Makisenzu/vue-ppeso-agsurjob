-- =============================================================================
-- 175: Faster API key checks: write last_used_at at most once a minute
-- =============================================================================
-- system.authorize_api_request (151) and system.api_key_grants (172) ran an UPDATE of the key's last_used_at on
-- every call. That is a write (WAL, a dead tuple) per request, and parallel calls with one key queued on the
-- row lock. "Last used" is shown to the minute, so it is now refreshed only when it is a minute old or more.
-- The check itself is one indexed lookup (key_hash is UNIQUE; permissions are found by their primary key).
-- Return values are unchanged.
-- =============================================================================

BEGIN;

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
  v_last_used TIMESTAMPTZ;
  v_allowed BOOLEAN;
BEGIN
  SELECT k.id, k.last_used_at,
         EXISTS (
           SELECT 1 FROM system.api_key_permissions p
           WHERE p.key_id = k.id AND p.schema_name = p_schema AND p.table_name = p_table AND p.method = p_method
         )
    INTO v_key_id, v_last_used, v_allowed
  FROM system.api_keys k
  WHERE k.key_hash = p_key_hash
    AND k.revoked_at IS NULL
    AND (k.expires_at IS NULL OR k.expires_at > now());

  IF v_key_id IS NULL THEN
    RETURN jsonb_build_object('status', 'invalid');
  END IF;

  IF v_last_used IS NULL OR v_last_used < now() - INTERVAL '1 minute' THEN
    UPDATE system.api_keys SET last_used_at = now() WHERE id = v_key_id;
  END IF;

  RETURN jsonb_build_object('status', CASE WHEN v_allowed THEN 'ok' ELSE 'forbidden' END, 'key_id', v_key_id);
END;
$$;

REVOKE ALL ON FUNCTION system.authorize_api_request(TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION system.authorize_api_request(TEXT, TEXT, TEXT, TEXT) TO service_role;

CREATE OR REPLACE FUNCTION system.api_key_grants(p_key_hash TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_key_id UUID;
  v_name TEXT;
  v_last_used TIMESTAMPTZ;
BEGIN
  SELECT k.id, k.name, k.last_used_at INTO v_key_id, v_name, v_last_used
  FROM system.api_keys k
  WHERE k.key_hash = p_key_hash
    AND k.revoked_at IS NULL
    AND (k.expires_at IS NULL OR k.expires_at > now());

  IF v_key_id IS NULL THEN
    RETURN jsonb_build_object('status', 'invalid');
  END IF;

  IF v_last_used IS NULL OR v_last_used < now() - INTERVAL '1 minute' THEN
    UPDATE system.api_keys SET last_used_at = now() WHERE id = v_key_id;
  END IF;

  RETURN jsonb_build_object(
    'status', 'ok',
    'key_id', v_key_id,
    'name', v_name,
    'permissions', coalesce((
      SELECT jsonb_agg(
        jsonb_build_object('schema', p.schema_name, 'table', p.table_name, 'method', p.method)
        ORDER BY p.schema_name, p.table_name, p.method
      )
      FROM system.api_key_permissions p
      WHERE p.key_id = v_key_id
    ), '[]'::JSONB)
  );
END;
$$;

REVOKE ALL ON FUNCTION system.api_key_grants(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION system.api_key_grants(TEXT) TO service_role;

COMMIT;
