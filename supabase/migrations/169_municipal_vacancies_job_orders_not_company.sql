-- ════════════════════════════════════════════════════════════════════════════
-- 169 · Municipal Vacancies: a Company Opening is a registered company's own posting
-- ════════════════════════════════════════════════════════════════════════════
-- municipal_vacancy_supply (156) listed as source 'company' every esmdd.job_vacancies row whose employer was
-- an approved company, OR a Verified establishment with no company account, OR offered at a job fair. A
-- recruitment activity's job order is a job_vacancies row under the agency's PESO-encoded establishment (041),
-- so every LRA / SRA job order showed as a "Company Opening" as well as a Recruitment Activity vacancy.
--
-- Same function as 156, with source 'company' narrowed to what a company opening is: a vacancy a registered
-- company posted, i.e. its establishment has an approved company account and it is not a recruitment
-- activity's job order. Every vacancy is still listed:
--   company               a registered company's own posting
--   job_fair              each job fair offer (PESO-encoded or the company's)
--   recruitment_activity  each LRA / SRA job order, with the activity's type, town and date
-- The NOT EXISTS reads idx_recruitment_activity_vacancies_job_vacancy_id (041). Safe to re-run.
-- ════════════════════════════════════════════════════════════════════════════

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
  activity_id UUID,
  activity_type TEXT,
  activity_date DATE,
  activity_town TEXT,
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
      NULL::UUID AS activity_id,
      NULL::TEXT AS activity_type,
      NULL::DATE AS activity_date,
      NULL::TEXT AS activity_town,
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
      -- A company opening is one a registered company posted itself: an approved company account
      AND c.verification_status::TEXT = 'approved'
      -- A recruitment activity's job order lives in job_vacancies too (041), even after the agency claims
      -- its establishment (074): it is listed as the activity's vacancy (activity_rows), not as a company opening
      AND NOT EXISTS (SELECT 1 FROM esmdd.recruitment_activity_vacancies rav WHERE rav.job_vacancy_id = v.id)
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
      NULL::UUID AS activity_id,
      NULL::TEXT AS activity_type,
      NULL::DATE AS activity_date,
      NULL::TEXT AS activity_town,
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
  activity_rows AS (
    SELECT
      'recruitment_activity:' || rav.id::TEXT AS row_id,
      'recruitment_activity'::TEXT AS source,
      v.id AS vacancy_id,
      NULL::UUID AS job_fair_id,
      NULL::TEXT AS job_fair_title,
      NULL::DATE AS job_fair_date,
      NULL::TEXT AS job_fair_town,
      a.id AS activity_id,
      a.type::TEXT AS activity_type,
      a.start_date::DATE AS activity_date,
      nullif(btrim(a.office_municipality), '')::TEXT AS activity_town,
      v.position_title::TEXT AS position_title,
      coalesce(nullif(btrim(c.company_name), ''), e.business_name)::TEXT AS employer_name,
      coalesce(nullif(btrim(a.city_municipality), ''), nullif(btrim(e.city_municipality), ''), 'Unspecified')::TEXT AS place,
      greatest(coalesce(rav.vacancy_count, v.vacancy_count, 1), 1)::INT AS slots,
      a.end_date::DATE AS valid_until,
      (coalesce(rav.status::TEXT, 'open') = 'open' AND (a.end_date IS NULL OR a.end_date::DATE >= x.today)) AS is_open,
      coalesce(applicants.sr_normalize_geo(a.office_municipality) = x.town, false) AS is_my_town
    FROM esmdd.recruitment_activity_vacancies rav
    JOIN esmdd.recruitment_activities a ON a.id = rav.activity_id
    JOIN esmdd.job_vacancies v ON v.id = rav.job_vacancy_id
    JOIN employers.establishments e ON e.id = v.establishment_id
    LEFT JOIN employers.companies c ON c.id = e.company_id
    CROSS JOIN ctx x
    WHERE x.town IS NOT NULL
  ),
  vrows AS (
    SELECT * FROM company_rows
    UNION ALL
    SELECT * FROM job_fair_rows
    UNION ALL
    SELECT * FROM activity_rows
  ),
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
    r.activity_id,
    r.activity_type,
    r.activity_date,
    r.activity_town,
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
  ORDER BY r.is_open DESC, r.is_my_town DESC, coalesce(r.job_fair_date, r.activity_date) DESC NULLS LAST, r.slots DESC,
           r.position_title, r.row_id
  LIMIT 2000;
$$;

REVOKE ALL ON FUNCTION esmdd.municipal_vacancy_supply(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION esmdd.municipal_vacancy_supply(TEXT) TO authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';
