-- ════════════════════════════════════════════════════════════════════════════
-- 180 · PESO Reports: the rest of the catalog (applicants, employers, placement)
-- ════════════════════════════════════════════════════════════════════════════
-- Sixteen more reports for the PESO Reports page, each one RPC that returns its finished rows (counts per
-- municipality / barangay / category), never records. Every report takes (p_from, p_to, p_municipality)
-- like 167 / 168; snapshot reports ignore the dates.
--
-- Applicants (applicants registered from p_from to p_to, PH time):
--   report_applicants_by_age            age at registration, in bands
--   report_applicants_by_education      highest level reached (new derived column, below)
--   report_applicants_by_sector         PWD, 4Ps, OFW, former OFW
--   report_unemployed_by_reason         unemployed applicants, by reason
--   report_unemployed_by_duration       unemployed applicants, by months looking for work
--   report_registration_trend           registrations per month
--   report_preferred_occupations        the jobs applicants want, top 30
-- Employers:
--   report_employers_by_industry        establishments registered in the period, private / public per industry
--   report_employers_by_size            establishments registered in the period, by workforce size
--   report_vacancies_solicited          vacancies posted in the period
--   report_in_demand_positions          positions with the most slots posted in the period, top 30
--   report_hard_to_fill_vacancies       snapshot: open vacancies by how long they have been open
--   report_employer_activity            snapshot: employers that posted in the last 6 months
-- Placement:
--   report_peso_performance             registered, slots solicited, applied, placed per area
--   report_supply_demand                jobseekers who want an occupation vs slots posted for it, top 30
--   report_job_fair_results             one row per job fair held in the period
--
-- Scope. A Municipal PESO only ever gets its own town; Provincial PESO gets the whole province or the town
-- it picks. Applicant reports are SECURITY INVOKER: RLS keeps a Municipal PESO to its own town and the
-- jobseekers it served (159, 171), and the town branch adds the same "(other town)" rows as 171. Employer
-- and vacancy reports are SECURITY INVOKER too, but those tables are readable province-wide (vacancies are
-- central), so their town comes from applicants.report_town(), which pins a Municipal PESO to its own
-- town whatever it asked for. The three reports that read job applications, job fair applicants or HOTS are SECURITY DEFINER, because
-- those tables' RLS calls a function per row (can_review_job_vacancy, applicant_in_my_municipality); they
-- check the caller once with applicants.report_town(), which pins a Municipal PESO to its own town.
--
-- Speed. Every branch filters on an indexed column (dates, town) and reads only rows in the period; the
-- indexes it needs are created here. Areas are worked out by small inlinable SQL functions (no SET clause,
-- so the planner folds them into the query instead of calling them per row; they reference only
-- pg_catalog). Education is a column kept by a trigger instead of parsing JSON per row at report time.
-- ════════════════════════════════════════════════════════════════════════════

BEGIN;

-- ─── 1. Highest education level, kept by a trigger ─────────────────────────────
-- educational_background is a JSON array of { level, course, ... }; the levels are the NSRP form's
-- (EDUCATION_LEVEL_OPTIONS). Tech-Voc ranks below college.

CREATE OR REPLACE FUNCTION applicants.highest_education_level(p_background JSONB)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = ''
AS $$
  SELECT lvl
  FROM (
    SELECT
      btrim(e ->> 'level') AS lvl,
      CASE btrim(e ->> 'level')
        WHEN 'Elementary' THEN 1
        WHEN 'Secondary / High School' THEN 2
        WHEN 'Senior High School' THEN 3
        WHEN 'Technical-Vocational' THEN 4
        WHEN 'College / Tertiary' THEN 5
        WHEN 'Post-Graduate / Masteral' THEN 6
      END AS rank
    FROM jsonb_array_elements(CASE WHEN jsonb_typeof(p_background) = 'array' THEN p_background ELSE '[]'::JSONB END) e
  ) levels
  WHERE rank IS NOT NULL
  ORDER BY rank DESC
  LIMIT 1;
$$;

ALTER TABLE applicants.applicants ADD COLUMN IF NOT EXISTS highest_education TEXT;

CREATE OR REPLACE FUNCTION applicants.set_highest_education()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.highest_education := applicants.highest_education_level(NEW.educational_background);
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION applicants.set_highest_education() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_applicants_highest_education ON applicants.applicants;
CREATE TRIGGER trg_applicants_highest_education
  BEFORE INSERT OR UPDATE OF educational_background ON applicants.applicants
  FOR EACH ROW EXECUTE FUNCTION applicants.set_highest_education();

-- Backfill without firing the audit / sync triggers (nothing a person changed)
ALTER TABLE applicants.applicants DISABLE TRIGGER USER;
UPDATE applicants.applicants
   SET highest_education = applicants.highest_education_level(educational_background)
 WHERE highest_education IS DISTINCT FROM applicants.highest_education_level(educational_background);
ALTER TABLE applicants.applicants ENABLE TRIGGER USER;


-- ─── 2. Indexes for the new reports' filters ───────────────────────────────────

-- Vacancies posted in a period (posting_date, or the day it was entered when it has none)
CREATE INDEX IF NOT EXISTS idx_job_vacancies_report_posted
  ON esmdd.job_vacancies (posting_date) INCLUDE (establishment_id, vacancy_count, status);
CREATE INDEX IF NOT EXISTS idx_job_vacancies_report_created_undated
  ON esmdd.job_vacancies (created_at) WHERE posting_date IS NULL;

-- Establishments registered in a period
CREATE INDEX IF NOT EXISTS idx_establishments_report_created
  ON employers.establishments (created_at);

