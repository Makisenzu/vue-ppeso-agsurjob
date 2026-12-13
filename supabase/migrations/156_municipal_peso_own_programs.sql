-- ════════════════════════════════════════════════════════════════════════════
-- 156 · Municipal PESO runs its own GIP, SPES, Recruitment Activity, Skills Training and Wellness Services
-- ════════════════════════════════════════════════════════════════════════════
-- Same pages as Provincial PESO, for one town, and the two offices never see each other's records in these
-- programs (Provincial PESO used to see and change everything, 034). Who owns a record:
--
--   Program applications (GIP, SPES)   whoever entered the jobseeker (applicants.entered_by, 147):
--                                      'municipal_peso' → that town; 'provincial_peso' / 'applicant' → Provincial
--                                      PESO. SPES forms carry it in spes_form.office_municipality, because a
--                                      walk-in SPES form need not be in the registry.
--   Events and rosters                 office_municipality: NULL = Provincial PESO, a town = that Municipal PESO.
--                                      Set by the database from the account; never changes afterwards.
--
--   Table                                    | owner column / followed through
--   -----------------------------------------|------------------------------------------------------------
--   gip_applicants                           | applicant_id (applicant id, or profile id on old rows)
--   gip_applicant_documents, gips            | gip_applicant_id / application_id
--   gip_appointments, gip_accomplishments    | gip_id / appointment_id
--   gip_appointment_records                  | office_municipality (new)
--   applicants.spes_form                     | office_municipality (new)
--   spes, spes_appointments, completion rpts | application_id / spes_id / appointment_id
--   esmdd.spes_town_slots                    | municipality (new table, below)
--   recruitment_activities (+ requirements,  | office_municipality (new) / activity_id
--     attachments, vacancies)                |
--   skills_trainings (+ skills, participants,| office_municipality (new) / training_id
--     attachments)                           |
--   wellness_services (+ beneficiaries,      | office_municipality (new) / service_id
--     service_demonstrators)                 |
--   wellness_demonstrators                   | office_municipality (new): each office keeps its own roster
--
-- Access Matrix (each office: full CRUD on what it owns, nothing else; admin keeps admin_all where it had it;
-- DOLE and admin read everything; applicants' and companies' own-row policies are unchanged):
--
-- GIP: every Municipal PESO intern is funded by DOLE. The database sets gip_appointments.program (and a town's
-- saved Appointment Records) to 'DOLE' for a Municipal PESO; only Provincial PESO has two funds (DOLE, PGAS).
--
-- SPES slots (esmdd.spes_town_slots): each town has a yearly number of slots of its own (set by the town) plus
-- slots Provincial PESO grants it (set by Provincial PESO, as its department head decides). A town cannot appoint
-- more SPES beneficiaries in a year than own + granted slots: Active and Completed appointments count.
-- esmdd.spes_town_slot_usage(year) gives each town's own / granted / used counts (Provincial PESO: every town, so
-- it can decide on grants without reading a town's beneficiaries; a Municipal PESO: its own town).
--
-- Skills Training RPCs (118) now return the caller's own trainings: a Municipal PESO gets its town's, Provincial
-- PESO its own. Skills Demand stays Provincial PESO's province-wide view (unchanged).
--
-- Municipal Vacancies (153) also lists recruitment activity job orders (source 'recruitment_activity').
--
-- New online applications (GIP, SPES) and GIP accomplishment reports notify the office that owns the jobseeker
-- (esmdd.program_staff_for_applicant, 155). A town's referral of its own jobseeker to GIP or SPES is no longer
-- endorsed to Provincial PESO: the town handles it.
--
-- Existing rows: events and rosters stay Provincial PESO's (no town could make them before). GIP and SPES
-- applications of jobseekers a town entered move to that town, like TUPAD did (155).
--
-- Depends on 034, 041, 060, 067, 112, 117, 118, 124, 125, 140, 141, 148, 152, 153, 155. Safe to re-run.
-- Then run `npm run types:gen`.

BEGIN;

-- ─── 1. Owner columns ───────────────────────────────────────────────────────

ALTER TABLE applicants.spes_form ADD COLUMN IF NOT EXISTS office_municipality TEXT;
ALTER TABLE esmdd.gip_appointment_records ADD COLUMN IF NOT EXISTS office_municipality TEXT;
ALTER TABLE esmdd.recruitment_activities ADD COLUMN IF NOT EXISTS office_municipality TEXT;
ALTER TABLE esmdd.skills_trainings ADD COLUMN IF NOT EXISTS office_municipality TEXT;
ALTER TABLE esmdd.wellness_services ADD COLUMN IF NOT EXISTS office_municipality TEXT;
ALTER TABLE esmdd.wellness_demonstrators ADD COLUMN IF NOT EXISTS office_municipality TEXT;

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'applicants.spes_form', 'esmdd.gip_appointment_records', 'esmdd.recruitment_activities',
    'esmdd.skills_trainings', 'esmdd.wellness_services', 'esmdd.wellness_demonstrators'
  ] LOOP
    EXECUTE format(
      'COMMENT ON COLUMN %s.office_municipality IS %L', t,
      'Town whose Municipal PESO owns this record; NULL = Provincial PESO. Set from the account on insert, never changed.'
    );
    EXECUTE format(
      'CREATE INDEX IF NOT EXISTS %I ON %s (core.normalize_place(office_municipality))',
      'idx_' || replace(t, '.', '_') || '_office', t
    );
  END LOOP;
END;
$$;

-- SPES applications of jobseekers a town entered are that town's
UPDATE applicants.spes_form f
SET office_municipality = nullif(btrim(applicants.applicant_municipality(a.address)), '')
FROM applicants.applicants a
WHERE f.office_municipality IS NULL
  AND a.entered_by = 'municipal_peso'
  AND (a.id = f.applicant_id OR (f.applicant_id IS NULL AND a.profile_id = f.profile_id));


