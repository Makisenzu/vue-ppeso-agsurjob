-- ============================================================================
-- 133: Salary Grade and step on job vacancies
-- ============================================================================
-- Government positions are posted by Salary Grade (SG 1–33) and step (1–8).
-- Both are optional: private employers leave them empty and keep typing the
-- salary. When a grade is picked, the form fills `salary` from the current
-- schedule (core.current_salary_grade_steps, migration 132), so `salary`
-- stays the text shown everywhere and these two columns only record the
-- grade the amount came from.
--
-- esmdd.add_job_fair_vacancy (migration 039) lists the job_vacancies columns
-- it copies, so it is recreated to carry the two new ones.
-- ============================================================================

BEGIN;

ALTER TABLE esmdd.job_vacancies
  ADD COLUMN IF NOT EXISTS salary_grade SMALLINT,
  ADD COLUMN IF NOT EXISTS salary_step SMALLINT;

ALTER TABLE esmdd.job_vacancies
  DROP CONSTRAINT IF EXISTS job_vacancies_salary_grade_range,
  DROP CONSTRAINT IF EXISTS job_vacancies_salary_step_range;

ALTER TABLE esmdd.job_vacancies
  ADD CONSTRAINT job_vacancies_salary_grade_range CHECK (salary_grade IS NULL OR salary_grade BETWEEN 1 AND 33),
  -- A step needs a grade; SG 33 only has steps 1–2
  ADD CONSTRAINT job_vacancies_salary_step_range CHECK (
    salary_step IS NULL
    OR (salary_grade IS NOT NULL AND salary_step BETWEEN 1 AND (CASE WHEN salary_grade = 33 THEN 2 ELSE 8 END))
  );

CREATE OR REPLACE FUNCTION esmdd.add_job_fair_vacancy(
  p_participant_id UUID,
  p_job_vacancy_id UUID DEFAULT NULL,
  p_job_vacancy JSONB DEFAULT NULL,
  p_vacancy_count INTEGER DEFAULT NULL,
  p_status esmdd.job_vacancy_status DEFAULT NULL
)
RETURNS esmdd.job_fair_vacancies
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_establishment_id UUID;
  v_job_vacancy_id UUID := p_job_vacancy_id;
  v_offer esmdd.job_fair_vacancies;
BEGIN
  IF (p_job_vacancy_id IS NULL) = (p_job_vacancy IS NULL) THEN
    RAISE EXCEPTION 'Pass either p_job_vacancy_id or p_job_vacancy, not both'
      USING ERRCODE = '22023';
  END IF;

  SELECT establishment_id INTO v_establishment_id
  FROM esmdd.job_fair_participants
  WHERE id = p_participant_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Job fair participant % does not exist', p_participant_id;
  END IF;

  IF v_job_vacancy_id IS NULL THEN
    INSERT INTO esmdd.job_vacancies (
      establishment_id, position_title, job_description, nature_of_work, vacancy_count, salary,
      salary_grade, salary_step,
      place_of_work, educational_level, course_shs_strand, eligibility, license, certification,
      work_experience_months, language_dialect_spoken, other_qualifications,
      accepts_pwd, pwd_disabilities, pwd_other_disability, accepts_returning_ofw,
      posting_date, valid_until, status
    )
    SELECT
      v_establishment_id, r.position_title, r.job_description, COALESCE(r.nature_of_work, 'Permanent'),
      COALESCE(r.vacancy_count, 1), r.salary,
      r.salary_grade, r.salary_step,
      r.place_of_work, r.educational_level, r.course_shs_strand, r.eligibility, r.license, r.certification,
      r.work_experience_months, r.language_dialect_spoken, r.other_qualifications,
      r.accepts_pwd, r.pwd_disabilities, r.pwd_other_disability, r.accepts_returning_ofw,
      COALESCE(r.posting_date, CURRENT_DATE), r.valid_until, COALESCE(r.status, 'open')
    FROM jsonb_populate_record(NULL::esmdd.job_vacancies, p_job_vacancy) r
    RETURNING id INTO v_job_vacancy_id;
  END IF;

  INSERT INTO esmdd.job_fair_vacancies (participant_id, job_fair_id, job_vacancy_id, vacancy_count, status)
  SELECT p_participant_id, p.job_fair_id, v_job_vacancy_id, p_vacancy_count, COALESCE(p_status, 'open')
  FROM esmdd.job_fair_participants p
  WHERE p.id = p_participant_id
  RETURNING * INTO v_offer;

  RETURN v_offer;
END;
$$;
REVOKE ALL ON FUNCTION esmdd.add_job_fair_vacancy(UUID, UUID, JSONB, INTEGER, esmdd.job_vacancy_status) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION esmdd.add_job_fair_vacancy(UUID, UUID, JSONB, INTEGER, esmdd.job_vacancy_status) TO authenticated;

COMMIT;
