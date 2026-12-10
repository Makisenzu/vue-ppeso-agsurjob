-- ════════════════════════════════════════════════════════════════════════════
-- 147 · Applicant Registry: who entered each jobseeker
-- ════════════════════════════════════════════════════════════════════════════
-- applicants.applicants is one registry for the whole province. Three kinds of account add to it:
-- Provincial PESO, Municipal PESO (own town only, 125) and the jobseeker signing up. This records which.
--
--   applicants.applicants.entered_by  TEXT  'provincial_peso' | 'municipal_peso' | 'applicant'
--
-- Set by the database on insert from the signed-in account's role, so no screen can claim another source:
--   provincial_peso, admin  → 'provincial_peso'
--   municipal_peso          → 'municipal_peso'
--   the jobseeker's own row → 'applicant'
-- It never changes afterwards (an update cannot rewrite it). Scripts run without a signed-in user
-- (service role, SQL editor) keep the value they give, or 'provincial_peso'.
--
-- Every row already in the registry is marked 'provincial_peso': the province encoded the existing data.
--
-- search_applicant_registry gains p_entered_by (filter), and applicant_registry_stats returns the count per
-- source, so the Applicant Registry can show "entered by you / by the province / self-registered".
-- Both stay SECURITY INVOKER: a Municipal PESO still sees its own town only (125).
--
-- Depends on 035 (registry RPCs), 125 (municipal scope). Safe to re-run. Then run `npm run types:gen`.

BEGIN;

-- ─── 1. Column (existing rows → provincial_peso) ────────────────────────────

ALTER TABLE applicants.applicants
  ADD COLUMN IF NOT EXISTS entered_by TEXT NOT NULL DEFAULT 'provincial_peso';

ALTER TABLE applicants.applicants DROP CONSTRAINT IF EXISTS applicants_entered_by_check;
ALTER TABLE applicants.applicants ADD CONSTRAINT applicants_entered_by_check
  CHECK (entered_by IN ('provincial_peso', 'municipal_peso', 'applicant'));

COMMENT ON COLUMN applicants.applicants.entered_by IS
  'Who put this jobseeker in the registry: provincial_peso, municipal_peso or applicant (self sign-up). Set on insert, never changed.';

CREATE INDEX IF NOT EXISTS idx_applicants_entered_by ON applicants.applicants (entered_by);


-- ─── 2. Stamp it from the signed-in account ─────────────────────────────────

CREATE OR REPLACE FUNCTION applicants.stamp_entered_by()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid  UUID := auth.uid();
  v_role TEXT;
BEGIN
  -- Scripts and the service role (no signed-in user) may set or correct it
  IF v_uid IS NULL THEN
    IF TG_OP = 'INSERT' THEN
      NEW.entered_by := COALESCE(NEW.entered_by, 'provincial_peso');
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    NEW.entered_by := OLD.entered_by;
    RETURN NEW;
  END IF;

  SELECT p.role::TEXT INTO v_role FROM core.profiles p WHERE p.id = v_uid;

  NEW.entered_by := CASE
    WHEN v_role = 'municipal_peso' THEN 'municipal_peso'
    WHEN v_role IN ('provincial_peso', 'admin') THEN 'provincial_peso'
    WHEN v_role = 'applicant' OR NEW.profile_id = v_uid THEN 'applicant'
    ELSE 'provincial_peso'
  END;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION applicants.stamp_entered_by() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_applicants_stamp_entered_by ON applicants.applicants;
CREATE TRIGGER trg_applicants_stamp_entered_by
BEFORE INSERT OR UPDATE ON applicants.applicants
FOR EACH ROW EXECUTE FUNCTION applicants.stamp_entered_by();


-- ─── 3. Registry search: filter by source ───────────────────────────────────
-- Same body as 035, plus p_entered_by. The old 5-argument version is dropped so calls are not ambiguous.

DROP FUNCTION IF EXISTS applicants.search_applicant_registry(TEXT, TEXT, TEXT, TEXT, TEXT);

