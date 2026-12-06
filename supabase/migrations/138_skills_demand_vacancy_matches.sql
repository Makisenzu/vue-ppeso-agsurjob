-- ════════════════════════════════════════════════════════════════════════════
-- 138 · Skills Demand → By Vacancy: the top jobseekers for the picked vacancy
-- ════════════════════════════════════════════════════════════════════════════
-- With a job vacancy picked, Skills Demand lists its required skills. Provincial PESO also wants the people
-- best suited to it: the jobseekers who meet the most of its required skills.
--
--   esmdd.skills_demand_vacancy_matches(vacancy, supply, limit = 3)
--
-- A required skill is met when it is on the jobseeker's record (applicants.applicant_skill_index) or they
-- completed a training that teaches it, the same rule as Skills Demand's supply (118). Agusan del Sur
-- residents only (applicants.sr_profiles.is_agusan); p_supply 'UNEMPLOYED' (default) or 'ALL' as on the page.
-- Order: most required skills met, then those living in the vacancy's municipality, then by name.
-- Jobseekers who meet none are left out. Required skills not linked to the Skill List yet are not counted.
--
-- Returns names, contacts and basic details (sex, civil status, birth date, employment status, address), so only Provincial PESO / admin get rows (esmdd.skills_training_is_staff),
-- like esmdd.skills_demand_supply (118). Safe to re-run.

BEGIN;

DROP FUNCTION IF EXISTS esmdd.skills_demand_vacancy_matches(UUID, TEXT, INT);

CREATE FUNCTION esmdd.skills_demand_vacancy_matches(
  p_vacancy_id UUID,
  p_supply TEXT DEFAULT 'UNEMPLOYED',
  p_limit INT DEFAULT 3
)
RETURNS TABLE (
  applicant_id UUID,
  surname TEXT,
  first_name TEXT,
  middle_name TEXT,
  suffix TEXT,
  contact_number TEXT,
  email TEXT,
  sex TEXT,
  civil_status TEXT,
  date_of_birth DATE,
  employment_status TEXT,
  barangay TEXT,
  municipality TEXT,
  matched INT,
  required INT,
  matched_skills TEXT[],
  missing_skills TEXT[]
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH vac AS (
    SELECT coalesce(nullif(applicants.sr_normalize_geo(e.city_municipality), ''), 'unspecified') AS pkey
    FROM esmdd.job_vacancies v
    JOIN employers.establishments e ON e.id = v.establishment_id
    WHERE v.id = p_vacancy_id
  ),
  -- The vacancy's required skills (two wordings of one skill count once)
  sk AS (
    SELECT DISTINCT ks.skill_id AS sid, s.name::TEXT AS name
    FROM esmdd.job_vacancy_skills ks
    JOIN core.skills s ON s.id = ks.skill_id
    WHERE ks.job_vacancy_id = p_vacancy_id AND ks.is_required AND ks.skill_id IS NOT NULL
  ),
  -- One row per jobseeker and required skill they have: on their record, or from a completed training
  has AS (
    SELECT i.applicant_id AS aid, i.skill_id AS sid
    FROM applicants.applicant_skill_index i
    JOIN applicants.applicants a ON a.id = i.applicant_id
    WHERE i.skill_id IN (SELECT sk.sid FROM sk)
      AND (coalesce(p_supply, 'UNEMPLOYED') = 'ALL' OR lower(coalesce(a.employment_status, 'Unemployed')) LIKE '%unemployed%')
    UNION
    SELECT p.applicant_id, ts.skill_id
    FROM esmdd.skills_training_skills ts
    JOIN esmdd.skills_training_participants p ON p.training_id = ts.training_id AND p.completion_status = 'Completed'
    WHERE ts.skill_id IN (SELECT sk.sid FROM sk)
      AND (coalesce(p_supply, 'UNEMPLOYED') = 'ALL' OR p.employment_status NOT IN ('Hired', 'Self-Employed'))
  ),
  scored AS (
    SELECT h.aid, count(*)::INT AS matched, array_agg(sk.name ORDER BY sk.name) AS matched_skills
    FROM has h
    JOIN sk ON sk.sid = h.sid
    GROUP BY h.aid
  )
  SELECT
    a.id,
    upper(btrim(a.surname))::TEXT,
    btrim(a.first_name)::TEXT,
    nullif(btrim(coalesce(a.middle_name, '')), '')::TEXT,
    nullif(btrim(coalesce(a.suffix, '')), '')::TEXT,
    nullif(array_to_string(a.contact_numbers, ', '), '')::TEXT,
    nullif(btrim(coalesce(a.email, '')), '')::TEXT,
    nullif(btrim(coalesce(a.sex, '')), '')::TEXT,
    nullif(btrim(coalesce(a.civil_status, '')), '')::TEXT,
    a.date_of_birth::DATE,
    nullif(btrim(coalesce(a.employment_status, '')), '')::TEXT,
    nullif(nullif(btrim(coalesce(sp.barangay, '')), ''), 'Unknown')::TEXT,
    sp.municipality::TEXT,
    sc.matched,
    (SELECT count(*)::INT FROM sk),
    sc.matched_skills,
    coalesce(
      (SELECT array_agg(sk.name ORDER BY sk.name) FROM sk WHERE NOT (sk.name = ANY (sc.matched_skills))),
      ARRAY[]::TEXT[]
    )
  FROM scored sc
  JOIN applicants.applicants a ON a.id = sc.aid
  JOIN applicants.sr_profiles sp ON sp.applicant_id = a.id AND sp.is_agusan
  WHERE (SELECT esmdd.skills_training_is_staff())
  ORDER BY
    sc.matched DESC,
    (sp.municipality_key = (SELECT vac.pkey FROM vac)) DESC,
    upper(a.surname),
    upper(a.first_name),
    a.id
  LIMIT least(greatest(coalesce(p_limit, 3), 1), 20);
$$;

REVOKE ALL ON FUNCTION esmdd.skills_demand_vacancy_matches(UUID, TEXT, INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION esmdd.skills_demand_vacancy_matches(UUID, TEXT, INT) TO authenticated;

COMMIT;