-- Applications made in a period; hires in a period
CREATE INDEX IF NOT EXISTS idx_job_vacancy_applications_report_created
  ON esmdd.job_vacancy_applications (created_at) INCLUDE (applicant_id);
CREATE INDEX IF NOT EXISTS idx_job_vacancy_applications_report_hired
  ON esmdd.job_vacancy_applications (updated_at) INCLUDE (applicant_id) WHERE stage = 'hired';

-- Hired on the spot in a period
CREATE INDEX IF NOT EXISTS idx_hots_report_hired_date
  ON esmdd.hots (hired_date);


-- ─── 3. Shared pieces ──────────────────────────────────────────────────────────
-- One row's area. p_town is the report's town (NULL = whole province), p_home the row's town key,
-- p_barangay its barangay as written. Whole province → its town; one town → its barangay, or its home town
-- "(other town)" for a jobseeker the office served from elsewhere (171). Sort: named areas (0), "not set"
-- (1), other towns (2), other town not set (3). Inlinable: no SET, pg_catalog only.

CREATE OR REPLACE FUNCTION applicants.report_area_key(p_town TEXT, p_home TEXT, p_barangay TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  SELECT CASE
    WHEN p_town IS NULL THEN COALESCE(NULLIF(p_home, 'agusan del sur'), '')
    WHEN p_home IS DISTINCT FROM p_town THEN 'o:' || COALESCE(NULLIF(p_home, 'agusan del sur'), '')
    ELSE 'b:' || COALESCE(pg_catalog.lower(NULLIF(pg_catalog.btrim(p_barangay), '')), '')
  END;
$$;

CREATE OR REPLACE FUNCTION applicants.report_area_label(p_town TEXT, p_home TEXT, p_barangay TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  SELECT CASE
    WHEN p_town IS NULL THEN COALESCE(pg_catalog.initcap(NULLIF(p_home, 'agusan del sur')), 'Municipality not set')
    WHEN p_home IS DISTINCT FROM p_town
      THEN COALESCE(pg_catalog.initcap(NULLIF(p_home, 'agusan del sur')), 'Municipality not set') || ' (other town)'
    ELSE COALESCE(NULLIF(pg_catalog.btrim(p_barangay), ''), 'Barangay not set')
  END;
$$;

CREATE OR REPLACE FUNCTION applicants.report_area_order(p_town TEXT, p_home TEXT, p_barangay TEXT)
RETURNS INT
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  SELECT CASE
    WHEN p_town IS NULL THEN CASE WHEN NULLIF(p_home, 'agusan del sur') IS NULL THEN 1 ELSE 0 END
    WHEN p_home IS DISTINCT FROM p_town THEN CASE WHEN NULLIF(p_home, 'agusan del sur') IS NULL THEN 3 ELSE 2 END
    ELSE CASE WHEN NULLIF(pg_catalog.btrim(p_barangay), '') IS NULL THEN 1 ELSE 0 END
  END;
$$;

-- An applicant's barangay as written (the same fields 167 / 168 read)
CREATE OR REPLACE FUNCTION applicants.report_barangay(p_address JSONB)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  SELECT NULLIF(pg_catalog.btrim(COALESCE(p_address ->> 'barangay', p_address ->> 'brgy', '')), '');
$$;

-- The town a SECURITY DEFINER report may cover: what Provincial PESO asked for (NULL = whole province),
-- a Municipal PESO's own town whatever it asked for, nothing for anyone else.
CREATE OR REPLACE FUNCTION applicants.report_town(p_municipality TEXT)
RETURNS TEXT
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_own TEXT;
BEGIN
  IF core.has_role('provincial_peso', 'admin', 'dole') THEN
    RETURN core.normalize_place(p_municipality);
  END IF;
  IF core.has_role('municipal_peso') THEN
    v_own := core.current_municipality();
    IF v_own IS NULL THEN
      RAISE EXCEPTION 'Your account has no municipality.' USING ERRCODE = '42501';
    END IF;
    RETURN v_own;
  END IF;
  RAISE EXCEPTION 'Only PESO staff can generate reports.' USING ERRCODE = '42501';
END;
$$;

-- Throws when a period report gets no period, or one that ends before it starts
CREATE OR REPLACE FUNCTION applicants.report_check_period(p_from DATE, p_to DATE)
RETURNS VOID
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
BEGIN
  IF p_from IS NULL OR p_to IS NULL OR p_to < p_from THEN
    RAISE EXCEPTION 'Pick a period whose end is on or after its start.' USING ERRCODE = '22023';
  END IF;
END;
$$;

-- The applicants a period report counts, one row each with its area and the fields the reports group by.
-- SECURITY INVOKER: RLS applies to the caller. Same rows as 171's report_applicants_by_sex.
CREATE OR REPLACE FUNCTION applicants.report_applicant_base(p_from DATE, p_to DATE, p_municipality TEXT)
RETURNS TABLE (
  area_key TEXT,
  area_label TEXT,
  area_order INT,
  is_employed BOOLEAN,
  age_years INT,
  highest_education TEXT,
  has_disability BOOLEAN,
  is_4ps BOOLEAN,
  is_ofw BOOLEAN,
  is_former_ofw BOOLEAN,
  unemployed_reason TEXT,
  months_looking INT,
  preferred_occupations TEXT[],
  registered_month DATE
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
      applicants.report_area_key(v_town, a.municipality_key, applicants.report_barangay(a.address)),
      applicants.report_area_label(v_town, a.municipality_key, applicants.report_barangay(a.address)),
      applicants.report_area_order(v_town, a.municipality_key, applicants.report_barangay(a.address)),
      COALESCE(a.employment_status, '') = 'Employed',
      CASE WHEN a.date_of_birth IS NOT NULL
        THEN date_part('year', age((a.created_at AT TIME ZONE 'Asia/Manila')::DATE, a.date_of_birth))::INT
      END,
      a.highest_education,
      COALESCE(a.has_disability, false),
      COALESCE(a.is_4ps_beneficiary, false),
      COALESCE(a.is_ofw, false),
      COALESCE(a.is_former_ofw, false),
      a.unemployed_reason,
      a.months_looking_for_work,
      a.preferred_occupations,
      date_trunc('month', a.created_at AT TIME ZONE 'Asia/Manila')::DATE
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

-- Same, for establishments registered in the period (Rejected left out): area = the establishment's town,
-- or its barangay when one town is asked for. SECURITY INVOKER; the town comes from report_town(), so a
-- Municipal PESO always gets its own.
CREATE OR REPLACE FUNCTION employers.report_establishment_base(p_from DATE, p_to DATE, p_municipality TEXT)
RETURNS TABLE (
  establishment_id UUID,
  area_key TEXT,
  area_label TEXT,
  area_order INT,
  industry TEXT,
  is_private BOOLEAN,
  workforce TEXT
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_town TEXT := applicants.report_town(p_municipality);
  v_start TIMESTAMPTZ := p_from::TIMESTAMP AT TIME ZONE 'Asia/Manila';
  v_end TIMESTAMPTZ := (p_to + 1)::TIMESTAMP AT TIME ZONE 'Asia/Manila';
BEGIN
  PERFORM applicants.report_check_period(p_from, p_to);

  RETURN QUERY
    SELECT
      e.id,
      applicants.report_area_key(v_town, core.normalize_place(e.city_municipality), e.barangay),
      applicants.report_area_label(v_town, core.normalize_place(e.city_municipality), e.barangay),
      applicants.report_area_order(v_town, core.normalize_place(e.city_municipality), e.barangay),
      NULLIF(btrim(e.industry_line), ''),
      e.employer_category::TEXT = 'Private',
      e.total_workforce::TEXT
    FROM employers.establishments e
    WHERE e.created_at >= v_start
      AND e.created_at < v_end
      AND e.status <> 'Rejected'
      AND (v_town IS NULL OR core.normalize_place(e.city_municipality) = v_town);
END;
$$;

-- Vacancies posted in the period (posting_date, or the PH day it was entered), with the employer's area.
-- SECURITY INVOKER; the town comes from report_town(), so a Municipal PESO always gets its own.
CREATE OR REPLACE FUNCTION esmdd.report_vacancy_base(p_from DATE, p_to DATE, p_municipality TEXT)
RETURNS TABLE (
  vacancy_id UUID,
  establishment_id UUID,
  area_key TEXT,
  area_label TEXT,
  area_order INT,
  title_key TEXT,
  title TEXT,
  slots INT,
  is_open BOOLEAN,
  accepts_pwd BOOLEAN,
  salary_amount NUMERIC,
  salary_rate TEXT
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_town TEXT := applicants.report_town(p_municipality);
  v_start TIMESTAMPTZ := p_from::TIMESTAMP AT TIME ZONE 'Asia/Manila';
  v_end TIMESTAMPTZ := (p_to + 1)::TIMESTAMP AT TIME ZONE 'Asia/Manila';
  v_today DATE := (now() AT TIME ZONE 'Asia/Manila')::DATE;
BEGIN
  PERFORM applicants.report_check_period(p_from, p_to);

  RETURN QUERY
    SELECT
      v.id,
      v.establishment_id,
      applicants.report_area_key(v_town, core.normalize_place(e.city_municipality), e.barangay),
      applicants.report_area_label(v_town, core.normalize_place(e.city_municipality), e.barangay),
      applicants.report_area_order(v_town, core.normalize_place(e.city_municipality), e.barangay),
      lower(regexp_replace(btrim(v.position_title), '\s+', ' ', 'g')),
      regexp_replace(btrim(v.position_title), '\s+', ' ', 'g'),
      GREATEST(COALESCE(v.vacancy_count, 1), 0),
      v.status = 'open' AND (v.valid_until IS NULL OR v.valid_until >= v_today),
      COALESCE(v.accepts_pwd, false),
      v.salary_amount,
      v.salary_rate
    FROM esmdd.job_vacancies v
    LEFT JOIN employers.establishments e ON e.id = v.establishment_id
    WHERE (
        (v.posting_date >= p_from AND v.posting_date <= p_to)
        OR (v.posting_date IS NULL AND v.created_at >= v_start AND v.created_at < v_end)
      )
      AND (v_town IS NULL OR core.normalize_place(e.city_municipality) = v_town);
END;
$$;


-- ─── 4. Applicant reports ──────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION applicants.report_applicants_by_age(p_from DATE, p_to DATE, p_municipality TEXT DEFAULT NULL)
RETURNS TABLE (area TEXT, age_15_24 BIGINT, age_25_34 BIGINT, age_35_44 BIGINT, age_45_54 BIGINT, age_55_64 BIGINT,
               age_65_up BIGINT, unspecified BIGINT, total BIGINT)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT
    min(b.area_label),
    count(*) FILTER (WHERE b.age_years BETWEEN 15 AND 24),
    count(*) FILTER (WHERE b.age_years BETWEEN 25 AND 34),
    count(*) FILTER (WHERE b.age_years BETWEEN 35 AND 44),
    count(*) FILTER (WHERE b.age_years BETWEEN 45 AND 54),
    count(*) FILTER (WHERE b.age_years BETWEEN 55 AND 64),
    count(*) FILTER (WHERE b.age_years >= 65),
    count(*) FILTER (WHERE b.age_years IS NULL OR b.age_years < 15),
    count(*)
  FROM applicants.report_applicant_base(p_from, p_to, p_municipality) b
  GROUP BY b.area_key
  ORDER BY min(b.area_order), min(b.area_label);
$$;

CREATE OR REPLACE FUNCTION applicants.report_applicants_by_education(p_from DATE, p_to DATE, p_municipality TEXT DEFAULT NULL)
RETURNS TABLE (area TEXT, elementary BIGINT, secondary BIGINT, senior_high BIGINT, tech_voc BIGINT, college BIGINT,
               post_graduate BIGINT, unspecified BIGINT, total BIGINT)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT
    min(b.area_label),
    count(*) FILTER (WHERE b.highest_education = 'Elementary'),
    count(*) FILTER (WHERE b.highest_education = 'Secondary / High School'),
    count(*) FILTER (WHERE b.highest_education = 'Senior High School'),
    count(*) FILTER (WHERE b.highest_education = 'Technical-Vocational'),
    count(*) FILTER (WHERE b.highest_education = 'College / Tertiary'),
    count(*) FILTER (WHERE b.highest_education = 'Post-Graduate / Masteral'),
    count(*) FILTER (WHERE b.highest_education IS NULL),
    count(*)
  FROM applicants.report_applicant_base(p_from, p_to, p_municipality) b
  GROUP BY b.area_key
  ORDER BY min(b.area_order), min(b.area_label);
$$;

CREATE OR REPLACE FUNCTION applicants.report_applicants_by_sector(p_from DATE, p_to DATE, p_municipality TEXT DEFAULT NULL)
RETURNS TABLE (area TEXT, pwd BIGINT, four_ps BIGINT, ofw BIGINT, former_ofw BIGINT, total BIGINT)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT
    min(b.area_label),
    count(*) FILTER (WHERE b.has_disability),
    count(*) FILTER (WHERE b.is_4ps),
    count(*) FILTER (WHERE b.is_ofw),
    count(*) FILTER (WHERE b.is_former_ofw),
    count(*)
  FROM applicants.report_applicant_base(p_from, p_to, p_municipality) b
  GROUP BY b.area_key
  ORDER BY min(b.area_order), min(b.area_label);
$$;

-- Reasons as the NSRP form lists them (UNEMPLOYED_REASON_OPTIONS), compared without case
CREATE OR REPLACE FUNCTION applicants.report_unemployed_by_reason(p_from DATE, p_to DATE, p_municipality TEXT DEFAULT NULL)
RETURNS TABLE (area TEXT, fresh_graduate BIGINT, finished_contract BIGINT, resigned BIGINT, laid_off BIGINT,
               retired BIGINT, family BIGINT, other BIGINT, unspecified BIGINT, total BIGINT)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT
    min(b.area_label),
    count(*) FILTER (WHERE b.reason = 'fresh graduate'),
    count(*) FILTER (WHERE b.reason = 'finished contract'),
    count(*) FILTER (WHERE b.reason = 'resigned'),
    count(*) FILTER (WHERE b.reason = 'laid off / terminated'),
    count(*) FILTER (WHERE b.reason = 'retired'),
    count(*) FILTER (WHERE b.reason = 'family responsibilities'),
    count(*) FILTER (WHERE b.reason IS NOT NULL AND b.reason NOT IN (
      'fresh graduate', 'finished contract', 'resigned', 'laid off / terminated', 'retired', 'family responsibilities')),
    count(*) FILTER (WHERE b.reason IS NULL),
    count(*)
  FROM (
    SELECT x.area_key, x.area_label, x.area_order, lower(NULLIF(btrim(x.unemployed_reason), '')) AS reason
    FROM applicants.report_applicant_base(p_from, p_to, p_municipality) x
    WHERE NOT x.is_employed
  ) b
  GROUP BY b.area_key
  ORDER BY min(b.area_order), min(b.area_label);
$$;

CREATE OR REPLACE FUNCTION applicants.report_unemployed_by_duration(p_from DATE, p_to DATE, p_municipality TEXT DEFAULT NULL)
RETURNS TABLE (area TEXT, under_1 BIGINT, months_1_3 BIGINT, months_4_6 BIGINT, months_7_11 BIGINT, year_up BIGINT,
               unspecified BIGINT, total BIGINT)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT
    min(b.area_label),
    count(*) FILTER (WHERE b.months_looking = 0),
    count(*) FILTER (WHERE b.months_looking BETWEEN 1 AND 3),
    count(*) FILTER (WHERE b.months_looking BETWEEN 4 AND 6),
    count(*) FILTER (WHERE b.months_looking BETWEEN 7 AND 11),
    count(*) FILTER (WHERE b.months_looking >= 12),
    count(*) FILTER (WHERE b.months_looking IS NULL OR b.months_looking < 0),
    count(*)
  FROM applicants.report_applicant_base(p_from, p_to, p_municipality) b
  WHERE NOT b.is_employed
  GROUP BY b.area_key
  ORDER BY min(b.area_order), min(b.area_label);
$$;

-- Every month of the period, months with no registration included (at most one row a month)
CREATE OR REPLACE FUNCTION applicants.report_registration_trend(p_from DATE, p_to DATE, p_municipality TEXT DEFAULT NULL)
RETURNS TABLE (month DATE, employed BIGINT, unemployed BIGINT, total BIGINT)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  WITH counted AS (
    SELECT
      b.registered_month,
      count(*) FILTER (WHERE b.is_employed) AS employed,
      count(*) FILTER (WHERE NOT b.is_employed) AS unemployed,
      count(*) AS total
    FROM applicants.report_applicant_base(p_from, p_to, p_municipality) b
    GROUP BY b.registered_month
  )
  SELECT
    m::DATE,
    COALESCE(c.employed, 0),
    COALESCE(c.unemployed, 0),
    COALESCE(c.total, 0)
  FROM generate_series(date_trunc('month', p_from), date_trunc('month', p_to), INTERVAL '1 month') m
  LEFT JOIN counted c ON c.registered_month = m::DATE
  ORDER BY m;
$$;

CREATE OR REPLACE FUNCTION applicants.report_preferred_occupations(p_from DATE, p_to DATE, p_municipality TEXT DEFAULT NULL)
RETURNS TABLE (occupation TEXT, jobseekers BIGINT, unemployed BIGINT)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT
    min(o.label),
    count(*),
    count(*) FILTER (WHERE NOT o.is_employed)
  FROM (
    SELECT DISTINCT ON (b.row_id, lower(regexp_replace(btrim(occ), '\s+', ' ', 'g')))
      b.row_id,
      lower(regexp_replace(btrim(occ), '\s+', ' ', 'g')) AS occ_key,
      regexp_replace(btrim(occ), '\s+', ' ', 'g') AS label,
      b.is_employed
    FROM (
      SELECT row_number() OVER () AS row_id, x.is_employed, x.preferred_occupations
      FROM applicants.report_applicant_base(p_from, p_to, p_municipality) x
      WHERE cardinality(x.preferred_occupations) > 0
    ) b
    CROSS JOIN LATERAL unnest(b.preferred_occupations) occ
    WHERE NULLIF(btrim(occ), '') IS NOT NULL
  ) o
  GROUP BY o.occ_key
  ORDER BY count(*) DESC, min(o.label)
  LIMIT 30;
$$;


-- ─── 5. Employer reports ───────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION employers.report_employers_by_industry(p_from DATE, p_to DATE, p_municipality TEXT DEFAULT NULL)
RETURNS TABLE (industry TEXT, private BIGINT, public BIGINT, total BIGINT)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT
    COALESCE(min(b.industry), 'Industry not set'),
    count(*) FILTER (WHERE b.is_private),
    count(*) FILTER (WHERE NOT b.is_private),
    count(*)
  FROM employers.report_establishment_base(p_from, p_to, p_municipality) b
  GROUP BY lower(b.industry)
  ORDER BY lower(b.industry) IS NULL, count(*) DESC, min(b.industry);
$$;

CREATE OR REPLACE FUNCTION employers.report_employers_by_size(p_from DATE, p_to DATE, p_municipality TEXT DEFAULT NULL)
RETURNS TABLE (area TEXT, micro BIGINT, small BIGINT, medium BIGINT, large BIGINT, unspecified BIGINT, total BIGINT)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT
    min(b.area_label),
    count(*) FILTER (WHERE b.workforce = 'Micro (1-9)'),
    count(*) FILTER (WHERE b.workforce = 'Small (10-99)'),
    count(*) FILTER (WHERE b.workforce = 'Medium (100-199)'),
    count(*) FILTER (WHERE b.workforce = 'Large (200 and up)'),
    count(*) FILTER (WHERE b.workforce IS NULL),
    count(*)
  FROM employers.report_establishment_base(p_from, p_to, p_municipality) b
  GROUP BY b.area_key
  ORDER BY min(b.area_order), min(b.area_label);
$$;

CREATE OR REPLACE FUNCTION esmdd.report_vacancies_solicited(p_from DATE, p_to DATE, p_municipality TEXT DEFAULT NULL)
RETURNS TABLE (area TEXT, employers BIGINT, postings BIGINT, slots BIGINT, open_slots BIGINT, pwd_slots BIGINT)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT
    min(b.area_label),
    count(DISTINCT b.establishment_id),
    count(*),
    COALESCE(sum(b.slots), 0),
    COALESCE(sum(b.slots) FILTER (WHERE b.is_open), 0),
    COALESCE(sum(b.slots) FILTER (WHERE b.accepts_pwd), 0)
  FROM esmdd.report_vacancy_base(p_from, p_to, p_municipality) b
  GROUP BY b.area_key
  ORDER BY min(b.area_order), min(b.area_label);
$$;

-- Pay is shown per rate as written on the vacancy: "₱14,000–18,000 / month; ₱400–650 / day"
CREATE OR REPLACE FUNCTION esmdd.report_in_demand_positions(p_from DATE, p_to DATE, p_municipality TEXT DEFAULT NULL)
RETURNS TABLE (position_title TEXT, employers BIGINT, postings BIGINT, slots BIGINT, pay TEXT)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  WITH vacancies AS (
    SELECT * FROM esmdd.report_vacancy_base(p_from, p_to, p_municipality) WHERE title_key <> ''
  ),
  top AS (
    SELECT
      v.title_key,
      min(v.title) AS title,
      count(DISTINCT v.establishment_id) AS employers,
      count(*) AS postings,
      COALESCE(sum(v.slots), 0) AS slots
    FROM vacancies v
    GROUP BY v.title_key
    ORDER BY COALESCE(sum(v.slots), 0) DESC, count(*) DESC, min(v.title)
    LIMIT 30
  ),
  pay AS (
    SELECT
      r.title_key,
      string_agg(
        '₱' || to_char(r.low, 'FM999,999,990') ||
          CASE WHEN r.high > r.low THEN '–' || to_char(r.high, 'FM999,999,990') ELSE '' END ||
          ' / ' || CASE r.rate WHEN 'monthly' THEN 'month' WHEN 'daily' THEN 'day' WHEN 'hourly' THEN 'hour' ELSE r.rate END,
        '; ' ORDER BY CASE r.rate WHEN 'monthly' THEN 1 WHEN 'daily' THEN 2 ELSE 3 END
      ) AS pay
    FROM (
      SELECT v.title_key, v.salary_rate AS rate, round(min(v.salary_amount)) AS low, round(max(v.salary_amount)) AS high
      FROM vacancies v
      WHERE v.salary_amount IS NOT NULL AND v.title_key IN (SELECT t.title_key FROM top t)
      GROUP BY v.title_key, v.salary_rate
    ) r
    GROUP BY r.title_key
  )
  SELECT t.title, t.employers, t.postings, t.slots, p.pay
  FROM top t
  LEFT JOIN pay p ON p.title_key = t.title_key
  ORDER BY t.slots DESC, t.postings DESC, t.title;
$$;

-- Snapshot of today (the dates are ignored). SECURITY DEFINER: "no applicants yet" reads job applications,
-- whose RLS calls a function per row; report_town() checks the caller once.
CREATE OR REPLACE FUNCTION esmdd.report_hard_to_fill_vacancies(p_from DATE DEFAULT NULL, p_to DATE DEFAULT NULL, p_municipality TEXT DEFAULT NULL)
RETURNS TABLE (area TEXT, postings BIGINT, slots BIGINT, under_30 BIGINT, days_30_59 BIGINT, days_60_89 BIGINT,
               days_90_up BIGINT, no_applicants BIGINT)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_town TEXT := applicants.report_town(p_municipality);
  v_today DATE := (now() AT TIME ZONE 'Asia/Manila')::DATE;
BEGIN
  RETURN QUERY
    SELECT
      min(t.area_label),
      count(*),
      COALESCE(sum(t.slots), 0),
      count(*) FILTER (WHERE t.days_open < 30),
      count(*) FILTER (WHERE t.days_open BETWEEN 30 AND 59),
      count(*) FILTER (WHERE t.days_open BETWEEN 60 AND 89),
      count(*) FILTER (WHERE t.days_open >= 90),
      count(*) FILTER (WHERE NOT t.has_applicants)
    FROM (
      SELECT
        applicants.report_area_key(v_town, core.normalize_place(e.city_municipality), e.barangay) AS area_key,
        applicants.report_area_label(v_town, core.normalize_place(e.city_municipality), e.barangay) AS area_label,
        applicants.report_area_order(v_town, core.normalize_place(e.city_municipality), e.barangay) AS area_order,
        GREATEST(COALESCE(v.vacancy_count, 1), 0) AS slots,
        v_today - COALESCE(v.posting_date, (v.created_at AT TIME ZONE 'Asia/Manila')::DATE) AS days_open,
        EXISTS (SELECT 1 FROM esmdd.job_vacancy_applications j WHERE j.job_vacancy_id = v.id) AS has_applicants
      FROM esmdd.job_vacancies v
      LEFT JOIN employers.establishments e ON e.id = v.establishment_id
      WHERE v.status = 'open'
        AND (v.valid_until IS NULL OR v.valid_until >= v_today)
        AND (v_town IS NULL OR core.normalize_place(e.city_municipality) = v_town)
    ) t
    GROUP BY t.area_key
    ORDER BY min(t.area_order), min(t.area_label);
END;
$$;

-- Snapshot of today: Pending / Verified employers, active when they posted a vacancy in the last 6 months.
-- The town comes from report_town(), so a Municipal PESO always gets its own.
CREATE OR REPLACE FUNCTION employers.report_employer_activity(p_from DATE DEFAULT NULL, p_to DATE DEFAULT NULL, p_municipality TEXT DEFAULT NULL)
RETURNS TABLE (area TEXT, active BIGINT, inactive BIGINT, total BIGINT)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_town TEXT := applicants.report_town(p_municipality);
  v_since DATE := (now() AT TIME ZONE 'Asia/Manila')::DATE - 182;
BEGIN
  RETURN QUERY
    SELECT
      min(t.area_label),
      count(*) FILTER (WHERE t.is_active),
      count(*) FILTER (WHERE NOT t.is_active),
      count(*)
    FROM (
      SELECT
        applicants.report_area_key(v_town, core.normalize_place(e.city_municipality), e.barangay) AS area_key,
        applicants.report_area_label(v_town, core.normalize_place(e.city_municipality), e.barangay) AS area_label,
        applicants.report_area_order(v_town, core.normalize_place(e.city_municipality), e.barangay) AS area_order,
        EXISTS (
          SELECT 1 FROM esmdd.job_vacancies v
          WHERE v.establishment_id = e.id
            AND COALESCE(v.posting_date, (v.created_at AT TIME ZONE 'Asia/Manila')::DATE) >= v_since
        ) AS is_active
      FROM employers.establishments e
      WHERE e.status <> 'Rejected'
        AND (v_town IS NULL OR core.normalize_place(e.city_municipality) = v_town)
    ) t
    GROUP BY t.area_key
    ORDER BY min(t.area_order), min(t.area_label);
END;
$$;


-- ─── 6. Placement reports ──────────────────────────────────────────────────────

-- Per area: applicants registered, vacancy slots posted (employer's area), applications made, and hires
-- (applications moved to hired + hired on the spot at job fairs), all in the period. Applicants count in
-- their home area; a hire on the spot with no registry record counts in the job fair's town.
-- SECURITY DEFINER (see the header); the applicant scope is 171's, written out.
CREATE OR REPLACE FUNCTION esmdd.report_peso_performance(p_from DATE, p_to DATE, p_municipality TEXT DEFAULT NULL)
RETURNS TABLE (area TEXT, registered BIGINT, slots BIGINT, applied BIGINT, placed BIGINT)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_town TEXT := applicants.report_town(p_municipality);
  v_served BOOLEAN := v_town IS NOT NULL AND v_town = core.current_municipality();
  v_start TIMESTAMPTZ := p_from::TIMESTAMP AT TIME ZONE 'Asia/Manila';
  v_end TIMESTAMPTZ := (p_to + 1)::TIMESTAMP AT TIME ZONE 'Asia/Manila';
BEGIN
  PERFORM applicants.report_check_period(p_from, p_to);

  RETURN QUERY
    WITH parts AS (
      -- Registered (report_applicant_base runs as this function's owner: its own WHERE is the scope)
      SELECT b.area_key, b.area_label, b.area_order, 1 AS registered, 0 AS slots, 0 AS applied, 0 AS placed
      FROM applicants.report_applicant_base(p_from, p_to, v_town) b

      UNION ALL
      -- Slots posted
      SELECT v.area_key, v.area_label, v.area_order, 0, v.slots, 0, 0
      FROM esmdd.report_vacancy_base(p_from, p_to, v_town) v

      UNION ALL
      -- Applications made
      SELECT
        applicants.report_area_key(v_town, a.municipality_key, applicants.report_barangay(a.address)),
        applicants.report_area_label(v_town, a.municipality_key, applicants.report_barangay(a.address)),
        applicants.report_area_order(v_town, a.municipality_key, applicants.report_barangay(a.address)),
        0, 0, 1, 0
      FROM esmdd.job_vacancy_applications j
      JOIN applicants.applicants a ON a.id = j.applicant_id
      WHERE j.created_at >= v_start
        AND j.created_at < v_end
        AND (
          v_town IS NULL
          OR a.municipality_key = v_town
          OR (v_served AND (
            a.entered_by_office = v_town
            OR a.id IN (SELECT o.applicant_id FROM applicants.applicant_offices o WHERE o.office_key = v_town)
          ))
        )

      UNION ALL
      -- Hired through a vacancy (counted on the day the application last changed while hired)
      SELECT
        applicants.report_area_key(v_town, a.municipality_key, applicants.report_barangay(a.address)),
        applicants.report_area_label(v_town, a.municipality_key, applicants.report_barangay(a.address)),
        applicants.report_area_order(v_town, a.municipality_key, applicants.report_barangay(a.address)),
        0, 0, 0, 1
      FROM esmdd.job_vacancy_applications j
      JOIN applicants.applicants a ON a.id = j.applicant_id
      WHERE j.stage = 'hired'
        AND j.updated_at >= v_start
        AND j.updated_at < v_end
        AND (
          v_town IS NULL
          OR a.municipality_key = v_town
          OR (v_served AND (
            a.entered_by_office = v_town
            OR a.id IN (SELECT o.applicant_id FROM applicants.applicant_offices o WHERE o.office_key = v_town)
          ))
        )

      UNION ALL
      -- Hired on the spot at a job fair: the applicant's area, or the fair's town without a registry record
      SELECT
        applicants.report_area_key(v_town, COALESCE(a.municipality_key, core.normalize_place(f.municipality)),
                                   applicants.report_barangay(a.address)),
        applicants.report_area_label(v_town, COALESCE(a.municipality_key, core.normalize_place(f.municipality)),
                                     applicants.report_barangay(a.address)),
        applicants.report_area_order(v_town, COALESCE(a.municipality_key, core.normalize_place(f.municipality)),
                                     applicants.report_barangay(a.address)),
        0, 0, 1, 1
      FROM esmdd.hots h
      JOIN esmdd.job_fairs f ON f.id = h.job_fair_id
      LEFT JOIN applicants.applicants a ON a.id = h.applicant_id
      WHERE h.hired_date >= p_from
        AND h.hired_date <= p_to
        AND (
          v_town IS NULL
          OR (a.id IS NULL AND core.normalize_place(f.municipality) = v_town)
          OR a.municipality_key = v_town
          OR (v_served AND a.id IS NOT NULL AND (
            a.entered_by_office = v_town
            OR a.id IN (SELECT o.applicant_id FROM applicants.applicant_offices o WHERE o.office_key = v_town)
          ))
        )
    )
    SELECT
      min(p.area_label),
      sum(p.registered)::BIGINT,
      sum(p.slots)::BIGINT,
      sum(p.applied)::BIGINT,
      sum(p.placed)::BIGINT
    FROM parts p
    GROUP BY p.area_key
    ORDER BY min(p.area_order), min(p.area_label);
END;
$$;

-- Per occupation (title compared without case or extra spaces): jobseekers registered in the period who
-- want it, and vacancy slots posted for it in the period. The 30 with the most of either. Both sides use
-- report_town(), so a Municipal PESO always gets its own town.
CREATE OR REPLACE FUNCTION esmdd.report_supply_demand(p_from DATE, p_to DATE, p_municipality TEXT DEFAULT NULL)
RETURNS TABLE (occupation TEXT, jobseekers BIGINT, slots BIGINT)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  WITH supply AS (
    SELECT o.occ_key, min(o.label) AS label, count(*) AS jobseekers
    FROM (
      SELECT DISTINCT ON (b.row_id, lower(regexp_replace(btrim(occ), '\s+', ' ', 'g')))
        b.row_id,
        lower(regexp_replace(btrim(occ), '\s+', ' ', 'g')) AS occ_key,
        regexp_replace(btrim(occ), '\s+', ' ', 'g') AS label
      FROM (
        SELECT row_number() OVER () AS row_id, x.preferred_occupations
        FROM applicants.report_applicant_base(p_from, p_to, applicants.report_town(p_municipality)) x
        WHERE cardinality(x.preferred_occupations) > 0
      ) b
      CROSS JOIN LATERAL unnest(b.preferred_occupations) occ
      WHERE NULLIF(btrim(occ), '') IS NOT NULL
    ) o
    GROUP BY o.occ_key
  ),
  demand AS (
    SELECT v.title_key AS occ_key, min(v.title) AS label, COALESCE(sum(v.slots), 0) AS slots
    FROM esmdd.report_vacancy_base(p_from, p_to, p_municipality) v
    WHERE v.title_key <> ''
    GROUP BY v.title_key
  )
  SELECT
    COALESCE(s.label, d.label),
    COALESCE(s.jobseekers, 0),
    COALESCE(d.slots, 0)::BIGINT
  FROM supply s
  FULL JOIN demand d ON d.occ_key = s.occ_key
  ORDER BY GREATEST(COALESCE(s.jobseekers, 0), COALESCE(d.slots, 0)) DESC, COALESCE(s.label, d.label)
  LIMIT 30;
$$;

-- One row per job fair that started in the period (a town's own fairs when one town is asked for).
-- SECURITY DEFINER (see the header). Each count reads its table's job_fair_id index.
CREATE OR REPLACE FUNCTION esmdd.report_job_fair_results(p_from DATE, p_to DATE, p_municipality TEXT DEFAULT NULL)
RETURNS TABLE (job_fair TEXT, town TEXT, held_on DATE, employers BIGINT, slots BIGINT, registered BIGINT,
               attended BIGINT, hired_on_the_spot BIGINT)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_town TEXT := applicants.report_town(p_municipality);
  v_start TIMESTAMPTZ := p_from::TIMESTAMP AT TIME ZONE 'Asia/Manila';
  v_end TIMESTAMPTZ := (p_to + 1)::TIMESTAMP AT TIME ZONE 'Asia/Manila';
BEGIN
  PERFORM applicants.report_check_period(p_from, p_to);

  RETURN QUERY
    SELECT
      f.title,
      COALESCE(NULLIF(btrim(f.municipality), ''), 'Province-wide'),
      (f.start_date AT TIME ZONE 'Asia/Manila')::DATE,
      (SELECT count(*) FROM esmdd.job_fair_participants p WHERE p.job_fair_id = f.id),
      (SELECT COALESCE(sum(GREATEST(COALESCE(jv.vacancy_count, 1), 0)), 0)::BIGINT
         FROM esmdd.job_fair_vacancies jv WHERE jv.job_fair_id = f.id),
      (SELECT count(*) FROM esmdd.job_fair_applicants ja WHERE ja.job_fair_id = f.id),
      (SELECT count(*) FROM esmdd.job_fair_applicants ja WHERE ja.job_fair_id = f.id AND ja.status = 'Attended'),
      (SELECT count(*) FROM esmdd.hots h WHERE h.job_fair_id = f.id)
    FROM esmdd.job_fairs f
    WHERE f.start_date >= v_start
      AND f.start_date < v_end
      AND (v_town IS NULL OR core.normalize_place(f.municipality) = v_town)
    ORDER BY f.start_date, f.title;
END;
$$;


-- ─── 7. Grants ─────────────────────────────────────────────────────────────────

DO $$
DECLARE
  fn TEXT;
BEGIN
  -- Internal pieces: callable by signed-in users (the reports run as them), never anonymously
  FOREACH fn IN ARRAY ARRAY[
    'applicants.highest_education_level(JSONB)',
    'applicants.report_area_key(TEXT, TEXT, TEXT)',
    'applicants.report_area_label(TEXT, TEXT, TEXT)',
    'applicants.report_area_order(TEXT, TEXT, TEXT)',
    'applicants.report_barangay(JSONB)',
    'applicants.report_town(TEXT)',
    'applicants.report_check_period(DATE, DATE)',
    'applicants.report_applicant_base(DATE, DATE, TEXT)',
    'employers.report_establishment_base(DATE, DATE, TEXT)',
    'esmdd.report_vacancy_base(DATE, DATE, TEXT)',
    -- The reports
    'applicants.report_applicants_by_age(DATE, DATE, TEXT)',
    'applicants.report_applicants_by_education(DATE, DATE, TEXT)',
    'applicants.report_applicants_by_sector(DATE, DATE, TEXT)',
    'applicants.report_unemployed_by_reason(DATE, DATE, TEXT)',
    'applicants.report_unemployed_by_duration(DATE, DATE, TEXT)',
    'applicants.report_registration_trend(DATE, DATE, TEXT)',
    'applicants.report_preferred_occupations(DATE, DATE, TEXT)',
    'employers.report_employers_by_industry(DATE, DATE, TEXT)',
    'employers.report_employers_by_size(DATE, DATE, TEXT)',
    'esmdd.report_vacancies_solicited(DATE, DATE, TEXT)',
    'esmdd.report_in_demand_positions(DATE, DATE, TEXT)',
    'esmdd.report_hard_to_fill_vacancies(DATE, DATE, TEXT)',
    'employers.report_employer_activity(DATE, DATE, TEXT)',
    'esmdd.report_peso_performance(DATE, DATE, TEXT)',
    'esmdd.report_supply_demand(DATE, DATE, TEXT)',
    'esmdd.report_job_fair_results(DATE, DATE, TEXT)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', fn);
  END LOOP;
END;
$$;

COMMIT;

ANALYZE applicants.applicants;
ANALYZE employers.establishments;
ANALYZE esmdd.job_vacancies;
ANALYZE esmdd.job_vacancy_applications;
ANALYZE esmdd.hots;
