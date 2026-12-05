-- ============================================================================
-- 132: Reference list — government Salary Grade schedule
-- ============================================================================
-- The monthly salary for each Salary Grade (SG 1–33) and step (1–8) from the
-- DBM salary schedule for civilian government personnel. There is no public
-- API for this, so the schedule is kept here and refreshed once per tranche.
-- Rows are filled by supabase/seeds/005_core_salary_grades.sql (re-runnable).
--
--   core.salary_schedules    one row per issued schedule (tranche), e.g.
--                            NBC 601 third tranche, effective 2026-01-01.
--   core.salary_grade_steps  SG x step -> monthly salary for one schedule.
--                            SG 33 has only steps 1–2.
--   core.current_salary_grade_steps
--                            view: the latest active schedule already in
--                            effect today (lookups should read this).
--
-- Adding the next tranche: insert a new salary_schedules row with its
-- effective_date and its 258 steps; the view switches over on that date.
--
-- RLS: everyone reads active schedules (salary grades are public
--      information); admin manages them.
-- ============================================================================

-- ─── 1. core.salary_schedules ───────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS core.salary_schedules (
  id SMALLINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  -- e.g. "Third Tranche (EO 64, s. 2024)"
  name TEXT NOT NULL,
  -- Issuance that published the table, e.g. "DBM NBC No. 601, Annex A"
  issuance TEXT,
  effective_date DATE NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT salary_schedules_name_not_blank CHECK (btrim(name) <> ''),
  CONSTRAINT salary_schedules_effective_date_key UNIQUE (effective_date)
);

DROP TRIGGER IF EXISTS trg_salary_schedules_updated_at ON core.salary_schedules;
CREATE TRIGGER trg_salary_schedules_updated_at
BEFORE UPDATE ON core.salary_schedules
FOR EACH ROW EXECUTE FUNCTION core.reference_list_touch_updated_at();

-- ─── 2. core.salary_grade_steps ─────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS core.salary_grade_steps (
  schedule_id SMALLINT NOT NULL REFERENCES core.salary_schedules (id) ON DELETE CASCADE,
  salary_grade SMALLINT NOT NULL CHECK (salary_grade BETWEEN 1 AND 33),
  step SMALLINT NOT NULL CHECK (step BETWEEN 1 AND 8),
  monthly_salary NUMERIC(12, 2) NOT NULL CHECK (monthly_salary > 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (schedule_id, salary_grade, step),
  -- SG 33 only has two steps
  CONSTRAINT salary_grade_steps_sg33_steps CHECK (salary_grade < 33 OR step <= 2)
);

DROP TRIGGER IF EXISTS trg_salary_grade_steps_updated_at ON core.salary_grade_steps;
CREATE TRIGGER trg_salary_grade_steps_updated_at
BEFORE UPDATE ON core.salary_grade_steps
FOR EACH ROW EXECUTE FUNCTION core.reference_list_touch_updated_at();

-- ─── 3. Current schedule view ───────────────────────────────────────────────

CREATE OR REPLACE VIEW core.current_salary_grade_steps
WITH (security_invoker = true) AS
SELECT
  s.id AS schedule_id,
  s.name AS schedule_name,
  s.issuance,
  s.effective_date,
  g.salary_grade,
  g.step,
  g.monthly_salary
FROM core.salary_grade_steps g
JOIN core.salary_schedules s ON s.id = g.schedule_id
WHERE s.id = (
  SELECT id
  FROM core.salary_schedules
  WHERE is_active AND effective_date <= current_date
  ORDER BY effective_date DESC
  LIMIT 1
);

-- ─── 4. Row Level Security ──────────────────────────────────────────────────

ALTER TABLE core.salary_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.salary_grade_steps ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS public_select_active ON core.salary_schedules;
CREATE POLICY public_select_active ON core.salary_schedules
  FOR SELECT TO anon, authenticated
  USING (is_active);

DROP POLICY IF EXISTS admin_all ON core.salary_schedules;
CREATE POLICY admin_all ON core.salary_schedules
  FOR ALL TO authenticated
  USING ((SELECT core.has_role('admin')))
  WITH CHECK ((SELECT core.has_role('admin')));

DROP POLICY IF EXISTS public_select_active ON core.salary_grade_steps;
CREATE POLICY public_select_active ON core.salary_grade_steps
  FOR SELECT TO anon, authenticated
  USING (EXISTS (
    SELECT 1 FROM core.salary_schedules s
    WHERE s.id = schedule_id AND s.is_active
  ));

DROP POLICY IF EXISTS admin_all ON core.salary_grade_steps;
CREATE POLICY admin_all ON core.salary_grade_steps
  FOR ALL TO authenticated
  USING ((SELECT core.has_role('admin')))
  WITH CHECK ((SELECT core.has_role('admin')));

GRANT USAGE ON SCHEMA core TO anon, authenticated;
GRANT SELECT ON core.salary_schedules, core.salary_grade_steps, core.current_salary_grade_steps TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON core.salary_schedules, core.salary_grade_steps TO authenticated;
GRANT SELECT ON core.current_salary_grade_steps TO authenticated;
GRANT ALL ON core.salary_schedules, core.salary_grade_steps, core.current_salary_grade_steps TO service_role;
