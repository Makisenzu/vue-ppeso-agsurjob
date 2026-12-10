-- ════════════════════════════════════════════════════════════════════════════
-- 148 · Municipal PESO runs its own Job Fairs and TUPAD batches, for its own town
-- ════════════════════════════════════════════════════════════════════════════
-- Same workflow as Provincial PESO, scoped to one town (125). A job fair or TUPAD batch now belongs to a town:
--
--   esmdd.job_fairs.municipality    TEXT  NULL = Provincial PESO's; a town name = that Municipal PESO's
--   esmdd.tupad_batch.municipality  TEXT  same
--
-- Set by the database: a Municipal PESO's new job fair / batch takes its account's town and can never be
-- moved to another. Provincial PESO's rows stay NULL (it may still tag a town by hand).
--
-- Access Matrix (municipal_peso; Provincial PESO / admin keep full access, DOLE keeps read):
--   Resource                         | municipal_peso
--   ---------------------------------|------------------------------------------------------------------
--   job_fairs                        | everyone reads (unchanged); insert / update / delete its town's
--   job_fair_attachments / vacancies | everyone reads (unchanged); write on its town's job fairs
--   job_fair_participants            | full CRUD on its town's job fairs
--   job_fair_applicants (attendees)  | full CRUD on its town's job fairs, jobseekers from its town only
--   hots (hires)                     | full CRUD on its town's job fairs, jobseekers from its town only
--   tupad_batch                      | full CRUD on its town's batches
--   tupad_applicants (+ documents)   | full CRUD, jobseekers from its town only
--   tupad (+ attachments)            | full CRUD on its town's batches, jobseekers from its town only
--   storage job-fair-attachments     | files of its town's job fairs (<job_fair_id>/...)
--
-- A walk-in the town refers to TUPAD now joins the town's own TUPAD applicants instead of being endorsed
-- to Provincial PESO (other programs are still endorsed).
--
-- Until now municipal_peso read all of these province-wide (034's oversight_select); it now reads only its
-- town's. Employers and vacancies new to the system follow 125: a Municipal PESO encodes only companies in
-- its town (an existing company from elsewhere can still join its job fair).
--
-- Depends on 034, 039, 125. Safe to re-run. Then run `npm run types:gen`.

BEGIN;

-- ─── 1. Town of a job fair / TUPAD batch ────────────────────────────────────
-- Added first: the helpers below read these columns, and SQL functions are checked when created.

ALTER TABLE esmdd.job_fairs ADD COLUMN IF NOT EXISTS municipality TEXT;
ALTER TABLE esmdd.tupad_batch ADD COLUMN IF NOT EXISTS municipality TEXT;

COMMENT ON COLUMN esmdd.job_fairs.municipality IS
  'Town whose Municipal PESO runs this job fair; NULL = Provincial PESO. Set from the account on insert.';
COMMENT ON COLUMN esmdd.tupad_batch.municipality IS
  'Town whose Municipal PESO runs this batch; NULL = Provincial PESO. Set from the account on insert.';

CREATE INDEX IF NOT EXISTS idx_job_fairs_municipality ON esmdd.job_fairs (core.normalize_place(municipality));
CREATE INDEX IF NOT EXISTS idx_tupad_batch_municipality ON esmdd.tupad_batch (core.normalize_place(municipality));


-- ─── 2. Town helpers ────────────────────────────────────────────────────────

-- Is this place the signed-in Municipal PESO's town? False for every other role and for NULL.
CREATE OR REPLACE FUNCTION core.is_my_town(p_place TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT COALESCE(core.normalize_place(p_place) = core.current_municipality(), false);
$$;

-- Is this registry jobseeker from the signed-in Municipal PESO's town?
CREATE OR REPLACE FUNCTION applicants.applicant_in_my_municipality(p_applicant_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM applicants.applicants a
    WHERE a.id = p_applicant_id
      AND applicants.in_my_municipality(a.address)
  );
$$;

CREATE OR REPLACE FUNCTION esmdd.job_fair_in_my_town(p_job_fair_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM esmdd.job_fairs f
    WHERE f.id = p_job_fair_id
      AND core.is_my_town(f.municipality)
  );
$$;

-- Storage keys are <job_fair_id>/<file>; anything else is not a town's file
CREATE OR REPLACE FUNCTION esmdd.job_fair_file_in_my_town(p_name TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_folder TEXT := split_part(p_name, '/', 1);
BEGIN
  IF v_folder !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RETURN false;
  END IF;
  RETURN esmdd.job_fair_in_my_town(v_folder::UUID);
END;
$$;

CREATE OR REPLACE FUNCTION esmdd.tupad_batch_in_my_town(p_batch_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM esmdd.tupad_batch b
    WHERE b.id = p_batch_id
      AND core.is_my_town(b.municipality)
  );
$$;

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
      AND applicants.applicant_in_my_municipality(ta.applicant_id)
  );
$$;

-- A beneficiary's engagement: its batch is the town's and the beneficiary is from the town
CREATE OR REPLACE FUNCTION esmdd.tupad_in_my_town(p_tupad_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM esmdd.tupad t
    WHERE t.id = p_tupad_id
      AND esmdd.tupad_batch_in_my_town(t.batch_id)
      AND esmdd.tupad_applicant_in_my_town(t.tupad_applicant_id)
  );
$$;

REVOKE ALL ON FUNCTION core.is_my_town(TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION applicants.applicant_in_my_municipality(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION esmdd.job_fair_in_my_town(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION esmdd.job_fair_file_in_my_town(TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION esmdd.tupad_batch_in_my_town(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION esmdd.tupad_applicant_in_my_town(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION esmdd.tupad_in_my_town(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.is_my_town(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION applicants.applicant_in_my_municipality(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION esmdd.job_fair_in_my_town(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION esmdd.job_fair_file_in_my_town(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION esmdd.tupad_batch_in_my_town(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION esmdd.tupad_applicant_in_my_town(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION esmdd.tupad_in_my_town(UUID) TO authenticated;


-- ─── 3. Stamp the town ──────────────────────────────────────────────────────

-- A Municipal PESO's row is always its own town's, and stays there
CREATE OR REPLACE FUNCTION esmdd.stamp_owner_town()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT core.has_role('municipal_peso') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    NEW.municipality := OLD.municipality;
    RETURN NEW;
  END IF;

  NEW.municipality := core.current_municipality_name();
  IF NEW.municipality IS NULL THEN
    RAISE EXCEPTION 'Your account has no municipality. Ask the admin to set your City / Municipality.'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION esmdd.stamp_owner_town() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_job_fairs_stamp_owner_town ON esmdd.job_fairs;
CREATE TRIGGER trg_job_fairs_stamp_owner_town
BEFORE INSERT OR UPDATE ON esmdd.job_fairs
FOR EACH ROW EXECUTE FUNCTION esmdd.stamp_owner_town();

DROP TRIGGER IF EXISTS trg_tupad_batch_stamp_owner_town ON esmdd.tupad_batch;
CREATE TRIGGER trg_tupad_batch_stamp_owner_town
BEFORE INSERT OR UPDATE ON esmdd.tupad_batch
FOR EACH ROW EXECUTE FUNCTION esmdd.stamp_owner_town();


-- ─── 4. Policies ────────────────────────────────────────────────────────────
-- 034's oversight_select (municipal_peso + dole, province-wide) becomes dole_select + the town's own rows.

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'esmdd.job_fairs', 'esmdd.job_fair_attachments', 'esmdd.job_fair_participants',
    'esmdd.job_fair_applicants', 'esmdd.hots', 'esmdd.job_fair_vacancies',
    'esmdd.tupad_applicants', 'esmdd.tupad_batch', 'esmdd.tupad', 'esmdd.tupad_attachments',
    'esmdd.tupad_applicant_documents'
  ] LOOP
    EXECUTE format('DROP POLICY IF EXISTS oversight_select ON %s', t);
    EXECUTE format('DROP POLICY IF EXISTS dole_select ON %s', t);
    EXECUTE format(
      'CREATE POLICY dole_select ON %s FOR SELECT TO authenticated USING ((SELECT core.has_role(''dole'')))', t);
    EXECUTE format('DROP POLICY IF EXISTS municipal_peso_all ON %s', t);
    EXECUTE format('DROP POLICY IF EXISTS municipal_peso_insert ON %s', t);
    EXECUTE format('DROP POLICY IF EXISTS municipal_peso_update ON %s', t);
    EXECUTE format('DROP POLICY IF EXISTS municipal_peso_delete ON %s', t);
  END LOOP;
END;
$$;

-- Job fairs: everyone already reads them (authenticated_select); the town writes its own
CREATE POLICY municipal_peso_insert ON esmdd.job_fairs
FOR INSERT TO authenticated
WITH CHECK ((SELECT core.has_role('municipal_peso')) AND core.is_my_town(municipality));

CREATE POLICY municipal_peso_update ON esmdd.job_fairs
FOR UPDATE TO authenticated
USING ((SELECT core.has_role('municipal_peso')) AND core.is_my_town(municipality))
WITH CHECK ((SELECT core.has_role('municipal_peso')) AND core.is_my_town(municipality));

CREATE POLICY municipal_peso_delete ON esmdd.job_fairs
FOR DELETE TO authenticated
USING ((SELECT core.has_role('municipal_peso')) AND core.is_my_town(municipality));

-- Files, employers and vacancies of the town's job fairs
CREATE POLICY municipal_peso_all ON esmdd.job_fair_attachments
FOR ALL TO authenticated
USING ((SELECT core.has_role('municipal_peso')) AND esmdd.job_fair_in_my_town(job_fair_id))
WITH CHECK ((SELECT core.has_role('municipal_peso')) AND esmdd.job_fair_in_my_town(job_fair_id));

CREATE POLICY municipal_peso_all ON esmdd.job_fair_participants
FOR ALL TO authenticated
USING ((SELECT core.has_role('municipal_peso')) AND esmdd.job_fair_in_my_town(job_fair_id))
WITH CHECK ((SELECT core.has_role('municipal_peso')) AND esmdd.job_fair_in_my_town(job_fair_id));

CREATE POLICY municipal_peso_all ON esmdd.job_fair_vacancies
FOR ALL TO authenticated
USING ((SELECT core.has_role('municipal_peso')) AND esmdd.job_fair_in_my_town(job_fair_id))
WITH CHECK ((SELECT core.has_role('municipal_peso')) AND esmdd.job_fair_in_my_town(job_fair_id));

-- Attendees and hires: the town's job fairs, the town's jobseekers
CREATE POLICY municipal_peso_all ON esmdd.job_fair_applicants
FOR ALL TO authenticated
USING (
  (SELECT core.has_role('municipal_peso'))
  AND esmdd.job_fair_in_my_town(job_fair_id)
  AND applicants.applicant_in_my_municipality(applicant_id)
)
WITH CHECK (
  (SELECT core.has_role('municipal_peso'))
  AND esmdd.job_fair_in_my_town(job_fair_id)
  AND applicants.applicant_in_my_municipality(applicant_id)
);

CREATE POLICY municipal_peso_all ON esmdd.hots
FOR ALL TO authenticated
USING (
  (SELECT core.has_role('municipal_peso'))
  AND esmdd.job_fair_in_my_town(job_fair_id)
  AND (applicant_id IS NULL OR applicants.applicant_in_my_municipality(applicant_id))
)
WITH CHECK (
  (SELECT core.has_role('municipal_peso'))
  AND esmdd.job_fair_in_my_town(job_fair_id)
  AND (applicant_id IS NULL OR applicants.applicant_in_my_municipality(applicant_id))
);

-- TUPAD
CREATE POLICY municipal_peso_all ON esmdd.tupad_batch
FOR ALL TO authenticated
USING ((SELECT core.has_role('municipal_peso')) AND core.is_my_town(municipality))
WITH CHECK ((SELECT core.has_role('municipal_peso')) AND core.is_my_town(municipality));

CREATE POLICY municipal_peso_all ON esmdd.tupad_applicants
FOR ALL TO authenticated
USING ((SELECT core.has_role('municipal_peso')) AND applicants.applicant_in_my_municipality(applicant_id))
WITH CHECK ((SELECT core.has_role('municipal_peso')) AND applicants.applicant_in_my_municipality(applicant_id));

CREATE POLICY municipal_peso_all ON esmdd.tupad_applicant_documents
FOR ALL TO authenticated
USING ((SELECT core.has_role('municipal_peso')) AND esmdd.tupad_applicant_in_my_town(tupad_applicant_id))
WITH CHECK ((SELECT core.has_role('municipal_peso')) AND esmdd.tupad_applicant_in_my_town(tupad_applicant_id));

CREATE POLICY municipal_peso_all ON esmdd.tupad
FOR ALL TO authenticated
USING (
  (SELECT core.has_role('municipal_peso'))
  AND esmdd.tupad_batch_in_my_town(batch_id)
  AND esmdd.tupad_applicant_in_my_town(tupad_applicant_id)
)
WITH CHECK (
  (SELECT core.has_role('municipal_peso'))
  AND esmdd.tupad_batch_in_my_town(batch_id)
  AND esmdd.tupad_applicant_in_my_town(tupad_applicant_id)
);

CREATE POLICY municipal_peso_all ON esmdd.tupad_attachments
FOR ALL TO authenticated
USING ((SELECT core.has_role('municipal_peso')) AND esmdd.tupad_in_my_town(tupad_id))
WITH CHECK ((SELECT core.has_role('municipal_peso')) AND esmdd.tupad_in_my_town(tupad_id));


-- ─── 5. TUPAD referrals stay with the town ──────────────────────────────────
-- 125 endorsed every program a Municipal PESO referred a walk-in to. The town now runs its own TUPAD, so its
-- TUPAD referrals go straight into esmdd.tupad_applicants (applicantEntryService.processReferrals) instead;
-- its other referrals (GIP, SPES, ...) are still endorsed to Provincial PESO.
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
      AND upper(p) NOT LIKE '%TUPAD%'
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


-- ─── 6. Storage: files of the town's job fairs ──────────────────────────────

DROP POLICY IF EXISTS job_fair_attachments_municipal_peso_all ON storage.objects;
CREATE POLICY job_fair_attachments_municipal_peso_all ON storage.objects
FOR ALL TO authenticated
USING (
  bucket_id = 'job-fair-attachments'
  AND (SELECT core.has_role('municipal_peso'))
  AND esmdd.job_fair_file_in_my_town(name)
)
WITH CHECK (
  bucket_id = 'job-fair-attachments'
  AND (SELECT core.has_role('municipal_peso'))
  AND esmdd.job_fair_file_in_my_town(name)
);

COMMIT;

NOTIFY pgrst, 'reload schema';
