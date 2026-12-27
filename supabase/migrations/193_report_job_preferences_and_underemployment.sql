-- =============================================================================
-- Migration: 193_report_job_preferences_and_underemployment.sql
-- Purpose:   PESO Reports (Provincial and Municipal), applicants registered in the period:
--              report_applicants_by_employment    (171) now also counts the underemployed
--              report_underemployment_answers     what they want and why (the answers of migration 190)
--              report_applicants_by_job_preference  Full-Time / Part-Time per area
--              report_preferred_work_locations    local and overseas locations, most chosen first
--
-- Same rules as 180: one call returns the finished rows, SECURITY INVOKER so RLS keeps a Municipal PESO to its
-- own applicants, and the date range uses the existing indexes on created_at.
-- Notified events: none. Depends on 171, 180, 190. Safe to re-run.
-- =============================================================================

BEGIN;

-- ─── 1. Applicants by Employment Status ───────────────────────────────────────
-- Underemployed applicants are employed ones who said so: counted under both. The columns changed, so it is
-- dropped first.

DROP FUNCTION IF EXISTS applicants.report_applicants_by_employment(DATE, DATE, TEXT);

CREATE OR REPLACE FUNCTION applicants.report_applicants_by_employment(
  p_from DATE,
  p_to DATE,
  p_municipality TEXT DEFAULT NULL
)
RETURNS TABLE (area TEXT, employed BIGINT, underemployed BIGINT, unemployed BIGINT, total BIGINT)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_town TEXT := core.normalize_place(p_municipality);
  v_served BOOLEAN := v_town IS NOT NULL AND v_town = core.current_municipality();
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
        count(*) FILTER (WHERE t.is_employed AND t.is_underemployed),
        count(*) FILTER (WHERE NOT t.is_employed),
        count(*)
      FROM (
        SELECT
          nullif(a.municipality_key, 'agusan del sur') AS town,
          COALESCE(a.employment_status, '') = 'Employed' AS is_employed,
          a.is_underemployed
        FROM applicants.applicants a
        WHERE a.created_at >= v_start
          AND a.created_at < v_end
      ) t
      GROUP BY t.town
      ORDER BY t.town IS NULL, t.town;
  ELSE
    -- One town, one row per barangay however it is spelt ("POBLACION" / "Poblacion"), then other towns
    RETURN QUERY
      SELECT
        CASE
          WHEN bool_or(t.other_town) THEN COALESCE(initcap(min(t.home_town)), 'Municipality not set') || ' (other town)'
          ELSE COALESCE(min(t.barangay), 'Barangay not set')
        END,
        count(*) FILTER (WHERE t.is_employed),
        count(*) FILTER (WHERE t.is_employed AND t.is_underemployed),
        count(*) FILTER (WHERE NOT t.is_employed),
        count(*)
      FROM (
        SELECT
          a.municipality_key IS DISTINCT FROM v_town AS other_town,
          nullif(a.municipality_key, 'agusan del sur') AS home_town,
          nullif(btrim(COALESCE(a.address ->> 'barangay', a.address ->> 'brgy', '')), '') AS barangay,
          COALESCE(a.employment_status, '') = 'Employed' AS is_employed,
          a.is_underemployed
        FROM applicants.applicants a
        WHERE a.created_at >= v_start
          AND a.created_at < v_end
          AND (
            a.municipality_key = v_town
            OR (v_served AND (
              a.entered_by_office = v_town
              OR a.id IN (SELECT o.applicant_id FROM applicants.applicant_offices o WHERE o.office_key = v_town)
            ))
          )
      ) t
      GROUP BY t.other_town, CASE WHEN t.other_town THEN t.home_town ELSE lower(t.barangay) END
      ORDER BY t.other_town, min(t.home_town) IS NULL, min(t.barangay) IS NULL, min(t.home_town), min(t.barangay);
  END IF;
END;
$$;


-- ─── 2. The answers the other reports count ───────────────────────────────────
-- The same applicants as report_applicant_base (180), with the columns it doesn't carry

