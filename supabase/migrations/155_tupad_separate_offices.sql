-- ════════════════════════════════════════════════════════════════════════════
-- 155 · TUPAD: Provincial PESO and each Municipal PESO keep separate records
-- ════════════════════════════════════════════════════════════════════════════
-- Until now Provincial PESO saw and changed every TUPAD row, the towns' included (034). From here on the two
-- offices never see each other's TUPAD work:
--
--   A batch belongs to the office that made it   tupad_batch.municipality: NULL = Provincial PESO (148)
--   An applicant belongs to whoever entered them  applicants.entered_by = 'municipal_peso' → that town (152);
--                                                 'provincial_peso' / 'applicant' (self sign-up) → Provincial PESO
--
-- Access Matrix (admin keeps everything, DOLE keeps read):
--   Resource                         | provincial_peso (was: full access)  | municipal_peso (unchanged, 148/152)
--   ---------------------------------|-------------------------------------|----------------------------------
--   tupad_batch                      | its own batches (municipality NULL) | its town's batches
--   tupad_applicants (+ documents)   | applicants not entered by a town    | applicants its town entered
--   tupad (+ attachments)            | its own batches and applicants      | its town's batches and applicants
--
-- The applicant registry itself stays shared: Provincial PESO still reads every jobseeker (125).
-- A jobseeker a town entered who applies online is now announced to that town's Municipal PESO, not to
-- Provincial PESO (esmdd.apply_to_tupad); esmdd.program_staff_for_applicant picks the office for GIP / SPES too.
--
-- Depends on 070, 147, 148, 152. Safe to re-run.

BEGIN;

-- ─── 1. Helpers: which office owns an applicant / a TUPAD row ───────────────

-- Did a Municipal PESO enter this jobseeker? Then their program applications are that town's.
CREATE OR REPLACE FUNCTION applicants.applicant_is_town_entered(p_applicant_id UUID)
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
  );
$$;

-- The staff accounts that handle this jobseeker's program applications: the town's Municipal PESO accounts
-- when a town entered them, otherwise every Provincial PESO account
CREATE OR REPLACE FUNCTION esmdd.program_staff_for_applicant(p_applicant_id UUID)
RETURNS SETOF UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p.id
  FROM applicants.applicants a
  JOIN core.profiles p
    ON (
      a.entered_by = 'municipal_peso'
      AND p.role::TEXT = 'municipal_peso'
      AND core.normalize_place(p.geographic) = core.normalize_place(applicants.applicant_municipality(a.address))
    ) OR (
      a.entered_by <> 'municipal_peso'
      AND p.role::TEXT = 'provincial_peso'
    )
  WHERE a.id = p_applicant_id;
$$;

CREATE OR REPLACE FUNCTION esmdd.tupad_batch_is_town_run(p_batch_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM esmdd.tupad_batch b
    WHERE b.id = p_batch_id
      AND b.municipality IS NOT NULL
  );
$$;

CREATE OR REPLACE FUNCTION esmdd.tupad_applicant_is_town_owned(p_tupad_applicant_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM esmdd.tupad_applicants ta
    WHERE ta.id = p_tupad_applicant_id
      AND applicants.applicant_is_town_entered(ta.applicant_id)
  );
$$;

-- A beneficiary's engagement is Provincial PESO's when both its batch and its applicant are
CREATE OR REPLACE FUNCTION esmdd.tupad_is_provincial(p_tupad_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM esmdd.tupad t
    WHERE t.id = p_tupad_id
      AND NOT esmdd.tupad_batch_is_town_run(t.batch_id)
      AND NOT esmdd.tupad_applicant_is_town_owned(t.tupad_applicant_id)
  );
$$;

