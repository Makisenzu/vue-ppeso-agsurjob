-- =============================================================================
-- Migration: 135_job_vacancy_salary_rate.sql
-- Purpose:   Some jobs pay a daily or hourly rate. A vacancy's pay is now kept as data:
--
--            1. esmdd.job_vacancies.salary_amount NUMERIC(12,2) and salary_rate
--               ('monthly' | 'daily' | 'hourly'); both set or both NULL. `salary` stays the
--               display text the forms write ("₱570 / day"), so screens that show it are unchanged.
--               A Salary Grade (133) is always monthly.
--            2. Rows whose `salary` is already in that form ("₱15,000 / month") are carried over;
--               older free text is left as text only.
--            3. esmdd.add_job_fair_vacancy (133) copies the two columns; esmdd.save_job_vacancy
--               (134, the employer posting page) saves p_vacancy->>'salary_amount' / 'salary_rate'.
--
-- Schema:    esmdd. Depends on 133, 134. Notified events: none. Personal data: none.
-- After applying, re-run `npm run types:gen`. Safe to re-run.
-- =============================================================================

BEGIN;

-- ─── 1. Columns ─────────────────────────────────────────────────────────────

ALTER TABLE esmdd.job_vacancies
  ADD COLUMN IF NOT EXISTS salary_amount NUMERIC(12, 2),
  ADD COLUMN IF NOT EXISTS salary_rate TEXT;

ALTER TABLE esmdd.job_vacancies
  DROP CONSTRAINT IF EXISTS job_vacancies_salary_amount_positive,
  DROP CONSTRAINT IF EXISTS job_vacancies_salary_rate_valid,
  DROP CONSTRAINT IF EXISTS job_vacancies_salary_amount_rate_pair,
  DROP CONSTRAINT IF EXISTS job_vacancies_salary_grade_monthly;

-- ─── 2. Carry over salaries already written as "₱<amount> / <month|day|hour>" ─

UPDATE esmdd.job_vacancies
SET salary_amount = replace(substring(salary FROM '^₱([0-9,]+) / '), ',', '')::NUMERIC,
    salary_rate = CASE substring(salary FROM ' / (month|day|hour)$')
                    WHEN 'month' THEN 'monthly'
                    WHEN 'day' THEN 'daily'
                    WHEN 'hour' THEN 'hourly'
                  END
WHERE salary_amount IS NULL
  AND salary ~ '^₱[0-9,]+ / (month|day|hour)$'
  AND replace(substring(salary FROM '^₱([0-9,]+) / '), ',', '')::NUMERIC > 0;

ALTER TABLE esmdd.job_vacancies
  ADD CONSTRAINT job_vacancies_salary_amount_positive CHECK (salary_amount IS NULL OR salary_amount > 0),
  ADD CONSTRAINT job_vacancies_salary_rate_valid CHECK (salary_rate IS NULL OR salary_rate IN ('monthly', 'daily', 'hourly')),
  ADD CONSTRAINT job_vacancies_salary_amount_rate_pair CHECK ((salary_amount IS NULL) = (salary_rate IS NULL)),
  -- The DBM salary schedule is monthly
  ADD CONSTRAINT job_vacancies_salary_grade_monthly CHECK (salary_grade IS NULL OR salary_rate IS NULL OR salary_rate = 'monthly');

-- ─── 3. esmdd.add_job_fair_vacancy (from 133) ───────────────────────────────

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
      salary_amount, salary_rate, salary_grade, salary_step,
      place_of_work, educational_level, course_shs_strand, eligibility, license, certification,
      work_experience_months, language_dialect_spoken, other_qualifications,
      accepts_pwd, pwd_disabilities, pwd_other_disability, accepts_returning_ofw,
      posting_date, valid_until, status
    )
    SELECT
      v_establishment_id, r.position_title, r.job_description, COALESCE(r.nature_of_work, 'Permanent'),
      COALESCE(r.vacancy_count, 1), r.salary,
      r.salary_amount, r.salary_rate, r.salary_grade, r.salary_step,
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

-- ─── 4. esmdd.save_job_vacancy (from 134) ───────────────────────────────────

CREATE OR REPLACE FUNCTION esmdd.save_job_vacancy(
  p_job_vacancy_id UUID,
  p_establishment_id UUID,
  p_vacancy JSONB,
  p_skills JSONB,
  p_requirements JSONB,
  p_stages JSONB
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_id UUID;
  v_hours INT := nullif(p_vacancy ->> 'training_hours', '')::INT;
  v_salary_grade SMALLINT := nullif(p_vacancy ->> 'salary_grade', '')::SMALLINT;
  v_salary_step SMALLINT := nullif(p_vacancy ->> 'salary_step', '')::SMALLINT;
  v_salary_amount NUMERIC := nullif(p_vacancy ->> 'salary_amount', '')::NUMERIC;
  v_salary_rate TEXT := nullif(p_vacancy ->> 'salary_rate', '');
BEGIN
  IF v_hours IS NOT NULL AND (v_hours < 1 OR v_hours > 1000) THEN
    RAISE EXCEPTION 'Training hours must be between 1 and 1000' USING ERRCODE = '22023';
  END IF;
  PERFORM esmdd.assert_job_vacancy_stages(p_stages);

  v_id := esmdd.save_job_vacancy(p_job_vacancy_id, p_establishment_id, p_vacancy, p_skills, p_requirements);
  PERFORM esmdd.set_job_vacancy_stages(v_id, p_stages);

  UPDATE esmdd.job_vacancies
  SET training_hours = v_hours,
      salary_grade = v_salary_grade,
      salary_step = v_salary_step,
      salary_amount = v_salary_amount,
      salary_rate = v_salary_rate
  WHERE id = v_id;

  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION esmdd.save_job_vacancy(UUID, UUID, JSONB, JSONB, JSONB, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION esmdd.save_job_vacancy(UUID, UUID, JSONB, JSONB, JSONB, JSONB) TO authenticated;

COMMIT;
