-- =============================================================================
-- 172: API key grants, for the per-key OpenAPI spec
-- =============================================================================
-- GET /public-api/v1/openapi.json documents only what the calling key may do. The Edge Function needs the key's
-- grants in one call, without naming a table first (authorize_api_request checks one endpoint at a time).
--
-- Functions: system.api_key_grants (service role only)
-- =============================================================================

BEGIN;

/**
 * Returns {"status": "ok", "key_id": ..., "name": ..., "permissions": [{"schema", "table", "method"}, ...]},
 * or {"status": "invalid"} for an unknown, revoked or expired key. Marks the key as used.
 */
CREATE OR REPLACE FUNCTION system.api_key_grants(p_key_hash TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_key_id UUID;
  v_name TEXT;
BEGIN
  SELECT k.id, k.name INTO v_key_id, v_name
  FROM system.api_keys k
  WHERE k.key_hash = p_key_hash
    AND k.revoked_at IS NULL
    AND (k.expires_at IS NULL OR k.expires_at > now());

  IF v_key_id IS NULL THEN
    RETURN jsonb_build_object('status', 'invalid');
  END IF;

  UPDATE system.api_keys SET last_used_at = now() WHERE id = v_key_id;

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

COMMENT ON FUNCTION system.api_key_grants(TEXT) IS
  'For the public-api Edge Function (172): one key''s grants, to build the OpenAPI spec for that key only.';

REVOKE ALL ON FUNCTION system.api_key_grants(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION system.api_key_grants(TEXT) TO service_role;

COMMIT;
