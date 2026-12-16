-- =============================================================================
-- 176: Faster GET /public-api/v1/applicants/by-location
-- =============================================================================
-- 173 counted with count(*) OVER () in the page query. A window over every match makes Postgres build to_jsonb
-- of the whole row for EVERY matching applicant, then keep only one page; and ORDER BY created_at DESC NULLS
-- LAST did not match the indexes (DESC is NULLS FIRST), so all matches were sorted on every call.
-- Now:
--   * the total is a separate count(*) on the location keys alone (an index-only scan);
--   * the page walks an index already in (created_at DESC NULLS LAST, id) order and stops after offset + limit
--     rows, so only the returned rows are read and turned into JSON.
-- Same parameters, rows, order and response as 173.
-- =============================================================================

BEGIN;

-- Index order = the endpoint's order, for each filter the endpoint takes
DROP INDEX IF EXISTS applicants.idx_applicants_location_created;
DROP INDEX IF EXISTS applicants.idx_applicants_province_created;

CREATE INDEX IF NOT EXISTS idx_applicants_town_brgy_newest
  ON applicants.applicants (municipality_key, barangay_key, created_at DESC NULLS LAST, id);
CREATE INDEX IF NOT EXISTS idx_applicants_town_newest
  ON applicants.applicants (municipality_key, created_at DESC NULLS LAST, id);
CREATE INDEX IF NOT EXISTS idx_applicants_province_newest
  ON applicants.applicants (province_key, created_at DESC NULLS LAST, id);
-- A barangay asked for without its town (barangay names repeat across towns, so this is the rare case)
CREATE INDEX IF NOT EXISTS idx_applicants_brgy_newest
  ON applicants.applicants (barangay_key, created_at DESC NULLS LAST, id);

CREATE OR REPLACE FUNCTION applicants.api_applicants_by_location(
  p_province TEXT DEFAULT NULL,
  p_municipality TEXT DEFAULT NULL,
  p_barangay TEXT DEFAULT NULL,
  p_limit INT DEFAULT 50,
  p_offset INT DEFAULT 0
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_province TEXT := core.normalize_place(p_province);
  v_municipality TEXT := core.normalize_place(p_municipality);
  v_barangay TEXT := core.normalize_place(p_barangay);
  v_limit INT := least(greatest(coalesce(p_limit, 50), 1), 1000);
  v_offset INT := greatest(coalesce(p_offset, 0), 0);
  v_count BIGINT;
  v_rows JSONB;
BEGIN
  IF v_province IS NULL AND v_municipality IS NULL AND v_barangay IS NULL THEN
    RAISE EXCEPTION 'Filter by at least one of province, municipality or barangay.' USING ERRCODE = '22023';
  END IF;

  -- The total: reads only the location keys
  SELECT count(*) INTO v_count
  FROM applicants.applicants a
  WHERE (v_province IS NULL OR a.province_key = v_province)
    AND (v_municipality IS NULL OR a.municipality_key = v_municipality)
    AND (v_barangay IS NULL OR a.barangay_key = v_barangay);

  -- One page, in index order; whole rows (as JSON) only for these
  IF v_offset < v_count THEN
    SELECT coalesce(jsonb_agg(to_jsonb(page) ORDER BY page.created_at DESC NULLS LAST, page.id), '[]'::JSONB)
      INTO v_rows
    FROM (
      SELECT a.*
      FROM applicants.applicants a
      WHERE (v_province IS NULL OR a.province_key = v_province)
        AND (v_municipality IS NULL OR a.municipality_key = v_municipality)
        AND (v_barangay IS NULL OR a.barangay_key = v_barangay)
      ORDER BY a.created_at DESC NULLS LAST, a.id
      LIMIT v_limit OFFSET v_offset
    ) page;
  END IF;

  RETURN jsonb_build_object(
    'data', coalesce(v_rows, '[]'::JSONB),
    'count', v_count,
    'limit', v_limit,
    'offset', v_offset
  );
END;
$$;

COMMENT ON FUNCTION applicants.api_applicants_by_location(TEXT, TEXT, TEXT, INT, INT) IS
  'GET /public-api/v1/applicants/by-location (173, 176): one page of applicants by province / municipality / barangay. Service role only.';

REVOKE ALL ON FUNCTION applicants.api_applicants_by_location(TEXT, TEXT, TEXT, INT, INT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION applicants.api_applicants_by_location(TEXT, TEXT, TEXT, INT, INT) TO service_role;

COMMIT;
