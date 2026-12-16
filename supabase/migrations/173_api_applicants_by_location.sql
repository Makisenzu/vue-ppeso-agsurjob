-- =============================================================================
-- 173: API endpoint GET /public-api/v1/applicants/by-location
-- =============================================================================
-- Partner LGUs list applicants by province, municipality and barangay. The address is JSON, which the API's
-- column filters can't reach, so:
--
--   1. applicants.province_key and applicants.barangay_key: the normalized province and barangay of the address,
--      kept by the same BEFORE trigger as municipality_key (159) and indexed with it.
--   2. applicants.api_applicants_by_location(): one page of matching rows and the total, filtered, sorted and
--      paged in SQL. Called only by the public-api Edge Function (service role), after it has checked that the
--      key may GET applicants.applicants.
--
-- Matching uses core.normalize_place on both sides: case, spacing and "City of …" / "… City" don't matter.
-- =============================================================================

BEGIN;

-- ─── 1. Derived location keys ──────────────────────────────────────────────────

ALTER TABLE applicants.applicants ADD COLUMN IF NOT EXISTS province_key TEXT;
ALTER TABLE applicants.applicants ADD COLUMN IF NOT EXISTS barangay_key TEXT;

COMMENT ON COLUMN applicants.applicants.province_key IS
  'core.normalize_place(address->>''province''), kept by trg_applicants_municipality_key (173). Read-only for the app.';
COMMENT ON COLUMN applicants.applicants.barangay_key IS
  'core.normalize_place of address->>''barangay'' (or ''brgy''; ''N/A'' counts as none), kept by trg_applicants_municipality_key (173). Read-only for the app.';

CREATE OR REPLACE FUNCTION applicants.applicant_barangay(p_address JSONB)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = ''
AS $$
  SELECT nullif(
    coalesce(nullif(btrim(p_address ->> 'barangay'), ''), nullif(btrim(p_address ->> 'brgy'), '')),
    'N/A'
  );
$$;

REVOKE ALL ON FUNCTION applicants.applicant_barangay(JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION applicants.applicant_barangay(JSONB) TO authenticated, service_role;

-- Same trigger as 159, now keeping all three location keys
CREATE OR REPLACE FUNCTION applicants.set_municipality_key()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.municipality_key := core.normalize_place(applicants.applicant_municipality(NEW.address));
  NEW.province_key := core.normalize_place(NEW.address ->> 'province');
  NEW.barangay_key := core.normalize_place(applicants.applicant_barangay(NEW.address));
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION applicants.set_municipality_key() FROM PUBLIC, anon, authenticated;

-- Backfill without firing the audit / sync triggers (nothing a person changed)
ALTER TABLE applicants.applicants DISABLE TRIGGER USER;
UPDATE applicants.applicants
   SET province_key = core.normalize_place(address ->> 'province'),
       barangay_key = core.normalize_place(applicants.applicant_barangay(address))
 WHERE province_key IS DISTINCT FROM core.normalize_place(address ->> 'province')
    OR barangay_key IS DISTINCT FROM core.normalize_place(applicants.applicant_barangay(address));
ALTER TABLE applicants.applicants ENABLE TRIGGER USER;

-- Town (+ barangay) filters, newest first; and the province-only filter
CREATE INDEX IF NOT EXISTS idx_applicants_location_created
  ON applicants.applicants (municipality_key, barangay_key, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_applicants_province_created
  ON applicants.applicants (province_key, created_at DESC);

-- ─── 2. One page of applicants by location ─────────────────────────────────────

/**
 * Returns {"data": [row, ...], "count": total matches, "limit": n, "offset": n}.
 * At least one of province, municipality, barangay is required. Rows are the whole applicants row, as the
 * API's list endpoint returns it; newest first.
 */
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
  v_result JSONB;
BEGIN
  IF v_province IS NULL AND v_municipality IS NULL AND v_barangay IS NULL THEN
    RAISE EXCEPTION 'Filter by at least one of province, municipality or barangay.' USING ERRCODE = '22023';
  END IF;

  SELECT jsonb_build_object(
    'data', coalesce(jsonb_agg(page.row ORDER BY page.created_at DESC NULLS LAST, page.id), '[]'::JSONB),
    -- The total matches, even when this page is past the end
    'count', coalesce(max(page.total), (
      SELECT count(*)
      FROM applicants.applicants a
      WHERE (v_province IS NULL OR a.province_key = v_province)
        AND (v_municipality IS NULL OR a.municipality_key = v_municipality)
        AND (v_barangay IS NULL OR a.barangay_key = v_barangay)
    )),
    'limit', v_limit,
    'offset', v_offset
  )
  INTO v_result
  FROM (
    SELECT to_jsonb(a) AS row, a.created_at, a.id, count(*) OVER () AS total
    FROM applicants.applicants a
    WHERE (v_province IS NULL OR a.province_key = v_province)
      AND (v_municipality IS NULL OR a.municipality_key = v_municipality)
      AND (v_barangay IS NULL OR a.barangay_key = v_barangay)
    ORDER BY a.created_at DESC NULLS LAST, a.id
    LIMIT v_limit OFFSET v_offset
  ) page;

  RETURN v_result;
END;
$$;

COMMENT ON FUNCTION applicants.api_applicants_by_location(TEXT, TEXT, TEXT, INT, INT) IS
  'GET /public-api/v1/applicants/by-location (173): one page of applicants by province / municipality / barangay. Service role only.';

REVOKE ALL ON FUNCTION applicants.api_applicants_by_location(TEXT, TEXT, TEXT, INT, INT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION applicants.api_applicants_by_location(TEXT, TEXT, TEXT, INT, INT) TO service_role;

COMMIT;
