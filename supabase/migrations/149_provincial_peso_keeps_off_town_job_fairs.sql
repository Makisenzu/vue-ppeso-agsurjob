-- ════════════════════════════════════════════════════════════════════════════
-- 149 · Provincial PESO only views a town's job fair
-- ════════════════════════════════════════════════════════════════════════════
-- A job fair a Municipal PESO created (esmdd.job_fairs.municipality set, 148) is that town's: only its
-- Municipal PESO (and admin) adds, edits or deletes anything in it. Provincial PESO still sees every job fair
-- and everything in it, and keeps full control of its own job fairs (municipality NULL). It can no longer tag
-- a town on its own job fairs, since that would hand the job fair to the town.
--
--   Resource                          | provincial_peso (was: full access, 034)
--   ----------------------------------|---------------------------------------------------------------
--   job_fairs                         | reads all; insert / update / delete its own (municipality NULL)
--   job_fair_participants (employers) | reads all; insert / update / delete on its own job fairs
--   job_fair_vacancies                | same
--   job_fair_applicants (attendees)   | same
--   hots (hires)                      | same
--   job_fair_attachments              | same
--   storage job-fair-attachments      | reads all; writes files outside the towns' job fair folders
--
-- Depends on 034, 148. Safe to re-run.

BEGIN;

-- True when the job fair is run by a town's Municipal PESO
CREATE OR REPLACE FUNCTION esmdd.job_fair_is_town_run(p_job_fair_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM esmdd.job_fairs f
    WHERE f.id = p_job_fair_id
      AND f.municipality IS NOT NULL
  );
$$;

-- Storage keys are <job_fair_id>/<file>: true when the folder is a town's job fair
CREATE OR REPLACE FUNCTION esmdd.job_fair_file_is_town_run(p_name TEXT)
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
  RETURN esmdd.job_fair_is_town_run(v_folder::UUID);
END;
$$;

REVOKE ALL ON FUNCTION esmdd.job_fair_is_town_run(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION esmdd.job_fair_file_is_town_run(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION esmdd.job_fair_is_town_run(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION esmdd.job_fair_file_is_town_run(TEXT) TO authenticated;


-- ─── job_fairs: its own only ────────────────────────────────────────────────
DROP POLICY IF EXISTS provincial_peso_all ON esmdd.job_fairs;
DROP POLICY IF EXISTS provincial_peso_insert ON esmdd.job_fairs;
DROP POLICY IF EXISTS provincial_peso_update ON esmdd.job_fairs;
DROP POLICY IF EXISTS provincial_peso_delete ON esmdd.job_fairs;

CREATE POLICY provincial_peso_insert ON esmdd.job_fairs
FOR INSERT TO authenticated
WITH CHECK ((SELECT core.has_role('provincial_peso')) AND municipality IS NULL);

CREATE POLICY provincial_peso_update ON esmdd.job_fairs
FOR UPDATE TO authenticated
USING ((SELECT core.has_role('provincial_peso')) AND municipality IS NULL)
WITH CHECK ((SELECT core.has_role('provincial_peso')) AND municipality IS NULL);

CREATE POLICY provincial_peso_delete ON esmdd.job_fairs
FOR DELETE TO authenticated
USING ((SELECT core.has_role('provincial_peso')) AND municipality IS NULL);


-- ─── What is inside a job fair: reads all, writes on its own job fairs ─────
DO $$
DECLARE
  t TEXT;
  v_own TEXT := '(SELECT core.has_role(''provincial_peso'')) AND NOT esmdd.job_fair_is_town_run(job_fair_id)';
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'esmdd.job_fair_participants', 'esmdd.job_fair_vacancies', 'esmdd.job_fair_applicants',
    'esmdd.hots', 'esmdd.job_fair_attachments'
  ] LOOP
    EXECUTE format('DROP POLICY IF EXISTS provincial_peso_all ON %s', t);
    EXECUTE format('DROP POLICY IF EXISTS provincial_peso_select ON %s', t);
    EXECUTE format('DROP POLICY IF EXISTS provincial_peso_insert ON %s', t);
    EXECUTE format('DROP POLICY IF EXISTS provincial_peso_update ON %s', t);
    EXECUTE format('DROP POLICY IF EXISTS provincial_peso_delete ON %s', t);

    EXECUTE format(
      'CREATE POLICY provincial_peso_select ON %s FOR SELECT TO authenticated USING ((SELECT core.has_role(''provincial_peso'')))',
      t
    );
    EXECUTE format('CREATE POLICY provincial_peso_insert ON %s FOR INSERT TO authenticated WITH CHECK (%s)', t, v_own);
    EXECUTE format('CREATE POLICY provincial_peso_update ON %s FOR UPDATE TO authenticated USING (%s) WITH CHECK (%s)', t, v_own, v_own);
    EXECUTE format('CREATE POLICY provincial_peso_delete ON %s FOR DELETE TO authenticated USING (%s)', t, v_own);
  END LOOP;
END;
$$;


-- ─── Storage: files of its own job fairs ────────────────────────────────────
-- Reading stays with job_fair_attachments_authenticated_select (034)
DROP POLICY IF EXISTS job_fair_attachments_provincial_peso_all ON storage.objects;
CREATE POLICY job_fair_attachments_provincial_peso_all ON storage.objects
FOR ALL TO authenticated
USING (
  bucket_id = 'job-fair-attachments'
  AND (SELECT core.has_role('provincial_peso'))
  AND NOT esmdd.job_fair_file_is_town_run(name)
)
WITH CHECK (
  bucket_id = 'job-fair-attachments'
  AND (SELECT core.has_role('provincial_peso'))
  AND NOT esmdd.job_fair_file_is_town_run(name)
);

COMMIT;