CREATE OR REPLACE FUNCTION applicants.search_applicant_registry(
  p_search TEXT DEFAULT NULL,
  p_gender TEXT DEFAULT 'ALL',
  p_employment_status TEXT DEFAULT 'ALL',
  p_program TEXT DEFAULT 'ALL',
  p_municipality TEXT DEFAULT 'ALL',
  p_entered_by TEXT DEFAULT 'ALL'
)
RETURNS SETOF applicants.applicants
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT a.*
  FROM applicants.applicants a
  CROSS JOIN LATERAL (
    SELECT
      lower(COALESCE(a.employment_status, 'Unemployed')) AS emp,
      lower(COALESCE(a.employment_type, '')) AS emp_type,
      upper(COALESCE(array_to_string(a.referred_programs, ' '), '')) AS programs,
      NULLIF(btrim(COALESCE(p_search, '')), '') AS q
  ) f
  WHERE
    (
      f.q IS NULL
      OR concat_ws(' ',
           a.first_name,
           CASE WHEN COALESCE(a.middle_name, '') <> '' THEN left(a.middle_name, 1) || '.' END,
           a.surname,
           a.suffix,
           a.email,
           array_to_string(a.contact_numbers, ' '),
           applicants.applicant_municipality(a.address),
           COALESCE(a.address ->> 'barangay', a.address ->> 'brgy'),
           (a.educational_background -> -1) ->> 'course',
           (a.educational_background -> -1) ->> 'level',
           array_to_string(a.preferred_occupations, ' '),
           array_to_string(a.other_skills, ' '),
           array_to_string(a.referred_programs, ' ')
         ) ILIKE '%' || f.q || '%'
    )
    AND (
      COALESCE(p_gender, 'ALL') = 'ALL'
      OR (p_gender = 'Male' AND lower(COALESCE(a.sex, '')) LIKE 'm%')
      OR (p_gender = 'Female' AND (lower(COALESCE(a.sex, '')) LIKE 'f%' OR lower(COALESCE(a.sex, '')) = 'woman'))
    )
    AND (
      COALESCE(p_employment_status, 'ALL') = 'ALL'
      OR (p_employment_status = 'Employed'
          AND f.emp LIKE '%employed%' AND f.emp NOT LIKE '%unemployed%'
          AND f.emp NOT LIKE '%self%' AND f.emp_type NOT LIKE '%self%')
      OR (p_employment_status = 'Unemployed' AND f.emp LIKE '%unemployed%')
      OR (p_employment_status = 'Self-Employed' AND (f.emp LIKE '%self%' OR f.emp_type LIKE '%self%'))
    )
    AND (
      COALESCE(p_program, 'ALL') = 'ALL'
      OR (p_program = 'NONE' AND COALESCE(cardinality(a.referred_programs), 0) = 0)
      OR (p_program <> 'NONE' AND f.programs LIKE '%' || upper(p_program) || '%')
    )
    AND (
      COALESCE(p_municipality, 'ALL') = 'ALL'
      OR lower(applicants.applicant_municipality(a.address)) = lower(p_municipality)
    )
    AND (
      COALESCE(p_entered_by, 'ALL') = 'ALL'
      OR a.entered_by = p_entered_by
    )
$$;


-- ─── 4. Stat cards: count per source ────────────────────────────────────────
-- The return type changes, so the function is dropped first.

DROP FUNCTION IF EXISTS applicants.applicant_registry_stats();

CREATE OR REPLACE FUNCTION applicants.applicant_registry_stats()
RETURNS TABLE (
  total BIGINT,
  gip BIGINT,
  tupad BIGINT,
  spes BIGINT,
  by_provincial_peso BIGINT,
  by_municipal_peso BIGINT,
  by_applicant BIGINT
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT
    count(*),
    count(*) FILTER (WHERE p.programs LIKE '%GIP%'),
    count(*) FILTER (WHERE p.programs LIKE '%TUPAD%'),
    count(*) FILTER (WHERE p.programs LIKE '%SPES%'),
    count(*) FILTER (WHERE a.entered_by = 'provincial_peso'),
    count(*) FILTER (WHERE a.entered_by = 'municipal_peso'),
    count(*) FILTER (WHERE a.entered_by = 'applicant')
  FROM applicants.applicants a
  CROSS JOIN LATERAL (
    SELECT upper(COALESCE(array_to_string(a.referred_programs, ' '), '')) AS programs
  ) p
$$;


-- ─── 5. Privileges ──────────────────────────────────────────────────────────

REVOKE ALL ON FUNCTION applicants.search_applicant_registry(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION applicants.applicant_registry_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION applicants.search_applicant_registry(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION applicants.applicant_registry_stats() TO authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';
