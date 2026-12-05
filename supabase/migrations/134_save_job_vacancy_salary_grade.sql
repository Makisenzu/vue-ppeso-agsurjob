-- =============================================================================
-- Migration: 134_save_job_vacancy_salary_grade.sql
-- Purpose:   esmdd.save_job_vacancy (096, the employer posting page) saves the Salary Grade and step
--            added in 133: p_vacancy->>'salary_grade' / 'salary_step' (NULL when none). The
--            job_vacancies checks from 133 reject a bad grade / step combination.
--
-- Schema:    esmdd. Depends on 096, 133. Notified events: none. Personal data: none.
-- Safe to re-run.
-- =============================================================================

BEGIN;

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
      salary_step = v_salary_step
  WHERE id = v_id;

  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION esmdd.save_job_vacancy(UUID, UUID, JSONB, JSONB, JSONB, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION esmdd.save_job_vacancy(UUID, UUID, JSONB, JSONB, JSONB, JSONB) TO authenticated;

COMMIT;
