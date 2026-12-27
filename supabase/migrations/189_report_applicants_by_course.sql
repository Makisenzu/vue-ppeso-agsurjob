-- =============================================================================
-- Migration: 189_report_applicants_by_course.sql
-- Purpose:   PESO Reports: "Applicants by Course". Each applicant registered in the period is counted once, under
--            the course of their highest education level (the same rule as Applicants by Educational Attainment).
--
--   · applicants.highest_course: that course as written, kept by the trigger that keeps highest_education, so no
--     JSON is parsed at report time. NULL when the highest level has no course (elementary, high school, "N/A").
--   · Spellings of a listed course (core.courses) are counted together: its name, its abbreviation ("BSIT"), or
--     "BS in ..." / "AB in ..." for "Bachelor of Science / Arts in ...".
--   · Returns the 300 largest courses, the rest added up as "Other courses", then one row with no course for the
--     applicants without one.
--
-- SECURITY INVOKER: RLS applies, so a Municipal PESO gets the applicants it may see. Run 188 first.
-- Notified events: none. Safe to re-run.
-- =============================================================================

BEGIN;

DO $$
BEGIN
  IF applicants.highest_education_level('[{"level": "College Graduate"}]') IS NULL THEN
    RAISE EXCEPTION 'Run migration 188 before this one.';
  END IF;
END;
$$;

-- ─── 1. The course of the highest level, kept by the trigger ───────────────────

CREATE OR REPLACE FUNCTION applicants.highest_education_course(p_background JSONB)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = ''
AS $$
  SELECT CASE
    WHEN top.level IN ('Elementary', 'Secondary / High School') THEN NULL
    WHEN lower(top.course) ~ '^(n\s*/?\s*a\.?|none|not applicable|college degree|[-–—.]+)$' THEN NULL
    ELSE NULLIF(top.course, '')
  END
  FROM (
    SELECT lv.level, btrim(regexp_replace(e.item ->> 'course', '\s+', ' ', 'g')) AS course
    FROM jsonb_array_elements(CASE jsonb_typeof(p_background)
      WHEN 'array' THEN p_background
      WHEN 'object' THEN jsonb_build_array(p_background)
      ELSE '[]'::JSONB
    END) WITH ORDINALITY AS e (item, pos)
    CROSS JOIN LATERAL (SELECT applicants.highest_education_level(e.item) AS level) lv
    -- Two courses at the same level: the one finished last, then the one entered first
    ORDER BY array_position(ARRAY['Elementary', 'Secondary / High School', 'Senior High School', 'Technical-Vocational',
                                  'College / Tertiary', 'Post-Graduate / Masteral'], lv.level) DESC NULLS LAST,
             substring(e.item ->> 'year_graduated' FROM '\d{4}') DESC NULLS LAST,
             e.pos
    LIMIT 1
  ) top;
$$;

REVOKE ALL ON FUNCTION applicants.highest_education_course(JSONB) FROM PUBLIC, anon;
-- The trigger runs as whoever writes the applicant (see 181)
GRANT EXECUTE ON FUNCTION applicants.highest_education_course(JSONB) TO authenticated, service_role;

ALTER TABLE applicants.applicants ADD COLUMN IF NOT EXISTS highest_course TEXT;

CREATE OR REPLACE FUNCTION applicants.set_highest_education()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.highest_education := applicants.highest_education_level(NEW.educational_background);
  NEW.highest_course := applicants.highest_education_course(NEW.educational_background);
  RETURN NEW;
END;
$$;

-- Fill in what is saved, without firing the audit / sync triggers (nothing a person changed)
ALTER TABLE applicants.applicants DISABLE TRIGGER USER;
UPDATE applicants.applicants
   SET highest_course = applicants.highest_education_course(educational_background)
 WHERE highest_course IS DISTINCT FROM applicants.highest_education_course(educational_background);
ALTER TABLE applicants.applicants ENABLE TRIGGER USER;


-- ─── 2. The report ─────────────────────────────────────────────────────────────

-- Same applicants as report_applicant_base (180), read here directly for the course. The date range uses
-- idx_applicants_report_created_cover, one town idx_applicants_report_town.
CREATE OR REPLACE FUNCTION applicants.report_applicants_by_course(p_from DATE, p_to DATE, p_municipality TEXT DEFAULT NULL)
RETURNS TABLE (course TEXT, employed BIGINT, unemployed BIGINT, total BIGINT)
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
    WITH written AS (
      -- One row per spelling, so names are matched once per spelling and not once per applicant
      SELECT
        a.highest_course AS label,
        count(*) FILTER (WHERE COALESCE(a.employment_status, '') = 'Employed') AS n_employed,
        count(*) AS n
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
        )
      GROUP BY a.highest_course
    ),
    spellings AS (
      SELECT DISTINCT ON (s.key) s.key, s.name
      FROM (
        SELECT lower(c.name) AS key, c.name, 1 AS pref, c.level, c.id
        FROM core.courses c WHERE NOT c.requires_specify
        UNION ALL
        SELECT lower(btrim(c.abbreviation)), c.name, 2, c.level, c.id
        FROM core.courses c WHERE NOT c.requires_specify AND NULLIF(btrim(c.abbreviation), '') IS NOT NULL
      ) s
      ORDER BY s.key, s.pref, (s.level = 'tertiary') DESC, s.id
    ),
    named AS (
      SELECT COALESCE(m.name, w.label) AS name, (m.name IS NOT NULL) AS listed, w.n_employed, w.n
      FROM written w
      LEFT JOIN LATERAL (
        SELECT s.name
        FROM spellings s
        WHERE s.key IN (
          lower(w.label),
          regexp_replace(lower(w.label), '^b\.?\s?s\.?\s+(in\s+)?', 'bachelor of science in '),
          regexp_replace(lower(w.label), '^(a\.?\s?b|b\.?\s?a)\.?\s+(in\s+)?', 'bachelor of arts in ')
        )
        ORDER BY (s.key = lower(w.label)) DESC
        LIMIT 1
      ) m ON true
    ),
    counted AS (
      SELECT
        lower(x.name) AS key,
        (array_agg(x.name ORDER BY x.listed DESC, x.n DESC, x.name))[1] AS name,
        sum(x.n_employed)::BIGINT AS n_employed,
        sum(x.n)::BIGINT AS n
      FROM named x
      GROUP BY lower(x.name)
    ),
    ranked AS (
      SELECT c.*, row_number() OVER (PARTITION BY (c.key IS NULL) ORDER BY c.n DESC, c.name) AS pos
      FROM counted c
    )
    SELECT
      CASE WHEN r.key IS NULL THEN NULL WHEN r.pos <= 300 THEN r.name ELSE 'Other courses' END,
      sum(r.n_employed)::BIGINT,
      sum(r.n - r.n_employed)::BIGINT,
      sum(r.n)::BIGINT
    FROM ranked r
    GROUP BY 1, (r.key IS NULL), CASE WHEN r.pos <= 300 THEN r.pos ELSE 301 END
    ORDER BY (r.key IS NULL), CASE WHEN r.pos <= 300 THEN r.pos ELSE 301 END;
END;
$$;

REVOKE ALL ON FUNCTION applicants.report_applicants_by_course(DATE, DATE, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION applicants.report_applicants_by_course(DATE, DATE, TEXT) TO authenticated;

COMMIT;
