-- ════════════════════════════════════════════════════════════════════════════
-- 154 · Municipal PESO Vacancies → one vacancy: the town's jobseekers who fit it
-- ════════════════════════════════════════════════════════════════════════════
-- On a vacancy's page (153) a Municipal PESO sees which of its own jobseekers suit the vacancy: each one's
-- NSRP record against the vacancy's requirements, with the same advisory fit the employer sees on an
-- application (esmdd.job_vacancy_fit_for, 098 / 100 / 102): skills, education, course, experience,
-- eligibility, license, training and languages.
--
--   esmdd.municipal_vacancy_candidates(p_vacancy_id UUID, p_supply TEXT DEFAULT 'UNEMPLOYED', p_limit INT DEFAULT 200)
--
-- Who is scored: jobseekers of the signed-in Municipal PESO's town (applicants.in_my_municipality, the same
-- rule as its registry, 125); p_supply 'UNEMPLOYED' (default) or 'ALL' as on the Vacancies page. When the
-- vacancy lists required skills on the skill list, only jobseekers with at least one of them are scored, so a
-- large town stays fast; otherwise every jobseeker of the town is. Rows with no score (nothing comparable)
-- or a score of 0 are left out. Best fit first.
--
-- Returns names, contacts and the fit, for the town's own jobseekers only (the Municipal PESO already reads
-- them in its registry). Municipal PESO with a town on its account only; others get no rows.
-- Depends on 100, 125, 153. Safe to re-run.

BEGIN;

DROP FUNCTION IF EXISTS esmdd.municipal_vacancy_candidates(UUID, TEXT, INT);

CREATE FUNCTION esmdd.municipal_vacancy_candidates(
  p_vacancy_id UUID,
  p_supply TEXT DEFAULT 'UNEMPLOYED',
  p_limit INT DEFAULT 200
)
RETURNS TABLE (
  applicant_id UUID,
  full_name TEXT,
  sex TEXT,
  date_of_birth DATE,
  contact_number TEXT,
  barangay TEXT,
  employment_status TEXT,
  score INT,
  band TEXT,
  met_count INT,
  required_count INT,
  unknown_count INT,
  fit JSONB
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_req JSONB;
  v_skill_ids INT[];
BEGIN
  IF NOT core.has_role('municipal_peso') OR core.current_municipality() IS NULL THEN
    RETURN;
  END IF;

  v_req := esmdd.job_vacancy_fit_requirements(p_vacancy_id);
  IF v_req IS NULL THEN
    RETURN;
  END IF;

  SELECT array_agg(DISTINCT ks.skill_id) INTO v_skill_ids
  FROM esmdd.job_vacancy_skills ks
  WHERE ks.job_vacancy_id = p_vacancy_id AND ks.is_required AND ks.skill_id IS NOT NULL;

  RETURN QUERY
  WITH pool AS (
    SELECT a.id
    FROM applicants.applicants a
    WHERE applicants.in_my_municipality(a.address)
      AND (coalesce(p_supply, 'UNEMPLOYED') = 'ALL' OR lower(coalesce(a.employment_status, 'Unemployed')) LIKE '%unemployed%')
      AND (
        v_skill_ids IS NULL
        OR EXISTS (
          SELECT 1 FROM applicants.applicant_skill_index i
          WHERE i.applicant_id = a.id AND i.skill_id = ANY (v_skill_ids)
        )
      )
  ),
  scored AS (
    SELECT a.id, a.surname, a.first_name, a.middle_name, a.suffix, a.sex, a.date_of_birth, a.contact_numbers,
           a.address, a.employment_status,
           esmdd.job_vacancy_fit_for(v_req, a) AS f
    FROM pool p
    JOIN applicants.applicants a ON a.id = p.id
  )
  SELECT
    s.id,
    esmdd.skills_training_person_name(s.surname, s.first_name, s.middle_name, s.suffix)::TEXT,
    nullif(btrim(coalesce(s.sex, '')), '')::TEXT,
    s.date_of_birth::DATE,
    nullif(array_to_string(s.contact_numbers, ', '), '')::TEXT,
    nullif(btrim(coalesce(s.address ->> 'barangay', s.address ->> 'brgy', '')), '')::TEXT,
    nullif(btrim(coalesce(s.employment_status, '')), '')::TEXT,
    (s.f ->> 'score')::INT,
    (s.f ->> 'band')::TEXT,
    coalesce((s.f ->> 'met_count')::INT, 0),
    coalesce((s.f ->> 'required_count')::INT, 0),
    coalesce((s.f ->> 'unknown_count')::INT, 0),
    s.f
  FROM scored s
  WHERE (s.f ->> 'score')::INT > 0
  ORDER BY (s.f ->> 'score')::INT DESC, coalesce((s.f ->> 'met_count')::INT, 0) DESC, s.surname, s.first_name, s.id
  LIMIT greatest(coalesce(p_limit, 200), 1);
END;
$$;

REVOKE ALL ON FUNCTION esmdd.municipal_vacancy_candidates(UUID, TEXT, INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION esmdd.municipal_vacancy_candidates(UUID, TEXT, INT) TO authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';
