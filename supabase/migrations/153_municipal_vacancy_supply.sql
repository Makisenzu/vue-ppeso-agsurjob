-- ════════════════════════════════════════════════════════════════════════════
-- 153 · Municipal PESO Vacancies: the province's openings against the town's own jobseekers' skills
-- ════════════════════════════════════════════════════════════════════════════
-- A view-only list for a Municipal PESO, so it can tell which openings its own jobseekers could fill:
--
--   source 'company'   job openings of companies anywhere in the province (esmdd.job_vacancies), counted as
--                      Skills Demand counts them (150): employer approved / Form 2 Verified, or offered at a job fair
--   source 'job_fair'  vacancies offered at any job fair: the town's own, other towns' and Provincial PESO's
--
-- Openings in other towns are listed too: the town's jobseekers can be supplied to them. is_my_town marks
-- the ones in the town (company: the employer's town; job fair: the fair's town).
--
-- For each row, the town's jobseekers (applicants.sr_profiles of the town, every one in its registry, 125)
-- are matched against the vacancy's required skills that are linked to the skill list (core.skills):
--   ready    have every required skill
--   partial  have some of them
-- Both are NULL when the vacancy names no linked required skill. p_supply 'UNEMPLOYED' (default) counts only
-- jobseekers not employed, as Skills Demand does; 'ALL' counts everyone.
--
--   esmdd.municipal_vacancy_supply(p_supply TEXT DEFAULT 'UNEMPLOYED')                    the list
--   esmdd.municipal_vacancy_skill_supply(p_vacancy_id UUID, p_supply TEXT DEFAULT ...)    one vacancy, per skill
--
-- Counts only: no personal data. Municipal PESO with a town on its account only; others get no rows.
-- Depends on 110, 125, 148, 150. Safe to re-run.

BEGIN;

DROP FUNCTION IF EXISTS esmdd.municipal_vacancy_supply(TEXT);

