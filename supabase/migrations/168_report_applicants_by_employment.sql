-- ════════════════════════════════════════════════════════════════════════════
-- 168 · Report: applicants by employment status
-- ════════════════════════════════════════════════════════════════════════════
-- The second report of the PESO Reports page: applicants registered in a period, counted as employed and
-- unemployed. Built like 167 (applicants by sex):
--
--   applicants.report_applicants_by_employment(p_from, p_to, p_municipality)
--     · whole province (p_municipality NULL)  → one row per municipality
--     · one town                               → one row per barangay of that town
--   employment_status is 'Employed' or 'Unemployed' (applicants_employment_status_check). Employed includes the
--   self-employed (employment_type 'Self-employed'); no status counts as Unemployed, as the Jobseeker Registry's
--   filter does (search_applicant_registry, 160). So employed + unemployed = total.
--
-- SECURITY INVOKER: RLS keeps a Municipal PESO to its own town (159).
--
-- Speed: the province branch is an index-only scan, so the covering index of 167 now also carries
-- employment_status (one index serves both reports; 167's is replaced). The town branch reads
-- idx_applicants_report_town (167).
-- ════════════════════════════════════════════════════════════════════════════

CREATE INDEX IF NOT EXISTS idx_applicants_report_created_cover
  ON applicants.applicants (created_at) INCLUDE (municipality_key, sex, employment_status);

DROP INDEX IF EXISTS applicants.idx_applicants_report_created;

CREATE OR REPLACE FUNCTION applicants.report_applicants_by_employment(
  p_from DATE,
  p_to DATE,
  p_municipality TEXT DEFAULT NULL
)
RETURNS TABLE (area TEXT, employed BIGINT, unemployed BIGINT, total BIGINT)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_town TEXT := core.normalize_place(p_municipality);
  v_start TIMESTAMPTZ := p_from::TIMESTAMP AT TIME ZONE 'Asia/Manila';
  v_end TIMESTAMPTZ := (p_to + 1)::TIMESTAMP AT TIME ZONE 'Asia/Manila';
BEGIN
  IF p_from IS NULL OR p_to IS NULL OR p_to < p_from THEN
    RAISE EXCEPTION 'Pick a period whose end is on or after its start.' USING ERRCODE = '22023';
  END IF;

  IF v_town IS NULL THEN
    -- Whole province, one row per town; 'agusan del sur' is applicant_municipality's "no town" fallback (035)
    RETURN QUERY
      SELECT
        COALESCE(initcap(t.town), 'Municipality not set'),
        count(*) FILTER (WHERE t.is_employed),
        count(*) FILTER (WHERE NOT t.is_employed),
        count(*)
      FROM (
        SELECT
          nullif(a.municipality_key, 'agusan del sur') AS town,
          COALESCE(a.employment_status, '') = 'Employed' AS is_employed
        FROM applicants.applicants a
        WHERE a.created_at >= v_start
          AND a.created_at < v_end
      ) t
      GROUP BY t.town
      ORDER BY t.town IS NULL, t.town;
  ELSE
    -- One town, one row per barangay however it is spelt ("POBLACION" / "Poblacion")
    RETURN QUERY
      SELECT
        COALESCE(min(t.barangay), 'Barangay not set'),
        count(*) FILTER (WHERE t.is_employed),
        count(*) FILTER (WHERE NOT t.is_employed),
        count(*)
      FROM (
        SELECT
          nullif(btrim(COALESCE(a.address ->> 'barangay', a.address ->> 'brgy', '')), '') AS barangay,
          COALESCE(a.employment_status, '') = 'Employed' AS is_employed
        FROM applicants.applicants a
        WHERE a.municipality_key = v_town
          AND a.created_at >= v_start
          AND a.created_at < v_end
      ) t
      GROUP BY lower(t.barangay)
      ORDER BY min(t.barangay) IS NULL, min(t.barangay);
  END IF;
END;
$$;

COMMENT ON FUNCTION applicants.report_applicants_by_employment(DATE, DATE, TEXT) IS
  'PESO Reports: applicants registered from p_from to p_to (PH time), employed and unemployed, per municipality or per barangay of p_municipality (168).';

REVOKE ALL ON FUNCTION applicants.report_applicants_by_employment(DATE, DATE, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION applicants.report_applicants_by_employment(DATE, DATE, TEXT) TO authenticated;

ANALYZE applicants.applicants;
