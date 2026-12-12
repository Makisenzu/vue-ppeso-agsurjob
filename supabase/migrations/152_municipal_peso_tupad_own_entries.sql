-- ════════════════════════════════════════════════════════════════════════════
-- 152 · Municipal PESO's TUPAD covers only the jobseekers it entered
-- ════════════════════════════════════════════════════════════════════════════
-- 148 let a Municipal PESO work every TUPAD applicant from its town. A jobseeker belongs to whoever put them
-- in the registry (applicants.applicants.entered_by, 147), whatever programs they later apply to, so the
-- town now sees only the TUPAD applicants it entered itself ('municipal_peso'). Jobseekers Provincial PESO
-- entered, and those who signed up themselves, stay with Provincial PESO, even when they live in the town.
--
-- Access Matrix (municipal_peso; Provincial PESO / admin keep full access, DOLE keeps read):
--   Resource                          | municipal_peso
--   ----------------------------------|----------------------------------------------------------------
--   tupad_applicants (+ documents)    | full CRUD, jobseekers from its town that it entered
--   tupad (+ attachments)             | full CRUD on its town's batches, same jobseekers
--
-- A Municipal PESO that refers a jobseeker it did not enter to TUPAD now endorses them to Provincial PESO
-- (like GIP, SPES, ...) instead of adding them to its own TUPAD applicants.
--
-- The registry itself is unchanged: the town still reads and edits every jobseeker from its town (125).
-- Job fair attendees and hires are unchanged: they follow the town's own job fair (148).
--
-- Depends on 147, 148. Safe to re-run.

BEGIN;

-- ─── 1. Helper ──────────────────────────────────────────────────────────────

-- Is this registry jobseeker from the signed-in Municipal PESO's town, and entered by a Municipal PESO?
CREATE OR REPLACE FUNCTION applicants.applicant_entered_by_my_town(p_applicant_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM applicants.applicants a
    WHERE a.id = p_applicant_id
      AND a.entered_by = 'municipal_peso'
      AND applicants.in_my_municipality(a.address)
  );
$$;

REVOKE ALL ON FUNCTION applicants.applicant_entered_by_my_town(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION applicants.applicant_entered_by_my_town(UUID) TO authenticated;

-- Used by the tupad, tupad_attachments and tupad_applicant_documents policies (148)
CREATE OR REPLACE FUNCTION esmdd.tupad_applicant_in_my_town(p_tupad_applicant_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM esmdd.tupad_applicants ta
    WHERE ta.id = p_tupad_applicant_id
      AND applicants.applicant_entered_by_my_town(ta.applicant_id)
  );
$$;


-- ─── 2. Policy ──────────────────────────────────────────────────────────────

DROP POLICY IF EXISTS municipal_peso_all ON esmdd.tupad_applicants;
CREATE POLICY municipal_peso_all ON esmdd.tupad_applicants
FOR ALL TO authenticated
USING ((SELECT core.has_role('municipal_peso')) AND applicants.applicant_entered_by_my_town(applicant_id))
WITH CHECK ((SELECT core.has_role('municipal_peso')) AND applicants.applicant_entered_by_my_town(applicant_id));


-- ─── 3. TUPAD referrals of someone else's jobseeker go to Provincial PESO ───
-- Same as 148, but TUPAD is kept back only for jobseekers the town entered.

CREATE OR REPLACE FUNCTION esmdd.endorse_referred_programs()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_program TEXT;
BEGIN
  IF NOT core.has_role('municipal_peso') OR NEW.referred_programs IS NULL THEN
    RETURN NULL;
  END IF;

  FOR v_program IN
    SELECT DISTINCT btrim(p) FROM unnest(NEW.referred_programs) p
    WHERE nullif(btrim(p), '') IS NOT NULL
      AND (NEW.entered_by <> 'municipal_peso' OR upper(p) NOT LIKE '%TUPAD%')
      AND (TG_OP = 'INSERT' OR NOT (btrim(p) = ANY (coalesce(OLD.referred_programs, ARRAY[]::TEXT[]))))
  LOOP
    INSERT INTO esmdd.peso_endorsements (kind, program, applicant_id, municipality)
    SELECT 'applicant', left(v_program, 60), NEW.id, ''
    WHERE NOT EXISTS (
      SELECT 1 FROM esmdd.peso_endorsements x
      WHERE x.applicant_id = NEW.id AND x.status = 'pending' AND lower(x.program) = lower(left(v_program, 60))
    );
  END LOOP;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION esmdd.endorse_referred_programs() FROM PUBLIC, anon, authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';