CREATE FUNCTION esmdd.municipal_vacancy_supply(p_supply TEXT DEFAULT 'UNEMPLOYED')
RETURNS TABLE (
  row_id TEXT,
  source TEXT,
  vacancy_id UUID,
  job_fair_id UUID,
  job_fair_title TEXT,
  job_fair_date DATE,
  job_fair_town TEXT,
  position_title TEXT,
  employer_name TEXT,
  place TEXT,
  slots INT,
  valid_until DATE,
  is_open BOOLEAN,
  is_my_town BOOLEAN,
  required_skills TEXT[],
  linked_skills INT,
  ready INT,
  partial INT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH ctx AS (
    SELECT
      nullif(applicants.sr_normalize_geo(core.current_municipality()), '') AS town,
      (now() AT TIME ZONE 'Asia/Manila')::DATE AS today
    WHERE core.has_role('municipal_peso')
  ),
  company_rows AS (
    SELECT
      'company:' || v.id::TEXT AS row_id,
      'company'::TEXT AS source,
      v.id AS vacancy_id,
      NULL::UUID AS job_fair_id,
      NULL::TEXT AS job_fair_title,
      NULL::DATE AS job_fair_date,
      NULL::TEXT AS job_fair_town,
      v.position_title::TEXT AS position_title,
      coalesce(nullif(btrim(c.company_name), ''), e.business_name)::TEXT AS employer_name,
      coalesce(nullif(btrim(e.city_municipality), ''), 'Unspecified')::TEXT AS place,
      greatest(coalesce(v.vacancy_count, 1), 1)::INT AS slots,
      v.valid_until::DATE AS valid_until,
      (coalesce(v.status::TEXT, 'open') = 'open' AND (v.valid_until IS NULL OR v.valid_until::DATE >= x.today)) AS is_open,
      coalesce(applicants.sr_normalize_geo(e.city_municipality) = x.town, false) AS is_my_town
    FROM esmdd.job_vacancies v
    JOIN employers.establishments e ON e.id = v.establishment_id
    LEFT JOIN employers.companies c ON c.id = e.company_id
    CROSS JOIN ctx x
    WHERE x.town IS NOT NULL
      AND (c.verification_status::TEXT = 'approved' OR (e.company_id IS NULL AND e.status::TEXT = 'Verified')
           OR EXISTS (SELECT 1 FROM esmdd.job_fair_vacancies jfv WHERE jfv.job_vacancy_id = v.id))
  ),
  job_fair_rows AS (
    SELECT
      'job_fair:' || jfv.id::TEXT AS row_id,
      'job_fair'::TEXT AS source,
      v.id AS vacancy_id,
      f.id AS job_fair_id,
      f.title::TEXT AS job_fair_title,
      f.start_date::DATE AS job_fair_date,
      nullif(btrim(f.municipality), '')::TEXT AS job_fair_town,
      v.position_title::TEXT AS position_title,
      coalesce(nullif(btrim(c.company_name), ''), e.business_name)::TEXT AS employer_name,
      coalesce(nullif(btrim(e.city_municipality), ''), 'Unspecified')::TEXT AS place,
      greatest(coalesce(jfv.vacancy_count, v.vacancy_count, 1), 1)::INT AS slots,
      f.end_date::DATE AS valid_until,
      (coalesce(jfv.status::TEXT, 'open') = 'open' AND f.end_date::DATE >= x.today) AS is_open,
      coalesce(applicants.sr_normalize_geo(f.municipality) = x.town, false) AS is_my_town
    FROM esmdd.job_fair_vacancies jfv
    JOIN esmdd.job_fairs f ON f.id = jfv.job_fair_id
    JOIN esmdd.job_vacancies v ON v.id = jfv.job_vacancy_id
    JOIN employers.establishments e ON e.id = v.establishment_id
    LEFT JOIN employers.companies c ON c.id = e.company_id
    CROSS JOIN ctx x
    WHERE x.town IS NOT NULL
  ),
  vrows AS (
    SELECT * FROM company_rows
    UNION ALL
    SELECT * FROM job_fair_rows
  ),
  -- Required skills linked to the skill list: the ones the town's supply is matched against
  req AS (
    SELECT DISTINCT ks.job_vacancy_id AS vacancy_id, ks.skill_id
    FROM esmdd.job_vacancy_skills ks
    WHERE ks.is_required AND ks.skill_id IS NOT NULL
      AND ks.job_vacancy_id IN (SELECT r.vacancy_id FROM vrows r)
  ),
  need AS (
    SELECT q.vacancy_id, count(*)::INT AS n FROM req q GROUP BY q.vacancy_id
  ),
  pool AS (
    SELECT DISTINCT i.applicant_id, i.skill_id
    FROM applicants.applicant_skill_index i
    JOIN applicants.sr_profiles sp ON sp.applicant_id = i.applicant_id
    JOIN applicants.applicants a ON a.id = i.applicant_id
    CROSS JOIN ctx x
    WHERE sp.municipality_key = x.town
      AND i.skill_id IN (SELECT q.skill_id FROM req q)
      AND (coalesce(p_supply, 'UNEMPLOYED') = 'ALL' OR lower(coalesce(a.employment_status, 'Unemployed')) LIKE '%unemployed%')
  ),
  hits AS (
    SELECT q.vacancy_id, p.applicant_id, count(*)::INT AS n
    FROM req q
    JOIN pool p ON p.skill_id = q.skill_id
    GROUP BY q.vacancy_id, p.applicant_id
  ),
  supply AS (
    SELECT
      h.vacancy_id,
      (count(*) FILTER (WHERE h.n >= nd.n))::INT AS ready,
      (count(*) FILTER (WHERE h.n < nd.n))::INT AS partial
    FROM hits h
    JOIN need nd ON nd.vacancy_id = h.vacancy_id
    GROUP BY h.vacancy_id
  ),
  -- Every required skill by name, linked or not, for display
  names AS (
    SELECT ks.job_vacancy_id AS vacancy_id,
           array_agg(DISTINCT btrim(ks.skill_name) ORDER BY btrim(ks.skill_name)) AS skills
    FROM esmdd.job_vacancy_skills ks
    WHERE ks.is_required AND nullif(btrim(ks.skill_name), '') IS NOT NULL
      AND ks.job_vacancy_id IN (SELECT r.vacancy_id FROM vrows r)
    GROUP BY ks.job_vacancy_id
  )
  SELECT
    r.row_id,
    r.source,
    r.vacancy_id,
    r.job_fair_id,
    r.job_fair_title,
    r.job_fair_date,
    r.job_fair_town,
    r.position_title,
    r.employer_name,
    r.place,
    r.slots,
    r.valid_until,
    r.is_open,
    r.is_my_town,
    coalesce(nm.skills, ARRAY[]::TEXT[]),
    coalesce(nd.n, 0),
    CASE WHEN nd.n IS NULL THEN NULL ELSE coalesce(s.ready, 0) END,
    CASE WHEN nd.n IS NULL THEN NULL ELSE coalesce(s.partial, 0) END
  FROM vrows r
  LEFT JOIN need nd ON nd.vacancy_id = r.vacancy_id
  LEFT JOIN supply s ON s.vacancy_id = r.vacancy_id
  LEFT JOIN names nm ON nm.vacancy_id = r.vacancy_id
  ORDER BY r.is_open DESC, r.is_my_town DESC, r.job_fair_date DESC NULLS LAST, r.slots DESC, r.position_title, r.row_id
  LIMIT 2000;
$$;

REVOKE ALL ON FUNCTION esmdd.municipal_vacancy_supply(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION esmdd.municipal_vacancy_supply(TEXT) TO authenticated;


-- ─── One vacancy, skill by skill ────────────────────────────────────────────
-- For the vacancy's page: each required skill and how many of the town's jobseekers have it (same supply
-- rule as above). holders is NULL for a skill not linked to the skill list (it cannot be matched).

DROP FUNCTION IF EXISTS esmdd.municipal_vacancy_skill_supply(UUID, TEXT);

CREATE FUNCTION esmdd.municipal_vacancy_skill_supply(p_vacancy_id UUID, p_supply TEXT DEFAULT 'UNEMPLOYED')
RETURNS TABLE (
  skill_name TEXT,
  holders INT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH ctx AS (
    SELECT nullif(applicants.sr_normalize_geo(core.current_municipality()), '') AS town
    WHERE core.has_role('municipal_peso')
  ),
  skills AS (
    SELECT
      coalesce(sk.name, min(btrim(ks.skill_name)))::TEXT AS skill_name,
      ks.skill_id
    FROM esmdd.job_vacancy_skills ks
    LEFT JOIN core.skills sk ON sk.id = ks.skill_id
    WHERE ks.job_vacancy_id = p_vacancy_id AND ks.is_required AND nullif(btrim(ks.skill_name), '') IS NOT NULL
    GROUP BY ks.skill_id, sk.name, CASE WHEN ks.skill_id IS NULL THEN lower(btrim(ks.skill_name)) END
  )
  SELECT
    s.skill_name,
    CASE WHEN s.skill_id IS NULL THEN NULL ELSE (
      SELECT count(DISTINCT i.applicant_id)::INT
      FROM applicants.applicant_skill_index i
      JOIN applicants.sr_profiles sp ON sp.applicant_id = i.applicant_id
      JOIN applicants.applicants a ON a.id = i.applicant_id
      WHERE i.skill_id = s.skill_id
        AND sp.municipality_key = x.town
        AND (coalesce(p_supply, 'UNEMPLOYED') = 'ALL' OR lower(coalesce(a.employment_status, 'Unemployed')) LIKE '%unemployed%')
    ) END
  FROM skills s
  CROSS JOIN ctx x
  WHERE x.town IS NOT NULL
  ORDER BY s.skill_name;
$$;

REVOKE ALL ON FUNCTION esmdd.municipal_vacancy_skill_supply(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION esmdd.municipal_vacancy_skill_supply(UUID, TEXT) TO authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';