CREATE OR REPLACE FUNCTION applicants.report_answer_base(p_from DATE, p_to DATE, p_municipality TEXT)
RETURNS TABLE (
  applicant_id TEXT,
  area_key TEXT,
  area_label TEXT,
  area_order INT,
  is_employed BOOLEAN,
  is_underemployed BOOLEAN,
  underemployment_wants TEXT[],
  underemployment_reasons TEXT[],
  job_types TEXT[],
  local_locations TEXT[],
  overseas_locations TEXT[]
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_town TEXT := core.normalize_place(p_municipality);
  v_served BOOLEAN := v_town IS NOT NULL AND v_town = core.current_municipality();
  v_start TIMESTAMPTZ := p_from::TIMESTAMP AT TIME ZONE 'Asia/Manila';
  v_end TIMESTAMPTZ := (p_to + 1)::TIMESTAMP AT TIME ZONE 'Asia/Manila';
BEGIN
  PERFORM applicants.report_check_period(p_from, p_to);

  RETURN QUERY
    SELECT
      a.id::TEXT,
      applicants.report_area_key(v_town, a.municipality_key, applicants.report_barangay(a.address)),
      applicants.report_area_label(v_town, a.municipality_key, applicants.report_barangay(a.address)),
      applicants.report_area_order(v_town, a.municipality_key, applicants.report_barangay(a.address)),
      COALESCE(a.employment_status, '') = 'Employed',
      COALESCE(a.is_underemployed, false),
      a.underemployment_wants,
      a.underemployment_reasons,
      a.job_type_preference::TEXT[],
      a.preferred_local_locations::TEXT[],
      a.preferred_overseas_locations::TEXT[]
    FROM applicants.applicants a
    WHERE a.created_at >= v_start
      AND a.created_at < v_end
      AND (
        v_town IS NULL
        OR a.municipality_key = v_town
        OR (v_served AND (
          a.entered_by_office = v_town
          OR a.id IN (SELECT o.applicant_id FROM applicants.applicant_offices o WHERE o.office_key = v_town)
        ))
      );
END;
$$;


-- ─── 3. Underemployed applicants: what they want ('want') and why ('reason') ──

CREATE OR REPLACE FUNCTION applicants.report_underemployment_answers(p_from DATE, p_to DATE, p_municipality TEXT DEFAULT NULL)
RETURNS TABLE (question TEXT, answer TEXT, applicants BIGINT)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT x.question, x.answer, count(DISTINCT b.applicant_id)
  FROM applicants.report_answer_base(p_from, p_to, p_municipality) b
  CROSS JOIN LATERAL (
    SELECT 'want'::TEXT AS question, w AS answer FROM unnest(b.underemployment_wants) w
    UNION ALL
    SELECT 'reason'::TEXT, r FROM unnest(b.underemployment_reasons) r
  ) x
  WHERE b.is_employed AND b.is_underemployed
  GROUP BY x.question, x.answer
  ORDER BY x.question DESC, count(DISTINCT b.applicant_id) DESC, x.answer;
$$;


-- ─── 4. Applicants by Job Preference ──────────────────────────────────────────
-- Full-Time and Part-Time are the form's only job types; an older record's other types count as not stated

CREATE OR REPLACE FUNCTION applicants.report_applicants_by_job_preference(p_from DATE, p_to DATE, p_municipality TEXT DEFAULT NULL)
RETURNS TABLE (area TEXT, full_time BIGINT, part_time BIGINT, either BIGINT, unspecified BIGINT, total BIGINT)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT
    min(t.area_label),
    count(*) FILTER (WHERE t.wants_full AND NOT t.wants_part),
    count(*) FILTER (WHERE t.wants_part AND NOT t.wants_full),
    count(*) FILTER (WHERE t.wants_full AND t.wants_part),
    count(*) FILTER (WHERE NOT t.wants_full AND NOT t.wants_part),
    count(*)
  FROM (
    SELECT
      b.area_key, b.area_label, b.area_order,
      EXISTS (SELECT 1 FROM unnest(b.job_types) j WHERE lower(j) ~ '^\s*full[- ]?time\s*$') AS wants_full,
      EXISTS (SELECT 1 FROM unnest(b.job_types) j WHERE lower(j) ~ '^\s*part[- ]?time\s*$') AS wants_part
    FROM applicants.report_answer_base(p_from, p_to, p_municipality) b
  ) t
  GROUP BY t.area_key
  ORDER BY min(t.area_order), min(t.area_label);
$$;


-- ─── 5. Preferred Work Locations ──────────────────────────────────────────────
-- Records from before the PSGC list hold typed towns: "Bayugan City" and "bayugan" count as
-- "City of Bayugan, Agusan del Sur". An applicant counts once per location.

CREATE OR REPLACE FUNCTION applicants.report_preferred_work_locations(p_from DATE, p_to DATE, p_municipality TEXT DEFAULT NULL)
RETURNS TABLE (location TEXT, scope TEXT, jobseekers BIGINT, unemployed BIGINT)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  WITH picks AS MATERIALIZED (
    SELECT b.applicant_id, b.is_employed, x.scope, x.place
    FROM applicants.report_answer_base(p_from, p_to, p_municipality) b
    CROSS JOIN LATERAL (
      SELECT 'Local'::TEXT AS scope, l AS place FROM unnest(b.local_locations) l
      UNION ALL
      SELECT 'Overseas'::TEXT, o FROM unnest(b.overseas_locations) o
    ) x
  ),
  -- Names are cleaned once per wording, not once per applicant
  wordings AS (
    SELECT d.scope, d.place, regexp_replace(btrim(d.place), '\s+', ' ', 'g') AS label
    FROM (SELECT DISTINCT k.scope, k.place FROM picks k) d
    WHERE lower(btrim(d.place)) NOT IN ('', 'n/a', 'na', 'none')
  ),
  -- The town's bare name, when it is written alone or with this province
  towns AS (
    SELECT w.*,
      CASE WHEN w.scope = 'Local' AND lower(w.label) ~ '^[^,]+(, ?agusan del sur)?$' THEN
        regexp_replace(regexp_replace(lower(w.label), ', ?agusan del sur$', ''), '^city of | city$', '', 'g')
      END AS town
    FROM wordings w
  ),
  named AS MATERIALIZED (
    SELECT t.scope, t.place,
      CASE
        WHEN t.town = 'bayugan' THEN 'City of Bayugan, Agusan del Sur'
        WHEN t.town IN ('bunawan', 'esperanza', 'la paz', 'loreto', 'prosperidad', 'rosario', 'san francisco', 'san luis',
                        'santa josefa', 'sibagat', 'talacogon', 'trento', 'veruela')
          THEN initcap(t.town) || ', Agusan del Sur'
        ELSE t.label
      END AS label
    FROM towns t
  ),
  -- One row per applicant and location, however many wordings of it they listed
  chosen AS (
    SELECT k.applicant_id, k.is_employed, k.scope, lower(n.label) AS location_key, min(n.label) AS label
    FROM picks k
    JOIN named n ON n.scope = k.scope AND n.place = k.place
    GROUP BY k.applicant_id, k.is_employed, k.scope, lower(n.label)
  )
  SELECT min(c.label), c.scope, count(*), count(*) FILTER (WHERE NOT c.is_employed)
  FROM chosen c
  GROUP BY c.scope, c.location_key
  ORDER BY count(*) DESC, c.scope, min(c.label)
  LIMIT 500;
$$;


-- ─── 6. Grants ────────────────────────────────────────────────────────────────

DO $$
DECLARE
  fn TEXT;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'applicants.report_applicants_by_employment(DATE, DATE, TEXT)',
    'applicants.report_answer_base(DATE, DATE, TEXT)',
    'applicants.report_underemployment_answers(DATE, DATE, TEXT)',
    'applicants.report_applicants_by_job_preference(DATE, DATE, TEXT)',
    'applicants.report_preferred_work_locations(DATE, DATE, TEXT)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', fn);
  END LOOP;
END;
$$;

COMMIT;

NOTIFY pgrst, 'reload schema';