-- ─── 2. SPES slots ──────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS esmdd.spes_town_slots (
  id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  municipality   TEXT        NOT NULL CHECK (char_length(btrim(municipality)) BETWEEN 1 AND 120),
  spes_year      INT         NOT NULL CHECK (spes_year BETWEEN 2000 AND 2100),
  own_slots      INT         NOT NULL DEFAULT 0 CHECK (own_slots >= 0),
  granted_slots  INT         NOT NULL DEFAULT 0 CHECK (granted_slots >= 0),
  granted_by     UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  granted_at     TIMESTAMPTZ,
  grant_remarks  TEXT        CHECK (grant_remarks IS NULL OR char_length(grant_remarks) <= 500),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE esmdd.spes_town_slots IS
  'A town''s SPES slots for a year: own_slots (set by its Municipal PESO) + granted_slots (given by Provincial PESO).';

CREATE UNIQUE INDEX IF NOT EXISTS uq_spes_town_slots_town_year
  ON esmdd.spes_town_slots (core.normalize_place(municipality), spes_year);

ALTER TABLE esmdd.spes_town_slots ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON esmdd.spes_town_slots FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON esmdd.spes_town_slots TO authenticated;
GRANT ALL ON esmdd.spes_town_slots TO service_role;

-- Each side changes only its own number: the town its own slots, Provincial PESO the slots it grants
CREATE OR REPLACE FUNCTION esmdd.guard_spes_town_slots()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();

  IF core.has_role('municipal_peso') THEN
    NEW.municipality := coalesce(core.current_municipality_name(), NEW.municipality);
    IF TG_OP = 'UPDATE' THEN
      NEW.granted_slots := OLD.granted_slots;
      NEW.granted_by := OLD.granted_by;
      NEW.granted_at := OLD.granted_at;
      NEW.grant_remarks := OLD.grant_remarks;
    ELSE
      NEW.granted_slots := 0;
      NEW.granted_by := NULL;
      NEW.granted_at := NULL;
      NEW.grant_remarks := NULL;
    END IF;
  ELSIF core.has_role('provincial_peso') THEN
    IF TG_OP = 'UPDATE' THEN
      NEW.own_slots := OLD.own_slots;
      NEW.municipality := OLD.municipality;
      NEW.spes_year := OLD.spes_year;
    ELSE
      NEW.own_slots := 0;
    END IF;
    IF TG_OP = 'INSERT' OR NEW.granted_slots IS DISTINCT FROM OLD.granted_slots THEN
      NEW.granted_by := auth.uid();
      NEW.granted_at := now();
    END IF;
  END IF;

  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION esmdd.guard_spes_town_slots() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_spes_town_slots_guard ON esmdd.spes_town_slots;
CREATE TRIGGER trg_spes_town_slots_guard
BEFORE INSERT OR UPDATE ON esmdd.spes_town_slots
FOR EACH ROW EXECUTE FUNCTION esmdd.guard_spes_town_slots();


-- ─── 3. Ownership helpers ───────────────────────────────────────────────────
-- Each returns true when the signed-in office owns the record: Provincial PESO its own (no town), a Municipal
-- PESO its town's. False for every other role (admin, DOLE, applicants have their own policies).

CREATE OR REPLACE FUNCTION esmdd.my_office_owns(p_office TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN core.has_role('provincial_peso') THEN p_office IS NULL
    WHEN core.has_role('municipal_peso') THEN core.is_my_town(p_office)
    ELSE false
  END;
$$;

-- A jobseeker, by applicant id or (old GIP rows) profile id
CREATE OR REPLACE FUNCTION esmdd.my_office_owns_applicant(p_ref UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN core.has_role('provincial_peso') THEN NOT EXISTS (
      SELECT 1 FROM applicants.applicants a
      WHERE (a.id = p_ref OR a.profile_id = p_ref) AND a.entered_by = 'municipal_peso'
    )
    WHEN core.has_role('municipal_peso') THEN EXISTS (
      SELECT 1 FROM applicants.applicants a
      WHERE (a.id = p_ref OR a.profile_id = p_ref)
        AND a.entered_by = 'municipal_peso'
        AND applicants.in_my_municipality(a.address)
    )
    ELSE false
  END;
$$;

CREATE OR REPLACE FUNCTION esmdd.my_office_owns_gip_applicant(p_gip_applicant_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM esmdd.gip_applicants g
    WHERE g.id = p_gip_applicant_id AND esmdd.my_office_owns_applicant(g.applicant_id)
  );
$$;

CREATE OR REPLACE FUNCTION esmdd.my_office_owns_gip(p_gip_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM esmdd.gips g
    WHERE g.id = p_gip_id AND esmdd.my_office_owns_gip_applicant(g.application_id)
  );
$$;

CREATE OR REPLACE FUNCTION esmdd.my_office_owns_gip_appointment(p_appointment_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM esmdd.gip_appointments ap
    WHERE ap.id = p_appointment_id AND esmdd.my_office_owns_gip(ap.gip_id)
  );
$$;

CREATE OR REPLACE FUNCTION esmdd.my_office_owns_spes_form(p_form_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM applicants.spes_form f
    WHERE f.id = p_form_id AND esmdd.my_office_owns(f.office_municipality)
  );
$$;

CREATE OR REPLACE FUNCTION esmdd.my_office_owns_spes(p_spes_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM esmdd.spes s
    WHERE s.id = p_spes_id AND esmdd.my_office_owns_spes_form(s.application_id)
  );
$$;

CREATE OR REPLACE FUNCTION esmdd.my_office_owns_spes_appointment(p_appointment_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM esmdd.spes_appointments ap
    WHERE ap.id = p_appointment_id AND esmdd.my_office_owns_spes(ap.spes_id)
  );
$$;

CREATE OR REPLACE FUNCTION esmdd.my_office_owns_recruitment_activity(p_activity_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM esmdd.recruitment_activities a
    WHERE a.id = p_activity_id AND esmdd.my_office_owns(a.office_municipality)
  );
$$;

CREATE OR REPLACE FUNCTION esmdd.my_office_owns_skills_training(p_training_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM esmdd.skills_trainings t
    WHERE t.id = p_training_id AND esmdd.my_office_owns(t.office_municipality)
  );
$$;

CREATE OR REPLACE FUNCTION esmdd.my_office_owns_wellness_service(p_service_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM esmdd.wellness_services s
    WHERE s.id = p_service_id AND esmdd.my_office_owns(s.office_municipality)
  );
$$;

CREATE OR REPLACE FUNCTION esmdd.my_office_owns_wellness_demonstrator(p_demonstrator_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM esmdd.wellness_demonstrators d
    WHERE d.id = p_demonstrator_id AND esmdd.my_office_owns(d.office_municipality)
  );
$$;

-- Storage keys start with the record's id: <id>/...
CREATE OR REPLACE FUNCTION esmdd.storage_folder_id(p_name TEXT)
RETURNS UUID
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
  v_folder TEXT := split_part(p_name, '/', 1);
BEGIN
  IF v_folder !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RETURN NULL;
  END IF;
  RETURN v_folder::UUID;
END;
$$;

DO $$
DECLARE
  f TEXT;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'esmdd.my_office_owns(TEXT)', 'esmdd.my_office_owns_applicant(UUID)',
    'esmdd.my_office_owns_gip_applicant(UUID)', 'esmdd.my_office_owns_gip(UUID)',
    'esmdd.my_office_owns_gip_appointment(UUID)', 'esmdd.my_office_owns_spes_form(UUID)',
    'esmdd.my_office_owns_spes(UUID)', 'esmdd.my_office_owns_spes_appointment(UUID)',
    'esmdd.my_office_owns_recruitment_activity(UUID)', 'esmdd.my_office_owns_skills_training(UUID)',
    'esmdd.my_office_owns_wellness_service(UUID)', 'esmdd.my_office_owns_wellness_demonstrator(UUID)',
    'esmdd.storage_folder_id(TEXT)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', f);
  END LOOP;
END;
$$;


-- ─── 4. Stamp the owning office ─────────────────────────────────────────────

-- A Municipal PESO's record is its town's, Provincial PESO's has no town; it never moves afterwards.
-- Other callers (admin, scripts, the applicant triggers below) keep what they give.
CREATE OR REPLACE FUNCTION esmdd.stamp_office_town()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    NEW.office_municipality := OLD.office_municipality;
    RETURN NEW;
  END IF;

  IF core.has_role('municipal_peso') THEN
    NEW.office_municipality := core.current_municipality_name();
    IF NEW.office_municipality IS NULL THEN
      RAISE EXCEPTION 'Your account has no municipality. Ask the admin to set your City / Municipality.'
        USING ERRCODE = '42501';
    END IF;
  ELSIF core.has_role('provincial_peso') THEN
    NEW.office_municipality := NULL;
  ELSIF core.has_role('applicant') AND TG_TABLE_NAME = 'spes_form' THEN
    -- An applicant's own SPES form goes to the office that entered them in the registry
    NEW.office_municipality := (
      SELECT nullif(btrim(applicants.applicant_municipality(a.address)), '')
      FROM applicants.applicants a
      WHERE a.entered_by = 'municipal_peso'
        AND (a.id = NEW.applicant_id OR a.profile_id = coalesce(NEW.profile_id, auth.uid()))
      LIMIT 1
    );
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION esmdd.stamp_office_town() FROM PUBLIC, anon, authenticated;

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'applicants.spes_form', 'esmdd.gip_appointment_records', 'esmdd.recruitment_activities',
    'esmdd.skills_trainings', 'esmdd.wellness_services', 'esmdd.wellness_demonstrators'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_stamp_office_town ON %s', t);
    EXECUTE format(
      'CREATE TRIGGER trg_stamp_office_town BEFORE INSERT OR UPDATE ON %s '
      'FOR EACH ROW EXECUTE FUNCTION esmdd.stamp_office_town()', t);
  END LOOP;
END;
$$;

-- A Municipal PESO's GIP interns are funded by DOLE
CREATE OR REPLACE FUNCTION esmdd.municipal_gip_is_dole()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF core.has_role('municipal_peso') THEN
    NEW.program := 'DOLE';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION esmdd.municipal_gip_is_dole() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_gip_appointments_municipal_dole ON esmdd.gip_appointments;
CREATE TRIGGER trg_gip_appointments_municipal_dole
BEFORE INSERT OR UPDATE ON esmdd.gip_appointments
FOR EACH ROW EXECUTE FUNCTION esmdd.municipal_gip_is_dole();

DROP TRIGGER IF EXISTS trg_gip_appointment_records_municipal_dole ON esmdd.gip_appointment_records;
CREATE TRIGGER trg_gip_appointment_records_municipal_dole
BEFORE INSERT OR UPDATE ON esmdd.gip_appointment_records
FOR EACH ROW EXECUTE FUNCTION esmdd.municipal_gip_is_dole();

-- A town appoints SPES beneficiaries only within its slots for the year
CREATE OR REPLACE FUNCTION esmdd.check_spes_town_slots()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_town TEXT;
  v_total INT;
  v_used INT;
BEGIN
  IF NEW.status NOT IN ('Active', 'Completed') THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.status IN ('Active', 'Completed') AND OLD.spes_year = NEW.spes_year
     AND OLD.spes_id = NEW.spes_id THEN
    RETURN NEW;
  END IF;

  SELECT f.office_municipality INTO v_town
  FROM esmdd.spes s
  JOIN applicants.spes_form f ON f.id = s.application_id
  WHERE s.id = NEW.spes_id;

  IF v_town IS NULL THEN
    RETURN NEW;  -- Provincial PESO's beneficiary: no town slots
  END IF;

  SELECT coalesce(sum(sl.own_slots + sl.granted_slots), 0) INTO v_total
  FROM esmdd.spes_town_slots sl
  WHERE core.normalize_place(sl.municipality) = core.normalize_place(v_town)
    AND sl.spes_year = NEW.spes_year;

  SELECT count(*) INTO v_used
  FROM esmdd.spes_appointments ap
  JOIN esmdd.spes s ON s.id = ap.spes_id
  JOIN applicants.spes_form f ON f.id = s.application_id
  WHERE ap.spes_year = NEW.spes_year
    AND ap.status IN ('Active', 'Completed')
    AND ap.id <> NEW.id
    AND core.normalize_place(f.office_municipality) = core.normalize_place(v_town);

  IF v_used + 1 > v_total THEN
    RAISE EXCEPTION '% has no SPES slots left for % (% of % used). Add slots, or ask Provincial PESO to grant more.',
      v_town, NEW.spes_year, v_used, v_total
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION esmdd.check_spes_town_slots() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_spes_appointments_town_slots ON esmdd.spes_appointments;
CREATE TRIGGER trg_spes_appointments_town_slots
BEFORE INSERT OR UPDATE ON esmdd.spes_appointments
FOR EACH ROW EXECUTE FUNCTION esmdd.check_spes_town_slots();

-- Slots per town for a year, with how many are used. Counts only, so Provincial PESO can decide on grants
-- without reading a town's beneficiaries. Provincial PESO / admin: every town with a Municipal PESO account or
-- a slots row; a Municipal PESO: its own town.
CREATE OR REPLACE FUNCTION esmdd.spes_town_slot_usage(p_year INT)
RETURNS TABLE (
  slot_id UUID,
  municipality TEXT,
  spes_year INT,
  own_slots INT,
  granted_slots INT,
  total_slots INT,
  used_slots INT,
  grant_remarks TEXT,
  granted_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH towns AS (
    SELECT DISTINCT ON (core.normalize_place(t.name)) t.name, core.normalize_place(t.name) AS key
    FROM (
      SELECT nullif(btrim(p.geographic), '') AS name FROM core.profiles p WHERE p.role::TEXT = 'municipal_peso'
      UNION ALL
      SELECT s.municipality FROM esmdd.spes_town_slots s WHERE s.spes_year = p_year
    ) t
    WHERE t.name IS NOT NULL
    ORDER BY core.normalize_place(t.name), t.name
  ),
  used AS (
    SELECT core.normalize_place(f.office_municipality) AS key, count(*)::INT AS n
    FROM esmdd.spes_appointments ap
    JOIN esmdd.spes s ON s.id = ap.spes_id
    JOIN applicants.spes_form f ON f.id = s.application_id
    WHERE ap.spes_year = p_year
      AND ap.status IN ('Active', 'Completed')
      AND f.office_municipality IS NOT NULL
    GROUP BY 1
  )
  SELECT
    sl.id,
    coalesce(sl.municipality, tw.name),
    p_year,
    coalesce(sl.own_slots, 0),
    coalesce(sl.granted_slots, 0),
    coalesce(sl.own_slots, 0) + coalesce(sl.granted_slots, 0),
    coalesce(u.n, 0),
    sl.grant_remarks,
    sl.granted_at
  FROM towns tw
  LEFT JOIN esmdd.spes_town_slots sl ON core.normalize_place(sl.municipality) = tw.key AND sl.spes_year = p_year
  LEFT JOIN used u ON u.key = tw.key
  WHERE core.has_role('provincial_peso', 'admin')
     OR (core.has_role('municipal_peso') AND tw.key = core.current_municipality())
  ORDER BY tw.name;
$$;

REVOKE ALL ON FUNCTION esmdd.spes_town_slot_usage(INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION esmdd.spes_town_slot_usage(INT) TO authenticated;


-- ─── 5. Policies ────────────────────────────────────────────────────────────
-- Every Provincial PESO / Municipal PESO / oversight policy on these tables is replaced by:
--   provincial_peso_all, municipal_peso_all   the office's own rows (the owner expression)
--   dole_select                               DOLE and admin read everything

CREATE OR REPLACE FUNCTION pg_temp.office_policies(p_table TEXT, p_owner TEXT)
RETURNS VOID
LANGUAGE plpgsql
AS $fn$
DECLARE
  v_schema TEXT := split_part(p_table, '.', 1);
  v_name TEXT := split_part(p_table, '.', 2);
  r RECORD;
BEGIN
  FOR r IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = v_schema AND tablename = v_name
      AND (policyname LIKE 'provincial_peso%' OR policyname LIKE 'municipal_peso%'
           OR policyname LIKE 'oversight%' OR policyname = 'dole_select')
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %s', r.policyname, p_table);
  END LOOP;

  EXECUTE format(
    'CREATE POLICY provincial_peso_all ON %s FOR ALL TO authenticated '
    'USING ((SELECT core.has_role(''provincial_peso'')) AND %s) '
    'WITH CHECK ((SELECT core.has_role(''provincial_peso'')) AND %s)', p_table, p_owner, p_owner);
  EXECUTE format(
    'CREATE POLICY municipal_peso_all ON %s FOR ALL TO authenticated '
    'USING ((SELECT core.has_role(''municipal_peso'')) AND %s) '
    'WITH CHECK ((SELECT core.has_role(''municipal_peso'')) AND %s)', p_table, p_owner, p_owner);
  EXECUTE format(
    'CREATE POLICY dole_select ON %s FOR SELECT TO authenticated '
    'USING ((SELECT core.has_role(''dole'', ''admin'')))', p_table);
END;
$fn$;

-- GIP
SELECT pg_temp.office_policies('esmdd.gip_applicants', 'esmdd.my_office_owns_applicant(applicant_id)');
SELECT pg_temp.office_policies('esmdd.gip_applicant_documents', 'esmdd.my_office_owns_gip_applicant(gip_applicant_id)');
SELECT pg_temp.office_policies('esmdd.gips', 'esmdd.my_office_owns_gip_applicant(application_id)');
SELECT pg_temp.office_policies('esmdd.gip_appointments', 'esmdd.my_office_owns_gip(gip_id)');
SELECT pg_temp.office_policies('esmdd.gip_accomplishments', 'esmdd.my_office_owns_gip_appointment(appointment_id)');
SELECT pg_temp.office_policies('esmdd.gip_appointment_records', 'esmdd.my_office_owns(office_municipality)');

-- SPES
SELECT pg_temp.office_policies('applicants.spes_form', 'esmdd.my_office_owns(office_municipality)');
SELECT pg_temp.office_policies('esmdd.spes', 'esmdd.my_office_owns_spes_form(application_id)');
SELECT pg_temp.office_policies('esmdd.spes_appointments', 'esmdd.my_office_owns_spes(spes_id)');
SELECT pg_temp.office_policies('esmdd.spes_completion_reports', 'esmdd.my_office_owns_spes_appointment(appointment_id)');

-- Recruitment Activity
SELECT pg_temp.office_policies('esmdd.recruitment_activities', 'esmdd.my_office_owns(office_municipality)');
SELECT pg_temp.office_policies('esmdd.recruitment_activity_requirements', 'esmdd.my_office_owns_recruitment_activity(activity_id)');
SELECT pg_temp.office_policies('esmdd.recruitment_activity_attachments', 'esmdd.my_office_owns_recruitment_activity(activity_id)');
SELECT pg_temp.office_policies('esmdd.recruitment_activity_vacancies', 'esmdd.my_office_owns_recruitment_activity(activity_id)');

-- Skills Training
SELECT pg_temp.office_policies('esmdd.skills_trainings', 'esmdd.my_office_owns(office_municipality)');
SELECT pg_temp.office_policies('esmdd.skills_training_skills', 'esmdd.my_office_owns_skills_training(training_id)');
SELECT pg_temp.office_policies('esmdd.skills_training_participants', 'esmdd.my_office_owns_skills_training(training_id)');
SELECT pg_temp.office_policies('esmdd.skills_training_attachments', 'esmdd.my_office_owns_skills_training(training_id)');

-- Free Wellness Services
SELECT pg_temp.office_policies('esmdd.wellness_services', 'esmdd.my_office_owns(office_municipality)');
SELECT pg_temp.office_policies('esmdd.wellness_service_beneficiaries', 'esmdd.my_office_owns_wellness_service(service_id)');
SELECT pg_temp.office_policies('esmdd.wellness_service_demonstrators',
  'esmdd.my_office_owns_wellness_service(service_id) AND esmdd.my_office_owns_wellness_demonstrator(demonstrator_id)');
SELECT pg_temp.office_policies('esmdd.wellness_demonstrators', 'esmdd.my_office_owns(office_municipality)');

-- SPES slots: the town reads and sets its own row; Provincial PESO reads every town's and grants slots
SELECT pg_temp.office_policies('esmdd.spes_town_slots', 'false');
DROP POLICY IF EXISTS provincial_peso_all ON esmdd.spes_town_slots;
DROP POLICY IF EXISTS municipal_peso_all ON esmdd.spes_town_slots;
DROP POLICY IF EXISTS admin_all ON esmdd.spes_town_slots;
CREATE POLICY provincial_peso_all ON esmdd.spes_town_slots
FOR ALL TO authenticated
USING ((SELECT core.has_role('provincial_peso')))
WITH CHECK ((SELECT core.has_role('provincial_peso')));
CREATE POLICY municipal_peso_all ON esmdd.spes_town_slots
FOR ALL TO authenticated
USING ((SELECT core.has_role('municipal_peso')) AND core.is_my_town(municipality))
WITH CHECK ((SELECT core.has_role('municipal_peso')) AND core.is_my_town(municipality));
CREATE POLICY admin_all ON esmdd.spes_town_slots
FOR ALL TO authenticated
USING ((SELECT core.has_role('admin')))
WITH CHECK ((SELECT core.has_role('admin')));


-- ─── 6. Storage: files follow their record ──────────────────────────────────

-- Skills training files: <training_id>/<file>
DROP POLICY IF EXISTS "skills_training_attachments_staff_select" ON storage.objects;
DROP POLICY IF EXISTS "skills_training_attachments_provincial_peso_insert" ON storage.objects;
DROP POLICY IF EXISTS "skills_training_attachments_provincial_peso_update" ON storage.objects;
DROP POLICY IF EXISTS "skills_training_attachments_provincial_peso_delete" ON storage.objects;
DROP POLICY IF EXISTS "skills_training_attachments_oversight_select" ON storage.objects;
DROP POLICY IF EXISTS "skills_training_attachments_office_all" ON storage.objects;

CREATE POLICY "skills_training_attachments_oversight_select" ON storage.objects
FOR SELECT TO authenticated
USING (bucket_id = 'skills-training-attachments' AND (SELECT core.has_role('admin', 'dole')));

CREATE POLICY "skills_training_attachments_office_all" ON storage.objects
FOR ALL TO authenticated
USING (
  bucket_id = 'skills-training-attachments'
  AND esmdd.my_office_owns_skills_training(esmdd.storage_folder_id(name))
)
WITH CHECK (
  bucket_id = 'skills-training-attachments'
  AND esmdd.my_office_owns_skills_training(esmdd.storage_folder_id(name))
);

-- Recruitment activity documents: <activity_id>/<requirement_id>/<file>
DROP POLICY IF EXISTS recruitment_activity_documents_staff_all ON storage.objects;
DROP POLICY IF EXISTS recruitment_activity_documents_oversight_select ON storage.objects;
DROP POLICY IF EXISTS recruitment_activity_documents_office_all ON storage.objects;
DROP POLICY IF EXISTS recruitment_activity_documents_admin_all ON storage.objects;

CREATE POLICY recruitment_activity_documents_admin_all ON storage.objects
FOR ALL TO authenticated
USING (bucket_id = 'recruitment-activity-documents' AND (SELECT core.has_role('admin')))
WITH CHECK (bucket_id = 'recruitment-activity-documents' AND (SELECT core.has_role('admin')));

CREATE POLICY recruitment_activity_documents_oversight_select ON storage.objects
FOR SELECT TO authenticated
USING (bucket_id = 'recruitment-activity-documents' AND (SELECT core.has_role('dole')));

CREATE POLICY recruitment_activity_documents_office_all ON storage.objects
FOR ALL TO authenticated
USING (
  bucket_id = 'recruitment-activity-documents'
  AND esmdd.my_office_owns_recruitment_activity(esmdd.storage_folder_id(name))
)
WITH CHECK (
  bucket_id = 'recruitment-activity-documents'
  AND esmdd.my_office_owns_recruitment_activity(esmdd.storage_folder_id(name))
);


-- ─── 7. Skills Training RPCs: the caller's own trainings ───────────────────
-- Same as 118, except who sees what: each office its own trainings (DOLE and admin every one), and a
-- Municipal PESO adds participants from its own town's registry.

CREATE OR REPLACE FUNCTION esmdd.skills_training_visible(p_office TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT core.has_role('admin', 'dole') OR esmdd.my_office_owns(p_office);
$$;
REVOKE ALL ON FUNCTION esmdd.skills_training_visible(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION esmdd.skills_training_visible(TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION esmdd.skills_trainings_search(
  p_search TEXT DEFAULT NULL,
  p_agency TEXT DEFAULT NULL,
  p_skill_id INT DEFAULT NULL,
  p_year INT DEFAULT NULL,
  p_limit INT DEFAULT 10,
  p_offset INT DEFAULT 0,
  p_training_id UUID DEFAULT NULL
)
RETURNS TABLE (
  id UUID,
  title TEXT,
  skill_ids INT[],
  skill_names TEXT[],
  agency TEXT,
  start_date DATE,
  end_date DATE,
  venue TEXT,
  municipality TEXT,
  remarks TEXT,
  participant_count INT,
  completed_count INT,
  employed_count INT,
  created_at TIMESTAMPTZ,
  total_count BIGINT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    t.id,
    t.title,
    k.skill_ids,
    k.skill_names,
    t.agency,
    t.start_date,
    t.end_date,
    t.venue,
    t.municipality,
    t.remarks,
    c.participants::INT,
    c.completed::INT,
    c.employed::INT,
    t.created_at,
    count(*) OVER ()
  FROM esmdd.skills_trainings t
  CROSS JOIN LATERAL (SELECT nullif(btrim(coalesce(p_search, '')), '') AS q) f
  CROSS JOIN LATERAL (
    SELECT
      coalesce(array_agg(s.id ORDER BY s.name), '{}'::INT[]) AS skill_ids,
      coalesce(array_agg(s.name::TEXT ORDER BY s.name), '{}'::TEXT[]) AS skill_names
    FROM esmdd.skills_training_skills ts
    JOIN core.skills s ON s.id = ts.skill_id
    WHERE ts.training_id = t.id
  ) k
  CROSS JOIN LATERAL (
    SELECT
      count(*) AS participants,
      count(*) FILTER (WHERE p.completion_status = 'Completed') AS completed,
      count(*) FILTER (WHERE p.employment_status IN ('Hired', 'Self-Employed')) AS employed
    FROM esmdd.skills_training_participants p
    WHERE p.training_id = t.id
  ) c
  WHERE esmdd.skills_training_visible(t.office_municipality)
    AND (p_training_id IS NULL OR t.id = p_training_id)
    AND (
      f.q IS NULL
      OR concat_ws(' ', t.title, t.agency, t.venue, t.municipality, array_to_string(k.skill_names, ' ')) ILIKE '%' || f.q || '%'
    )
    AND (coalesce(p_agency, 'ALL') = 'ALL' OR t.agency = p_agency)
    AND (p_skill_id IS NULL OR p_skill_id = ANY (k.skill_ids))
    AND (p_year IS NULL OR extract(YEAR FROM t.start_date)::INT = p_year)
  ORDER BY t.start_date DESC, t.created_at DESC, t.id
  LIMIT least(greatest(coalesce(p_limit, 10), 1), 100)
  OFFSET greatest(coalesce(p_offset, 0), 0);
$$;

CREATE OR REPLACE FUNCTION esmdd.skills_training_filters()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'agencies', coalesce((
      SELECT jsonb_agg(a.agency ORDER BY a.agency)
      FROM (
        SELECT DISTINCT t.agency FROM esmdd.skills_trainings t
        WHERE esmdd.skills_training_visible(t.office_municipality)
      ) a
    ), '[]'::JSONB),
    'years', coalesce((
      SELECT jsonb_agg(y.yr ORDER BY y.yr DESC)
      FROM (
        SELECT DISTINCT extract(YEAR FROM t.start_date)::INT AS yr FROM esmdd.skills_trainings t
        WHERE esmdd.skills_training_visible(t.office_municipality)
      ) y
    ), '[]'::JSONB)
  );
$$;

CREATE OR REPLACE FUNCTION esmdd.skills_training_participants_search(
  p_training_id UUID,
  p_search TEXT DEFAULT NULL,
  p_completion TEXT DEFAULT NULL,
  p_employment TEXT DEFAULT NULL,
  p_limit INT DEFAULT 10,
  p_offset INT DEFAULT 0
)
RETURNS TABLE (
  id UUID,
  applicant_id UUID,
  full_name TEXT,
  municipality TEXT,
  completion_status TEXT,
  employment_status TEXT,
  employer_name TEXT,
  date_hired DATE,
  status_remarks TEXT,
  status_updated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ,
  total_count BIGINT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    p.id,
    p.applicant_id,
    esmdd.skills_training_person_name(a.surname, a.first_name, a.middle_name, a.suffix),
    nullif(applicants.applicant_municipality(a.address), 'Agusan del Sur')::TEXT,
    p.completion_status,
    p.employment_status,
    p.employer_name,
    p.date_hired,
    p.status_remarks,
    p.status_updated_at,
    p.created_at,
    count(*) OVER ()
  FROM esmdd.skills_training_participants p
  JOIN esmdd.skills_trainings t ON t.id = p.training_id
  JOIN applicants.applicants a ON a.id = p.applicant_id
  CROSS JOIN LATERAL (SELECT nullif(btrim(coalesce(p_search, '')), '') AS q) f
  WHERE esmdd.skills_training_visible(t.office_municipality)
    AND p.training_id = p_training_id
    AND (
      f.q IS NULL
      OR concat_ws(' ', a.first_name, a.surname, a.first_name, p.employer_name,
                   applicants.applicant_municipality(a.address)) ILIKE '%' || f.q || '%'
    )
    AND (coalesce(p_completion, 'ALL') = 'ALL' OR p.completion_status = p_completion)
    AND (coalesce(p_employment, 'ALL') = 'ALL' OR p.employment_status = p_employment)
  ORDER BY upper(a.surname), upper(a.first_name), p.id
  LIMIT least(greatest(coalesce(p_limit, 10), 1), 100)
  OFFSET greatest(coalesce(p_offset, 0), 0);
$$;

CREATE OR REPLACE FUNCTION esmdd.skills_training_candidates(
  p_training_id UUID,
  p_search TEXT DEFAULT NULL,
  p_municipality TEXT DEFAULT NULL,
  p_limit INT DEFAULT 10,
  p_offset INT DEFAULT 0
)
RETURNS TABLE (
  applicant_id UUID,
  full_name TEXT,
  municipality TEXT,
  employment_status TEXT,
  has_skill BOOLEAN,
  total_count BIGINT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    a.id,
    esmdd.skills_training_person_name(a.surname, a.first_name, a.middle_name, a.suffix),
    nullif(applicants.applicant_municipality(a.address), 'Agusan del Sur')::TEXT,
    coalesce(nullif(btrim(a.employment_status), ''), 'Unemployed')::TEXT,
    NOT EXISTS (
      SELECT 1 FROM esmdd.skills_training_skills ts
      WHERE ts.training_id = t.id
        AND NOT EXISTS (
          SELECT 1 FROM applicants.applicant_skill_index i
          WHERE i.applicant_id = a.id AND i.skill_id = ts.skill_id
        )
    ) AND EXISTS (SELECT 1 FROM esmdd.skills_training_skills ts WHERE ts.training_id = t.id),
    count(*) OVER ()
  FROM esmdd.skills_trainings t
  CROSS JOIN applicants.applicants a
  CROSS JOIN LATERAL (SELECT nullif(btrim(coalesce(p_search, '')), '') AS q) f
  WHERE esmdd.my_office_owns(t.office_municipality)
    AND t.id = p_training_id
    -- A Municipal PESO trains its own town's jobseekers
    AND (NOT core.has_role('municipal_peso') OR applicants.in_my_municipality(a.address))
    AND NOT EXISTS (
      SELECT 1 FROM esmdd.skills_training_participants p
      WHERE p.training_id = t.id AND p.applicant_id = a.id
    )
    AND (
      f.q IS NULL
      OR concat_ws(' ', a.first_name, a.surname, a.first_name,
                   applicants.applicant_municipality(a.address)) ILIKE '%' || f.q || '%'
    )
    AND (
      coalesce(p_municipality, 'ALL') = 'ALL'
      -- "City of Bayugan" and "Bayugan City" are the same place
      OR applicants.sr_normalize_geo(applicants.applicant_municipality(a.address)) = applicants.sr_normalize_geo(p_municipality)
    )
  ORDER BY a.created_at DESC, a.id
  LIMIT least(greatest(coalesce(p_limit, 10), 1), 100)
  OFFSET greatest(coalesce(p_offset, 0), 0);
$$;


-- ─── 8. GIP dashboard: the caller's own applicants and interns ─────────────
-- Same as 111, counting only what the signed-in office owns (DOLE and admin: everything).

CREATE OR REPLACE FUNCTION esmdd.gip_yearly_demographics()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  c_start_year CONSTANT INT := 2026;
  v_all BOOLEAN := core.has_role('admin', 'dole');
  v_result JSONB;
BEGIN
  IF NOT core.has_role('provincial_peso', 'admin', 'municipal_peso', 'dole') THEN
    RAISE EXCEPTION 'Only PESO staff can view the GIP dashboard.' USING ERRCODE = '42501';
  END IF;

  WITH applications AS (
    SELECT ga.id, ga.created_at, ga.remarks, person.created_at AS applicant_created_at, person.sex
    FROM esmdd.gip_applicants ga
    LEFT JOIN LATERAL (
      SELECT a.created_at, a.sex::TEXT AS sex
      FROM applicants.applicants a
      WHERE a.id = ga.applicant_id OR a.profile_id = ga.applicant_id
      ORDER BY (a.id = ga.applicant_id) DESC
      LIMIT 1
    ) person ON true
    WHERE v_all OR esmdd.my_office_owns_applicant(ga.applicant_id)
  ),
  points AS (
    SELECT 'APPLICANT'::TEXT AS series,
           extract(year FROM (coalesce(ap.created_at, ap.applicant_created_at, now()) AT TIME ZONE 'Asia/Manila'))::INT AS year,
           ap.sex
    FROM applications ap
    UNION ALL
    SELECT CASE WHEN upper(concat_ws(' ', g.remarks, array_to_string(ap.remarks, ' '))) LIKE '%DOLE%' THEN 'DOLE' ELSE 'PGAS' END,
           extract(year FROM (coalesce(g.created_at, ap.created_at, ap.applicant_created_at, now()) AT TIME ZONE 'Asia/Manila'))::INT,
           ap.sex
    FROM esmdd.gips g
    JOIN applications ap ON ap.id = g.application_id
  ),
  flagged AS (
    SELECT series, year,
           (lower(trim(coalesce(sex, ''))) LIKE 'f%' OR lower(trim(coalesce(sex, ''))) = 'woman') AS is_female
    FROM points
  ),
  chart_years AS (
    SELECT s.kind, y.year
    FROM (VALUES ('INTERN'), ('APPLICANT')) s(kind)
    CROSS JOIN generate_series(c_start_year, c_start_year + 2) y(year)
    UNION
    SELECT CASE WHEN f.series = 'APPLICANT' THEN 'APPLICANT' ELSE 'INTERN' END, f.year
    FROM flagged f WHERE f.year >= c_start_year
  ),
  series_points AS (
    SELECT sr.series, cy.year,
           count(f.*) FILTER (WHERE NOT f.is_female)::INT AS male,
           count(f.*) FILTER (WHERE f.is_female)::INT AS female
    FROM (VALUES ('PGAS', 'INTERN'), ('DOLE', 'INTERN'), ('APPLICANT', 'APPLICANT')) sr(series, kind)
    JOIN chart_years cy ON cy.kind = sr.kind
    LEFT JOIN flagged f ON f.series = sr.series AND f.year = cy.year
    GROUP BY sr.series, cy.year
  )
  SELECT jsonb_build_object(
    'pgas', coalesce((SELECT jsonb_agg(jsonb_build_object('year', year, 'male', male, 'female', female) ORDER BY year)
                      FROM series_points WHERE series = 'PGAS'), '[]'::jsonb),
    'dole', coalesce((SELECT jsonb_agg(jsonb_build_object('year', year, 'male', male, 'female', female) ORDER BY year)
                      FROM series_points WHERE series = 'DOLE'), '[]'::jsonb),
    'applicants', coalesce((SELECT jsonb_agg(jsonb_build_object('year', year, 'male', male, 'female', female) ORDER BY year)
                            FROM series_points WHERE series = 'APPLICANT'), '[]'::jsonb)
  )
  INTO v_result;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION esmdd.gip_yearly_demographics() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION esmdd.gip_yearly_demographics() TO authenticated;


-- ─── 9. Notifications go to the office that owns the jobseeker ─────────────

-- Same as 060, except who is told about it
CREATE OR REPLACE FUNCTION esmdd.apply_to_gip()
RETURNS esmdd.gip_applicants
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_applicant applicants.applicants%ROWTYPE;
  v_row esmdd.gip_applicants%ROWTYPE;
  v_name TEXT;
  v_staff UUID;
BEGIN
  IF NOT core.has_role('applicant') THEN
    RAISE EXCEPTION 'Only applicants can apply to GIP' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_applicant FROM applicants.applicants WHERE profile_id = auth.uid() LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Complete your NSRP profile before applying to GIP' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_row FROM esmdd.gip_applicants
  WHERE applicant_id = v_applicant.id
  ORDER BY created_at DESC NULLS LAST
  LIMIT 1;
  IF FOUND THEN
    RETURN v_row;
  END IF;

  UPDATE applicants.applicants
  SET referred_programs = array_append(coalesce(referred_programs, '{}'), 'GIP')
  WHERE id = v_applicant.id
    AND NOT EXISTS (SELECT 1 FROM unnest(coalesce(referred_programs, '{}')) p WHERE upper(btrim(p)) LIKE '%GIP%');

  INSERT INTO esmdd.gip_applicants (applicant_id, status, document_submitted, remarks)
  VALUES (v_applicant.id, 'Pending', ARRAY['NSRP'], ARRAY['Applied online through AGSURJOBS'])
  RETURNING * INTO v_row;

  v_name := coalesce(nullif(btrim(concat_ws(' ', v_applicant.first_name, v_applicant.surname)), ''), 'An applicant');
  FOR v_staff IN SELECT esmdd.program_staff_for_applicant(v_applicant.id) LOOP
    PERFORM system.notify(
      v_staff,
      'application_status',
      'New GIP Application',
      v_name || ' applied to the Government Internship Program. Review their documents in GIP Applicants.'
    );
  END LOOP;

  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION esmdd.apply_to_gip() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION esmdd.apply_to_gip() TO authenticated;

-- Same as 067: the town's Municipal PESO accounts for a town's form, else every Provincial PESO account
CREATE OR REPLACE FUNCTION system.notify_spes_staff_new_application(p_form applicants.spes_form)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_name TEXT := coalesce(nullif(btrim(concat_ws(' ', p_form.first_name, p_form.surname)), ''), 'An applicant');
  v_staff UUID;
BEGIN
  FOR v_staff IN
    SELECT p.id FROM core.profiles p
    WHERE (p_form.office_municipality IS NULL AND p.role::TEXT = 'provincial_peso')
       OR (p_form.office_municipality IS NOT NULL AND p.role::TEXT = 'municipal_peso'
           AND core.normalize_place(p.geographic) = core.normalize_place(p_form.office_municipality))
  LOOP
    PERFORM system.notify(
      v_staff,
      'application_status',
      'New SPES Application',
      v_name || ' applied to the Special Program for Employment of Students. Review their documents in SPES Applicants.'
    );
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION system.notify_spes_staff_new_application(applicants.spes_form) FROM PUBLIC, anon, authenticated;

-- Same as 112, except the office that owns the intern reviews the report
CREATE OR REPLACE FUNCTION system.notify_gip_accomplishment()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_name TEXT;
  v_staff UUID;
  v_period TEXT;
  v_resubmitted BOOLEAN := TG_OP = 'UPDATE' AND OLD.submitted_at IS NOT NULL;
BEGIN
  IF TG_OP = 'UPDATE'
     AND NEW.status IS NOT DISTINCT FROM OLD.status
     AND NEW.submitted_at IS NOT DISTINCT FROM OLD.submitted_at THEN
    RETURN NULL;
  END IF;

  v_period := to_char(NEW.period_start, 'MM/DD/YYYY') || ' to ' || to_char(NEW.period_end, 'MM/DD/YYYY');

  IF NEW.status = 'Submitted' THEN
    SELECT coalesce(nullif(btrim(concat_ws(' ', a.first_name, a.surname)), ''), 'A GIP intern') INTO v_name
    FROM applicants.applicants a WHERE a.id = NEW.applicant_id;

    FOR v_staff IN SELECT esmdd.program_staff_for_applicant(NEW.applicant_id) LOOP
      PERFORM system.notify(
        v_staff,
        'deployment',
        CASE WHEN v_resubmitted THEN 'GIP Accomplishment Report Resubmitted' ELSE 'New GIP Accomplishment Report' END,
        coalesce(v_name, 'A GIP intern') || ' submitted their accomplishment report for ' || v_period
          || '. Review it on their page in GIP Records.'
      );
    END LOOP;
  ELSIF NEW.status = 'Reviewed' THEN
    PERFORM system.notify(
      system.applicant_profile_id(NEW.applicant_id),
      'deployment',
      'Accomplishment Report Reviewed',
      'PESO reviewed your GIP accomplishment report for ' || v_period || '.'
    );
  ELSIF NEW.status = 'Returned' AND (TG_OP = 'INSERT' OR OLD.status <> 'Returned') THEN
    PERFORM system.notify(
      system.applicant_profile_id(NEW.applicant_id),
      'deployment',
      'Accomplishment Report Returned',
      'PESO returned your GIP accomplishment report for ' || v_period || '. Update it and submit it again.',
      NEW.review_remarks
    );
  END IF;

  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION system.notify_gip_accomplishment() FROM PUBLIC, anon, authenticated;


-- ─── 10. A town's own GIP / SPES / TUPAD referrals stay with the town ──────
-- Same as 152, but GIP and SPES are kept back too: a town's own jobseekers join the town's programs
-- (applicantEntryService.processReferrals). Other referrals are still endorsed to Provincial PESO.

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
      AND (
        NEW.entered_by <> 'municipal_peso'
        OR (upper(p) NOT LIKE '%TUPAD%' AND upper(p) NOT LIKE '%GIP%' AND upper(p) NOT LIKE '%SPES%')
      )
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


-- ─── 11. Municipal Vacancies: recruitment activity job orders too ──────────
-- Same as 153, plus source 'recruitment_activity': job orders of every recruitment activity (LRA / SRA) in the
-- province, the town's own and others'. Counts and positions only. is_my_town: the town runs the activity.

DROP FUNCTION IF EXISTS esmdd.municipal_vacancy_supply(TEXT);

CREATE FUNCTION esmdd.municipal_vacancy_supply(p_supply TEXT DEFAULT 'UNEMPLOYED')
RETURNS TABLE (
  row_id TEXT,
  source TEXT,
  vacancy_id UUID,
  job_fair_id UUID,
  job_fair_title TEXT,
  job_fair_date DATE,
  job_fair_town TEXT,
  activity_id UUID,
  activity_type TEXT,
  activity_date DATE,
  activity_town TEXT,
  position_title TEXT,
  employer_name TEXT,
  place TEXT,
  slots INT,
  valid_until DATE,
  is_open BOOLEAN,
  is_my_town BOOLEAN,
  required_skills TEXT[],
  linked_skills INT,
  ready INT,
  partial INT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH ctx AS (
    SELECT
      nullif(applicants.sr_normalize_geo(core.current_municipality()), '') AS town,
      (now() AT TIME ZONE 'Asia/Manila')::DATE AS today
    WHERE core.has_role('municipal_peso')
  ),
  company_rows AS (
    SELECT
      'company:' || v.id::TEXT AS row_id,
      'company'::TEXT AS source,
      v.id AS vacancy_id,
      NULL::UUID AS job_fair_id,
      NULL::TEXT AS job_fair_title,
      NULL::DATE AS job_fair_date,
      NULL::TEXT AS job_fair_town,
      NULL::UUID AS activity_id,
      NULL::TEXT AS activity_type,
      NULL::DATE AS activity_date,
      NULL::TEXT AS activity_town,
      v.position_title::TEXT AS position_title,
      coalesce(nullif(btrim(c.company_name), ''), e.business_name)::TEXT AS employer_name,
      coalesce(nullif(btrim(e.city_municipality), ''), 'Unspecified')::TEXT AS place,
      greatest(coalesce(v.vacancy_count, 1), 1)::INT AS slots,
      v.valid_until::DATE AS valid_until,
      (coalesce(v.status::TEXT, 'open') = 'open' AND (v.valid_until IS NULL OR v.valid_until::DATE >= x.today)) AS is_open,
      coalesce(applicants.sr_normalize_geo(e.city_municipality) = x.town, false) AS is_my_town
    FROM esmdd.job_vacancies v
    JOIN employers.establishments e ON e.id = v.establishment_id
    LEFT JOIN employers.companies c ON c.id = e.company_id
    CROSS JOIN ctx x
    WHERE x.town IS NOT NULL
      AND (c.verification_status::TEXT = 'approved' OR (e.company_id IS NULL AND e.status::TEXT = 'Verified')
           OR EXISTS (SELECT 1 FROM esmdd.job_fair_vacancies jfv WHERE jfv.job_vacancy_id = v.id))
  ),
  job_fair_rows AS (
    SELECT
      'job_fair:' || jfv.id::TEXT AS row_id,
      'job_fair'::TEXT AS source,
      v.id AS vacancy_id,
      f.id AS job_fair_id,
      f.title::TEXT AS job_fair_title,
      f.start_date::DATE AS job_fair_date,
      nullif(btrim(f.municipality), '')::TEXT AS job_fair_town,
      NULL::UUID AS activity_id,
      NULL::TEXT AS activity_type,
      NULL::DATE AS activity_date,
      NULL::TEXT AS activity_town,
      v.position_title::TEXT AS position_title,
      coalesce(nullif(btrim(c.company_name), ''), e.business_name)::TEXT AS employer_name,
      coalesce(nullif(btrim(e.city_municipality), ''), 'Unspecified')::TEXT AS place,
      greatest(coalesce(jfv.vacancy_count, v.vacancy_count, 1), 1)::INT AS slots,
      f.end_date::DATE AS valid_until,
      (coalesce(jfv.status::TEXT, 'open') = 'open' AND f.end_date::DATE >= x.today) AS is_open,
      coalesce(applicants.sr_normalize_geo(f.municipality) = x.town, false) AS is_my_town
    FROM esmdd.job_fair_vacancies jfv
    JOIN esmdd.job_fairs f ON f.id = jfv.job_fair_id
    JOIN esmdd.job_vacancies v ON v.id = jfv.job_vacancy_id
    JOIN employers.establishments e ON e.id = v.establishment_id
    LEFT JOIN employers.companies c ON c.id = e.company_id
    CROSS JOIN ctx x
    WHERE x.town IS NOT NULL
  ),
  activity_rows AS (
    SELECT
      'recruitment_activity:' || rav.id::TEXT AS row_id,
      'recruitment_activity'::TEXT AS source,
      v.id AS vacancy_id,
      NULL::UUID AS job_fair_id,
      NULL::TEXT AS job_fair_title,
      NULL::DATE AS job_fair_date,
      NULL::TEXT AS job_fair_town,
      a.id AS activity_id,
      a.type::TEXT AS activity_type,
      a.start_date::DATE AS activity_date,
      nullif(btrim(a.office_municipality), '')::TEXT AS activity_town,
      v.position_title::TEXT AS position_title,
      coalesce(nullif(btrim(c.company_name), ''), e.business_name)::TEXT AS employer_name,
      coalesce(nullif(btrim(a.city_municipality), ''), nullif(btrim(e.city_municipality), ''), 'Unspecified')::TEXT AS place,
      greatest(coalesce(rav.vacancy_count, v.vacancy_count, 1), 1)::INT AS slots,
      a.end_date::DATE AS valid_until,
      (coalesce(rav.status::TEXT, 'open') = 'open' AND (a.end_date IS NULL OR a.end_date::DATE >= x.today)) AS is_open,
      coalesce(applicants.sr_normalize_geo(a.office_municipality) = x.town, false) AS is_my_town
    FROM esmdd.recruitment_activity_vacancies rav
    JOIN esmdd.recruitment_activities a ON a.id = rav.activity_id
    JOIN esmdd.job_vacancies v ON v.id = rav.job_vacancy_id
    JOIN employers.establishments e ON e.id = v.establishment_id
    LEFT JOIN employers.companies c ON c.id = e.company_id
    CROSS JOIN ctx x
    WHERE x.town IS NOT NULL
  ),
  vrows AS (
    SELECT * FROM company_rows
    UNION ALL
    SELECT * FROM job_fair_rows
    UNION ALL
    SELECT * FROM activity_rows
  ),
  req AS (
    SELECT DISTINCT ks.job_vacancy_id AS vacancy_id, ks.skill_id
    FROM esmdd.job_vacancy_skills ks
    WHERE ks.is_required AND ks.skill_id IS NOT NULL
      AND ks.job_vacancy_id IN (SELECT r.vacancy_id FROM vrows r)
  ),
  need AS (
    SELECT q.vacancy_id, count(*)::INT AS n FROM req q GROUP BY q.vacancy_id
  ),
  pool AS (
    SELECT DISTINCT i.applicant_id, i.skill_id
    FROM applicants.applicant_skill_index i
    JOIN applicants.sr_profiles sp ON sp.applicant_id = i.applicant_id
    JOIN applicants.applicants a ON a.id = i.applicant_id
    CROSS JOIN ctx x
    WHERE sp.municipality_key = x.town
      AND i.skill_id IN (SELECT q.skill_id FROM req q)
      AND (coalesce(p_supply, 'UNEMPLOYED') = 'ALL' OR lower(coalesce(a.employment_status, 'Unemployed')) LIKE '%unemployed%')
  ),
  hits AS (
    SELECT q.vacancy_id, p.applicant_id, count(*)::INT AS n
    FROM req q
    JOIN pool p ON p.skill_id = q.skill_id
    GROUP BY q.vacancy_id, p.applicant_id
  ),
  supply AS (
    SELECT
      h.vacancy_id,
      (count(*) FILTER (WHERE h.n >= nd.n))::INT AS ready,
      (count(*) FILTER (WHERE h.n < nd.n))::INT AS partial
    FROM hits h
    JOIN need nd ON nd.vacancy_id = h.vacancy_id
    GROUP BY h.vacancy_id
  ),
  names AS (
    SELECT ks.job_vacancy_id AS vacancy_id,
           array_agg(DISTINCT btrim(ks.skill_name) ORDER BY btrim(ks.skill_name)) AS skills
    FROM esmdd.job_vacancy_skills ks
    WHERE ks.is_required AND nullif(btrim(ks.skill_name), '') IS NOT NULL
      AND ks.job_vacancy_id IN (SELECT r.vacancy_id FROM vrows r)
    GROUP BY ks.job_vacancy_id
  )
  SELECT
    r.row_id,
    r.source,
    r.vacancy_id,
    r.job_fair_id,
    r.job_fair_title,
    r.job_fair_date,
    r.job_fair_town,
    r.activity_id,
    r.activity_type,
    r.activity_date,
    r.activity_town,
    r.position_title,
    r.employer_name,
    r.place,
    r.slots,
    r.valid_until,
    r.is_open,
    r.is_my_town,
    coalesce(nm.skills, ARRAY[]::TEXT[]),
    coalesce(nd.n, 0),
    CASE WHEN nd.n IS NULL THEN NULL ELSE coalesce(s.ready, 0) END,
    CASE WHEN nd.n IS NULL THEN NULL ELSE coalesce(s.partial, 0) END
  FROM vrows r
  LEFT JOIN need nd ON nd.vacancy_id = r.vacancy_id
  LEFT JOIN supply s ON s.vacancy_id = r.vacancy_id
  LEFT JOIN names nm ON nm.vacancy_id = r.vacancy_id
  ORDER BY r.is_open DESC, r.is_my_town DESC, coalesce(r.job_fair_date, r.activity_date) DESC NULLS LAST, r.slots DESC,
           r.position_title, r.row_id
  LIMIT 2000;
$$;

REVOKE ALL ON FUNCTION esmdd.municipal_vacancy_supply(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION esmdd.municipal_vacancy_supply(TEXT) TO authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';