REVOKE ALL ON FUNCTION applicants.applicant_is_town_entered(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION esmdd.program_staff_for_applicant(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION esmdd.tupad_batch_is_town_run(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION esmdd.tupad_applicant_is_town_owned(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION esmdd.tupad_is_provincial(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION applicants.applicant_is_town_entered(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION esmdd.tupad_batch_is_town_run(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION esmdd.tupad_applicant_is_town_owned(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION esmdd.tupad_is_provincial(UUID) TO authenticated;


-- ─── 2. Provincial PESO policies: its own TUPAD only ────────────────────────

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'esmdd.tupad_batch', 'esmdd.tupad_applicants', 'esmdd.tupad_applicant_documents',
    'esmdd.tupad', 'esmdd.tupad_attachments'
  ] LOOP
    EXECUTE format('DROP POLICY IF EXISTS provincial_peso_all ON %s', t);
  END LOOP;
END;
$$;

CREATE POLICY provincial_peso_all ON esmdd.tupad_batch
FOR ALL TO authenticated
USING ((SELECT core.has_role('provincial_peso')) AND municipality IS NULL)
WITH CHECK ((SELECT core.has_role('provincial_peso')) AND municipality IS NULL);

CREATE POLICY provincial_peso_all ON esmdd.tupad_applicants
FOR ALL TO authenticated
USING ((SELECT core.has_role('provincial_peso')) AND NOT applicants.applicant_is_town_entered(applicant_id))
WITH CHECK ((SELECT core.has_role('provincial_peso')) AND NOT applicants.applicant_is_town_entered(applicant_id));

CREATE POLICY provincial_peso_all ON esmdd.tupad_applicant_documents
FOR ALL TO authenticated
USING ((SELECT core.has_role('provincial_peso')) AND NOT esmdd.tupad_applicant_is_town_owned(tupad_applicant_id))
WITH CHECK ((SELECT core.has_role('provincial_peso')) AND NOT esmdd.tupad_applicant_is_town_owned(tupad_applicant_id));

CREATE POLICY provincial_peso_all ON esmdd.tupad
FOR ALL TO authenticated
USING (
  (SELECT core.has_role('provincial_peso'))
  AND NOT esmdd.tupad_batch_is_town_run(batch_id)
  AND NOT esmdd.tupad_applicant_is_town_owned(tupad_applicant_id)
)
WITH CHECK (
  (SELECT core.has_role('provincial_peso'))
  AND NOT esmdd.tupad_batch_is_town_run(batch_id)
  AND NOT esmdd.tupad_applicant_is_town_owned(tupad_applicant_id)
);

CREATE POLICY provincial_peso_all ON esmdd.tupad_attachments
FOR ALL TO authenticated
USING ((SELECT core.has_role('provincial_peso')) AND esmdd.tupad_is_provincial(tupad_id))
WITH CHECK ((SELECT core.has_role('provincial_peso')) AND esmdd.tupad_is_provincial(tupad_id));


-- ─── 3. Online applications go to the office that owns the jobseeker ───────
-- Same as 070, except who is told about it.

CREATE OR REPLACE FUNCTION esmdd.apply_to_tupad()
RETURNS esmdd.tupad_applicants
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_applicant applicants.applicants%ROWTYPE;
  v_row esmdd.tupad_applicants%ROWTYPE;
  v_name TEXT;
  v_staff UUID;
BEGIN
  IF NOT core.has_role('applicant') THEN
    RAISE EXCEPTION 'Only applicants can apply to TUPAD' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_applicant FROM applicants.applicants WHERE profile_id = auth.uid() LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Complete your NSRP profile before applying to TUPAD' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_row FROM esmdd.tupad_applicants WHERE applicant_id = v_applicant.id;
  IF FOUND THEN
    RETURN v_row;
  END IF;

  UPDATE applicants.applicants
  SET referred_programs = array_append(coalesce(referred_programs, '{}'), 'TUPAD')
  WHERE id = v_applicant.id
    AND NOT EXISTS (SELECT 1 FROM unnest(coalesce(referred_programs, '{}')) p WHERE upper(btrim(p)) LIKE '%TUPAD%');

  -- NSRP Form is always on the checklist (tupad_applicants_nsrp_form_check, 023)
  INSERT INTO esmdd.tupad_applicants (applicant_id, status, doc_submitted, applied_online)
  VALUES (v_applicant.id, 'Pending', ARRAY['NSRP Form'], true)
  RETURNING * INTO v_row;

  v_name := coalesce(nullif(btrim(concat_ws(' ', v_applicant.first_name, v_applicant.surname)), ''), 'An applicant');
  FOR v_staff IN SELECT esmdd.program_staff_for_applicant(v_applicant.id) LOOP
    PERFORM system.notify(
      v_staff,
      'application_status',
      'New TUPAD Application',
      v_name || ' applied to TUPAD. Review their documents in TUPAD Applicants.'
    );
  END LOOP;

  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION esmdd.apply_to_tupad() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION esmdd.apply_to_tupad() TO authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';
