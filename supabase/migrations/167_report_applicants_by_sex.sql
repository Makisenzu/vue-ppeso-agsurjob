-- ════════════════════════════════════════════════════════════════════════════
-- 167 · Report: applicants by sex
-- ════════════════════════════════════════════════════════════════════════════
-- The first report of the PESO Reports page (reportCatalog.ts): applicants registered in a period, counted as
-- male and female.
--
--   applicants.report_applicants_by_sex(p_from, p_to, p_municipality)
--     · whole province (p_municipality NULL)  → one row per municipality
--     · one town                               → one row per barangay of that town
--   A row is an applicant whose created_at falls on p_from … p_to (both days included, Philippine time).
--   Male / female follow the Jobseeker Registry's sex filter (search_applicant_registry, 160); anyone with no
--   sex recorded is counted in `unspecified` and in `total`.
--
-- SECURITY INVOKER: RLS decides the rows, so a Municipal PESO only ever counts its own town (159), whatever
-- p_municipality says. Counted in SQL: the browser gets one row per town / barangay, never applicants.
--
-- Speed (CLAUDE.md, province-wide scale):
--   · the town and the period bounds are worked out once per call, not per row
--   · two branches with plain predicates (as in 160), so each is planned for its index:
--       province  idx_applicants_report_created  (created_at) INCLUDE (municipality_key, sex)
--                 → an index-only scan: the applicants' rows are never read; the town's name comes from
--                   municipality_key ("santa josefa" → "Santa Josefa")
--       one town  idx_applicants_report_town     (municipality_key, created_at)
--                 → only that town's applicants in the period are read (also what a Municipal PESO's RLS
--                   filters on); the barangay is read from their addresses
-- ════════════════════════════════════════════════════════════════════════════

CREATE INDEX IF NOT EXISTS idx_applicants_report_created
  ON applicants.applicants (created_at) INCLUDE (municipality_key, sex);

CREATE INDEX IF NOT EXISTS idx_applicants_report_town
  ON applicants.applicants (municipality_key, created_at);

CREATE OR REPLACE FUNCTION applicants.report_applicants_by_sex(
  p_from DATE,
  p_to DATE,
  p_municipality TEXT DEFAULT NULL
)
RETURNS TABLE (area TEXT, male BIGINT, female BIGINT, unspecified BIGINT, total BIGINT)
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
        count(*) FILTER (WHERE t.sex = 'male'),
        count(*) FILTER (WHERE t.sex = 'female'),
        count(*) FILTER (WHERE t.sex IS NULL),
        count(*)
      FROM (
        SELECT
          nullif(a.municipality_key, 'agusan del sur') AS town,
          CASE
            WHEN lower(COALESCE(a.sex, '')) LIKE 'm%' THEN 'male'
            WHEN lower(COALESCE(a.sex, '')) LIKE 'f%' OR lower(COALESCE(a.sex, '')) = 'woman' THEN 'female'
          END AS sex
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
        count(*) FILTER (WHERE t.sex = 'male'),
        count(*) FILTER (WHERE t.sex = 'female'),
        count(*) FILTER (WHERE t.sex IS NULL),
        count(*)
      FROM (
        SELECT
          nullif(btrim(COALESCE(a.address ->> 'barangay', a.address ->> 'brgy', '')), '') AS barangay,
          CASE
            WHEN lower(COALESCE(a.sex, '')) LIKE 'm%' THEN 'male'
            WHEN lower(COALESCE(a.sex, '')) LIKE 'f%' OR lower(COALESCE(a.sex, '')) = 'woman' THEN 'female'
          END AS sex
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

COMMENT ON FUNCTION applicants.report_applicants_by_sex(DATE, DATE, TEXT) IS
  'PESO Reports: applicants registered from p_from to p_to (PH time) by sex, per municipality or per barangay of p_municipality (167).';

REVOKE ALL ON FUNCTION applicants.report_applicants_by_sex(DATE, DATE, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION applicants.report_applicants_by_sex(DATE, DATE, TEXT) TO authenticated;

ANALYZE applicants.applicants;
