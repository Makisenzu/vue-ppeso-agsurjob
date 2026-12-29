-- ════════════════════════════════════════════════════════════════════════════
-- 198 · Each town helps its own people; everyone else is referred
-- ════════════════════════════════════════════════════════════════════════════
-- 1. GIP, SPES and TUPAD applications belong to the office that added them, no longer to whoever entered the
--    jobseeker in the registry (152, 155, 156, 171). gip_applicants and tupad_applicants get the
--    office_municipality column spes_form already has: NULL = Provincial PESO, a town = that Municipal PESO.
--      · a Municipal PESO adds only the people who live in its town, whoever entered them
--      · Provincial PESO adds anyone
--      · an online application goes to the home town when that town entered the jobseeker, else Provincial PESO
--    Applications already on file stay with the office that has them now.
-- 2. One application per program per person: a second office is told who already has it.
-- 3. Referrals (esmdd.peso_endorsements, 125) can go to the Municipal PESO of the town the jobseeker lives in
--    (to_municipality), not only to Provincial PESO (NULL). The receiving office accepts or returns them.
-- 4. Reports, vacancy supply and training candidates of a Municipal PESO count its residents only (171 also
--    counted the people it entered or took on from other towns).
--
-- Unchanged: a Municipal PESO still registers and updates anyone who comes to its office (171).
--
-- Access Matrix
--   Resource                               | provincial_peso          | municipal_peso
--   ---------------------------------------|--------------------------|------------------------------------------
--   gip_applicants, tupad_applicants,      | CRUD, office IS NULL     | CRUD, office = its town
--     spes_form (+ what hangs from them)   |                          |
--   peso_endorsements                      | CRUD, sent to it         | read sent + received; insert; edit /
--                                          |                          | withdraw own pending; review received
--
-- Depends on 125, 152, 155, 156, 159, 163-165, 171, 180, 184, 189, 193, 194, 196. Safe to re-run.
-- Then run `npm run types:gen`.
-- ════════════════════════════════════════════════════════════════════════════

BEGIN;

-- ─── 1. Offices ──────────────────────────────────────────────────────────────

-- The town as its Municipal PESO account has it; NULL when the town has no account to receive anything
CREATE OR REPLACE FUNCTION esmdd.office_town_name(p_town TEXT)
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT btrim(p.geographic)
  FROM core.profiles p
  WHERE p.role::TEXT = 'municipal_peso'
    AND p.status::TEXT IS DISTINCT FROM 'inactive'
    AND core.normalize_place(p.geographic) = core.normalize_place(p_town)
  ORDER BY p.id
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION esmdd.office_label(p_office TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT coalesce(nullif(btrim(p_office), '') || ' PESO', 'Provincial PESO');
$$;

-- The accounts of an office: a town's Municipal PESO, or Provincial PESO for NULL
CREATE OR REPLACE FUNCTION esmdd.office_staff(p_office TEXT)
RETURNS SETOF UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p.id
  FROM core.profiles p
  WHERE (p_office IS NULL AND p.role::TEXT = 'provincial_peso')
     OR (p_office IS NOT NULL AND p.role::TEXT = 'municipal_peso'
         AND core.normalize_place(p.geographic) = core.normalize_place(p_office));
$$;

-- The towns whose Municipal PESO can receive a referral (at most one per town of the province)
CREATE OR REPLACE FUNCTION esmdd.referral_towns()
RETURNS SETOF TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT min(btrim(p.geographic))
  FROM core.profiles p
  WHERE core.has_role('municipal_peso', 'provincial_peso')
    AND p.role::TEXT = 'municipal_peso'
    AND p.status::TEXT IS DISTINCT FROM 'inactive'
    AND core.normalize_place(p.geographic) IS NOT NULL
  GROUP BY core.normalize_place(p.geographic);
$$;

-- 'GIP', 'SPES' or 'TUPAD' however it is written ("GIP - DOLE"); NULL for a program without its own list
CREATE OR REPLACE FUNCTION esmdd.listed_program(p_program TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT CASE
    WHEN upper(p_program) LIKE '%TUPAD%' THEN 'TUPAD'
    WHEN upper(p_program) LIKE '%SPES%' THEN 'SPES'
    WHEN upper(p_program) LIKE '%GIP%' THEN 'GIP'
  END;
$$;


-- ─── 2. Who owns a GIP / TUPAD application ───────────────────────────────────

DO $$
BEGIN
  -- Filled in once, when the column is new: today's owner is the office that entered the jobseeker (171)
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema = 'esmdd' AND table_name = 'gip_applicants' AND column_name = 'office_municipality') THEN
    ALTER TABLE esmdd.gip_applicants ADD COLUMN office_municipality TEXT;
    UPDATE esmdd.gip_applicants g
    SET office_municipality = coalesce(esmdd.office_town_name(a.entered_by_office), initcap(a.entered_by_office))
    FROM applicants.applicants a
    WHERE (a.id = g.applicant_id OR a.profile_id = g.applicant_id)
      AND a.entered_by = 'municipal_peso';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema = 'esmdd' AND table_name = 'tupad_applicants' AND column_name = 'office_municipality') THEN
    ALTER TABLE esmdd.tupad_applicants ADD COLUMN office_municipality TEXT;
    UPDATE esmdd.tupad_applicants t
    SET office_municipality = coalesce(esmdd.office_town_name(a.entered_by_office), initcap(a.entered_by_office))
    FROM applicants.applicants a
    WHERE a.id = t.applicant_id
      AND a.entered_by = 'municipal_peso';
  END IF;
END;
$$;

COMMENT ON COLUMN esmdd.gip_applicants.office_municipality IS
  'Town whose Municipal PESO handles this application; NULL = Provincial PESO. Set on insert, never changed (198).';
COMMENT ON COLUMN esmdd.tupad_applicants.office_municipality IS
  'Town whose Municipal PESO handles this application; NULL = Provincial PESO. Set on insert, never changed (198).';

CREATE INDEX IF NOT EXISTS idx_gip_applicants_office
  ON esmdd.gip_applicants (core.normalize_place(office_municipality));
CREATE INDEX IF NOT EXISTS idx_tupad_applicants_office
  ON esmdd.tupad_applicants (core.normalize_place(office_municipality));

-- "Provincial PESO" / "Prosperidad PESO" when the jobseeker is already in GIP, SPES or TUPAD; NULL when not
CREATE OR REPLACE FUNCTION esmdd.program_office_label(p_applicant_id UUID, p_program TEXT)
RETURNS TEXT
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_profile UUID;
  v_office TEXT;
BEGIN
  SELECT a.profile_id INTO v_profile FROM applicants.applicants a WHERE a.id = p_applicant_id;
  CASE esmdd.listed_program(p_program)
    WHEN 'GIP' THEN
      -- Old GIP rows hold the account id
      SELECT g.office_municipality INTO v_office FROM esmdd.gip_applicants g
      WHERE g.applicant_id IN (p_applicant_id, v_profile) LIMIT 1;
    WHEN 'TUPAD' THEN
      SELECT t.office_municipality INTO v_office FROM esmdd.tupad_applicants t
      WHERE t.applicant_id = p_applicant_id;
    WHEN 'SPES' THEN
      SELECT f.office_municipality INTO v_office FROM applicants.spes_form f
      WHERE f.applicant_id = p_applicant_id OR (f.applicant_id IS NULL AND f.profile_id = v_profile) LIMIT 1;
    ELSE
      RETURN NULL;
  END CASE;
  RETURN CASE WHEN FOUND THEN esmdd.office_label(v_office) END;
END;
$$;

-- The programs a jobseeker is in and the office that handles each, for the staff who can open their record
CREATE OR REPLACE FUNCTION esmdd.applicant_program_offices(p_applicant_id UUID)
RETURNS TABLE (program TEXT, office TEXT)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT x.program, x.office
  FROM (
    SELECT p.program, esmdd.program_office_label(p_applicant_id, p.program) AS office
    FROM (VALUES ('GIP'), ('SPES'), ('TUPAD')) p(program)
    WHERE core.has_role('provincial_peso', 'admin')
       OR (core.has_role('municipal_peso') AND applicants.applicant_in_my_municipality(p_applicant_id))
  ) x
  WHERE x.office IS NOT NULL;
$$;

CREATE OR REPLACE FUNCTION esmdd.stamp_program_office()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_program TEXT := CASE TG_TABLE_NAME WHEN 'gip_applicants' THEN 'GIP' WHEN 'tupad_applicants' THEN 'TUPAD' ELSE 'SPES' END;
  v_new JSONB := to_jsonb(NEW);
  v_applicant applicants.applicants%ROWTYPE;
  v_has_record BOOLEAN;
  v_home TEXT;
  v_town TEXT;
  v_other TEXT;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    -- Scripts and the service role may correct it
    IF auth.uid() IS NOT NULL THEN
      NEW.office_municipality := OLD.office_municipality;
    END IF;
    RETURN NEW;
  END IF;

  SELECT * INTO v_applicant
  FROM applicants.applicants a
  WHERE a.id = (v_new ->> 'applicant_id')::UUID
     OR a.profile_id = coalesce((v_new ->> 'profile_id')::UUID, (v_new ->> 'applicant_id')::UUID)
  ORDER BY (a.id = (v_new ->> 'applicant_id')::UUID) DESC NULLS LAST
  LIMIT 1;
  v_has_record := FOUND;

  IF v_has_record THEN
    v_other := esmdd.program_office_label(v_applicant.id, v_program);
    IF v_other IS NOT NULL THEN
      RAISE EXCEPTION 'Already in %, handled by %.', v_program, v_other USING ERRCODE = '23505';
    END IF;
  END IF;

  IF core.has_role('municipal_peso') THEN
    v_town := core.current_municipality_name();
    IF v_town IS NULL THEN
      RAISE EXCEPTION 'Your account has no municipality. Ask the admin to set your City / Municipality.'
        USING ERRCODE = '42501';
    END IF;
    -- A walk-in SPES form need not be in the registry: it carries its own town
    v_home := CASE WHEN v_has_record THEN v_applicant.municipality_key ELSE core.normalize_place(v_new ->> 'municipality') END;
    IF v_home IS DISTINCT FROM core.current_municipality() AND (v_has_record OR v_home IS NOT NULL) THEN
      RAISE EXCEPTION 'Only % residents can be added to your %. Refer this jobseeker instead.', v_town, v_program
        USING ERRCODE = '42501';
    END IF;
    NEW.office_municipality := v_town;
  ELSIF core.has_role('applicant') THEN
    -- Their own application: the home town when it entered them, else Provincial PESO
    NEW.office_municipality := CASE
      WHEN v_has_record AND v_applicant.entered_by = 'municipal_peso'
           AND v_applicant.entered_by_office = v_applicant.municipality_key
      THEN coalesce(esmdd.office_town_name(v_applicant.municipality_key), initcap(v_applicant.municipality_key))
    END;
  ELSIF auth.uid() IS NOT NULL THEN
    NEW.office_municipality := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_stamp_program_office ON esmdd.gip_applicants;
CREATE TRIGGER trg_stamp_program_office BEFORE INSERT OR UPDATE ON esmdd.gip_applicants
FOR EACH ROW EXECUTE FUNCTION esmdd.stamp_program_office();

DROP TRIGGER IF EXISTS trg_stamp_program_office ON esmdd.tupad_applicants;
CREATE TRIGGER trg_stamp_program_office BEFORE INSERT OR UPDATE ON esmdd.tupad_applicants
FOR EACH ROW EXECUTE FUNCTION esmdd.stamp_program_office();

-- Replaces esmdd.stamp_office_town (156, 171) on this table; the event tables keep it
DROP TRIGGER IF EXISTS trg_stamp_office_town ON applicants.spes_form;
DROP TRIGGER IF EXISTS trg_stamp_program_office ON applicants.spes_form;
CREATE TRIGGER trg_stamp_program_office BEFORE INSERT OR UPDATE ON applicants.spes_form
FOR EACH ROW EXECUTE FUNCTION esmdd.stamp_program_office();


-- ─── 3. Policies follow the application's office ──────────────────────────────
-- The office is read once per query, as in 159.

DROP POLICY IF EXISTS provincial_peso_all ON esmdd.gip_applicants;
CREATE POLICY provincial_peso_all ON esmdd.gip_applicants
FOR ALL TO authenticated
USING (( SELECT core.has_role('provincial_peso') ) AND office_municipality IS NULL)
WITH CHECK (( SELECT core.has_role('provincial_peso') ) AND office_municipality IS NULL);

DROP POLICY IF EXISTS municipal_peso_all ON esmdd.gip_applicants;
CREATE POLICY municipal_peso_all ON esmdd.gip_applicants
FOR ALL TO authenticated
USING (( SELECT core.has_role('municipal_peso') )
       AND core.normalize_place(office_municipality) = ( SELECT core.current_municipality() ))
WITH CHECK (( SELECT core.has_role('municipal_peso') )
            AND core.normalize_place(office_municipality) = ( SELECT core.current_municipality() ));

DROP POLICY IF EXISTS provincial_peso_all ON esmdd.tupad_applicants;
CREATE POLICY provincial_peso_all ON esmdd.tupad_applicants
FOR ALL TO authenticated
USING (( SELECT core.has_role('provincial_peso') ) AND office_municipality IS NULL)
WITH CHECK (( SELECT core.has_role('provincial_peso') ) AND office_municipality IS NULL);

DROP POLICY IF EXISTS municipal_peso_all ON esmdd.tupad_applicants;
CREATE POLICY municipal_peso_all ON esmdd.tupad_applicants
FOR ALL TO authenticated
USING (( SELECT core.has_role('municipal_peso') )
       AND core.normalize_place(office_municipality) = ( SELECT core.current_municipality() ))
WITH CHECK (( SELECT core.has_role('municipal_peso') )
            AND core.normalize_place(office_municipality) = ( SELECT core.current_municipality() ));

-- Documents, deployments, appointments and batches follow the application through these
CREATE OR REPLACE FUNCTION esmdd.my_office_owns_gip_applicant(p_gip_applicant_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM esmdd.gip_applicants g
    WHERE g.id = p_gip_applicant_id AND esmdd.my_office_owns(g.office_municipality)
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
      AND core.normalize_place(ta.office_municipality) = core.current_municipality()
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
      AND ta.office_municipality IS NOT NULL
  );
$$;

-- Deleting a registry record also deletes its applications: not while another office has one
CREATE OR REPLACE FUNCTION esmdd.guard_applicant_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_mine TEXT := esmdd.office_label(core.current_municipality_name());
  v_program TEXT;
  v_office TEXT;
BEGIN
  IF NOT core.has_role('municipal_peso', 'provincial_peso') THEN
    RETURN OLD;
  END IF;
  FOREACH v_program IN ARRAY ARRAY['GIP', 'SPES', 'TUPAD'] LOOP
    v_office := esmdd.program_office_label(OLD.id, v_program);
    IF core.normalize_place(v_office) IS DISTINCT FROM core.normalize_place(v_mine) AND v_office IS NOT NULL THEN
      RAISE EXCEPTION 'This jobseeker is in %, handled by %, and can''t be deleted.', v_program, v_office
        USING ERRCODE = '42501';
    END IF;
  END LOOP;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_applicants_guard_delete ON applicants.applicants;
CREATE TRIGGER trg_applicants_guard_delete
BEFORE DELETE ON applicants.applicants
FOR EACH ROW EXECUTE FUNCTION esmdd.guard_applicant_delete();


-- ─── 4. Notifications and the GIP dashboard follow the application's office ───
-- Same as 156 / 155, except where the office comes from.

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
  FOR v_staff IN SELECT esmdd.office_staff(v_row.office_municipality) LOOP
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
  FOR v_staff IN SELECT esmdd.office_staff(v_row.office_municipality) LOOP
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

    FOR v_staff IN
      SELECT esmdd.office_staff(ga.office_municipality)
      FROM esmdd.gip_appointments ap
      JOIN esmdd.gips g ON g.id = ap.gip_id
      JOIN esmdd.gip_applicants ga ON ga.id = g.application_id
      WHERE ap.id = NEW.appointment_id
    LOOP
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
    WHERE v_all OR esmdd.my_office_owns(ga.office_municipality)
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

-- The old rule, no longer used by anything
DROP FUNCTION IF EXISTS esmdd.program_staff_for_applicant(UUID);
DROP FUNCTION IF EXISTS esmdd.my_office_owns_applicant(UUID);
DROP FUNCTION IF EXISTS applicants.applicant_entered_by_my_town(UUID);
DROP FUNCTION IF EXISTS applicants.applicant_is_town_entered(UUID);


-- ─── 5. Referrals ─────────────────────────────────────────────────────────────

ALTER TABLE esmdd.peso_endorsements ADD COLUMN IF NOT EXISTS to_municipality TEXT;
COMMENT ON COLUMN esmdd.peso_endorsements.to_municipality IS
  'The Municipal PESO it is sent to (the town the jobseeker lives in); NULL = Provincial PESO (198).';

CREATE INDEX IF NOT EXISTS idx_peso_endorsements_to
  ON esmdd.peso_endorsements (core.normalize_place(to_municipality), created_at DESC);
CREATE INDEX IF NOT EXISTS idx_peso_endorsements_applicant
  ON esmdd.peso_endorsements (applicant_id, created_at DESC);

-- Is this referral sent to the signed-in office?
CREATE OR REPLACE FUNCTION esmdd.referral_is_mine_to_review(p_to TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN core.has_role('admin') THEN true
    WHEN core.has_role('provincial_peso') THEN p_to IS NULL
    WHEN core.has_role('municipal_peso') THEN coalesce(core.normalize_place(p_to) = core.current_municipality(), false)
    ELSE false
  END;
$$;

CREATE OR REPLACE FUNCTION esmdd.guard_peso_endorsement()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_is_reviewer BOOLEAN;
  v_place TEXT;
  v_office TEXT;
BEGIN
  NEW.updated_at := now();
  NEW.program := btrim(NEW.program);
  NEW.notes := nullif(btrim(NEW.notes), '');
  NEW.remarks := nullif(btrim(NEW.remarks), '');
  NEW.to_municipality := nullif(btrim(NEW.to_municipality), '');

  IF TG_OP = 'INSERT' THEN
    IF NEW.kind = 'applicant' THEN
      SELECT applicants.applicant_municipality(a.address) INTO v_place
      FROM applicants.applicants a WHERE a.id = NEW.applicant_id;
    ELSE
      SELECT e.city_municipality INTO v_place
      FROM employers.establishments e WHERE e.id = NEW.establishment_id;
      NEW.to_municipality := NULL;
    END IF;

    IF core.has_role('municipal_peso') THEN
      NEW.municipality := core.current_municipality_name();
      IF NEW.municipality IS NULL THEN
        RAISE EXCEPTION 'Your account has no municipality. Ask the admin to set it.' USING ERRCODE = '42501';
      END IF;
      NEW.endorsed_by := auth.uid();
      NEW.status := 'pending';
      NEW.remarks := NULL;
      NEW.reviewed_by := NULL;
      NEW.reviewed_at := NULL;

      IF NEW.kind = 'establishment' THEN
        IF core.normalize_place(v_place) IS DISTINCT FROM core.current_municipality() THEN
          RAISE EXCEPTION 'You can only endorse companies in your municipality.' USING ERRCODE = '42501';
        END IF;
        RETURN NEW;
      END IF;

      IF NOT applicants.applicant_in_my_municipality(NEW.applicant_id) THEN
        RAISE EXCEPTION 'You can only refer jobseekers your office serves.' USING ERRCODE = '42501';
      END IF;
    END IF;
    NEW.municipality := coalesce(nullif(btrim(NEW.municipality), ''), v_place, 'Unknown');

    IF NEW.kind = 'applicant' THEN
      IF NEW.to_municipality IS NOT NULL THEN
        IF core.normalize_place(NEW.to_municipality) IS DISTINCT FROM core.normalize_place(v_place)
           OR core.normalize_place(NEW.to_municipality) = core.normalize_place(NEW.municipality) THEN
          RAISE EXCEPTION 'Refer the jobseeker to Provincial PESO or to the town they live in.' USING ERRCODE = '22023';
        END IF;
        NEW.to_municipality := esmdd.office_town_name(NEW.to_municipality);
        IF NEW.to_municipality IS NULL THEN
          RAISE EXCEPTION '% PESO has no account yet. Refer the jobseeker to Provincial PESO.', v_place USING ERRCODE = '22023';
        END IF;
      END IF;
      v_office := esmdd.program_office_label(NEW.applicant_id, NEW.program);
      IF v_office IS NOT NULL THEN
        RAISE EXCEPTION 'Already in %, handled by %.', esmdd.listed_program(NEW.program), v_office USING ERRCODE = '23505';
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  -- UPDATE: who it is about, where it came from and where it goes never change
  NEW.kind := OLD.kind;
  NEW.applicant_id := OLD.applicant_id;
  NEW.establishment_id := OLD.establishment_id;
  NEW.municipality := OLD.municipality;
  NEW.to_municipality := OLD.to_municipality;
  NEW.endorsed_by := OLD.endorsed_by;
  NEW.created_at := OLD.created_at;

  v_is_reviewer := auth.uid() IS NULL OR esmdd.referral_is_mine_to_review(OLD.to_municipality);
  -- A company's endorsement also closes when its own office decides on the company (125, 184)
  IF OLD.kind = 'establishment' AND pg_trigger_depth() > 1 THEN
    v_is_reviewer := true;
  END IF;

  IF NOT v_is_reviewer THEN
    -- The sender may fix the notes while it waits
    NEW.program := OLD.program;
    NEW.status := OLD.status;
    NEW.remarks := OLD.remarks;
    NEW.reviewed_by := OLD.reviewed_by;
    NEW.reviewed_at := OLD.reviewed_at;
    RETURN NEW;
  END IF;

  NEW.program := OLD.program;
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status = 'pending' THEN
      NEW.reviewed_by := NULL;
      NEW.reviewed_at := NULL;
    ELSE
      -- Accepting a GIP / SPES / TUPAD referral means the jobseeker is on this office's list
      IF NEW.status = 'accepted' AND NEW.kind = 'applicant' AND esmdd.listed_program(NEW.program) IS NOT NULL THEN
        v_office := esmdd.program_office_label(NEW.applicant_id, NEW.program);
        IF v_office IS DISTINCT FROM esmdd.office_label(NEW.to_municipality) THEN
          RAISE EXCEPTION '%', CASE WHEN v_office IS NULL
            THEN format('Add the jobseeker to your %s first.', esmdd.listed_program(NEW.program))
            ELSE format('Already in %s, handled by %s.', esmdd.listed_program(NEW.program), v_office) END
            USING ERRCODE = '22023';
        END IF;
      END IF;
      NEW.reviewed_by := auth.uid();
      NEW.reviewed_at := now();
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION esmdd.notify_peso_endorsement()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_subject TEXT := coalesce(esmdd.peso_endorsement_subject(NEW), 'A record');
  v_staff UUID;
BEGIN
  IF TG_OP = 'INSERT' THEN
    FOR v_staff IN SELECT esmdd.office_staff(NEW.to_municipality) LOOP
      PERFORM system.notify(
        v_staff,
        'referral_update',
        CASE WHEN NEW.kind = 'applicant' THEN 'New referral' ELSE 'New endorsement' END,
        CASE WHEN NEW.kind = 'applicant'
          THEN format('%s PESO referred %s to you for %s.', NEW.municipality, v_subject, NEW.program)
          ELSE format('%s PESO endorsed %s for verification.', NEW.municipality, v_subject)
        END
      );
    END LOOP;
    RETURN NULL;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('accepted', 'returned') AND NEW.endorsed_by IS NOT NULL THEN
    PERFORM system.notify(
      NEW.endorsed_by,
      'referral_update',
      CASE WHEN NEW.kind = 'applicant' THEN 'Referral ' ELSE 'Endorsement ' END || NEW.status,
      CASE WHEN NEW.kind = 'applicant'
        THEN format('%s %s your referral of %s for %s.', esmdd.office_label(NEW.to_municipality), NEW.status, v_subject, NEW.program)
        ELSE format('Provincial PESO %s your endorsement of %s.', NEW.status, v_subject)
      END
        || CASE WHEN NEW.status = 'returned' AND NEW.remarks IS NOT NULL THEN ' Remarks: ' || NEW.remarks ELSE '' END
    );
  END IF;
  RETURN NULL;
END;
$$;

-- The registry's referred programs follow the referral: added when it is sent, removed when it is returned or
-- withdrawn (unless the jobseeker got into the program another way)
CREATE OR REPLACE FUNCTION esmdd.sync_referred_program()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_row esmdd.peso_endorsements := CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
BEGIN
  IF v_row.kind <> 'applicant' THEN
    RETURN NULL;
  END IF;

  IF TG_OP = 'INSERT' THEN
    -- "Others" means no program, so it doesn't stay beside a real one
    UPDATE applicants.applicants a
    SET referred_programs = array_append(array_remove(coalesce(a.referred_programs, '{}'), 'Others'), v_row.program)
    WHERE a.id = v_row.applicant_id
      AND NOT EXISTS (SELECT 1 FROM unnest(a.referred_programs) p WHERE lower(btrim(p)) = lower(v_row.program));
  ELSIF (TG_OP = 'DELETE' AND v_row.status = 'pending')
     OR (TG_OP = 'UPDATE' AND NEW.status = 'returned' AND OLD.status IS DISTINCT FROM 'returned') THEN
    IF esmdd.program_office_label(v_row.applicant_id, v_row.program) IS NULL THEN
      UPDATE applicants.applicants a
      SET referred_programs = ARRAY(SELECT p FROM unnest(a.referred_programs) WITH ORDINALITY u(p, n)
                                    WHERE lower(btrim(p)) <> lower(v_row.program) ORDER BY n)
      WHERE a.id = v_row.applicant_id
        AND EXISTS (SELECT 1 FROM unnest(a.referred_programs) p WHERE lower(btrim(p)) = lower(v_row.program));
    END IF;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_peso_endorsements_sync_program ON esmdd.peso_endorsements;
CREATE TRIGGER trg_peso_endorsements_sync_program
AFTER INSERT OR DELETE OR UPDATE OF status ON esmdd.peso_endorsements
FOR EACH ROW EXECUTE FUNCTION esmdd.sync_referred_program();

-- The app sends the referral itself, because staff pick the office it goes to
DROP TRIGGER IF EXISTS trg_applicants_endorse_referrals ON applicants.applicants;
DROP FUNCTION IF EXISTS esmdd.endorse_referred_programs();

-- Sends a referral and returns the office it went to. By default: the jobseeker's own town when it isn't the
-- caller's and has an account, else Provincial PESO.
CREATE OR REPLACE FUNCTION esmdd.refer_applicant(
  p_applicant_id UUID,
  p_program TEXT,
  p_to_provincial BOOLEAN DEFAULT false,
  p_notes TEXT DEFAULT NULL
)
RETURNS TEXT
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_home TEXT;
  v_to TEXT;
BEGIN
  IF NOT core.has_role('municipal_peso') OR core.current_municipality() IS NULL THEN
    RAISE EXCEPTION 'Only a Municipal PESO with a municipality can refer a jobseeker.' USING ERRCODE = '42501';
  END IF;

  SELECT a.municipality_key INTO v_home FROM applicants.applicants a WHERE a.id = p_applicant_id;
  IF NOT coalesce(p_to_provincial, false) AND v_home IS DISTINCT FROM core.current_municipality() THEN
    v_to := esmdd.office_town_name(v_home);
  END IF;

  INSERT INTO esmdd.peso_endorsements (kind, program, applicant_id, municipality, to_municipality, notes)
  VALUES ('applicant', p_program, p_applicant_id, '', v_to, p_notes);
  RETURN esmdd.office_label(v_to);
EXCEPTION WHEN unique_violation THEN
  IF SQLERRM LIKE 'Already in %' THEN
    RAISE;
  END IF;
  RAISE EXCEPTION 'Already referred for %, waiting for an answer.', btrim(p_program) USING ERRCODE = '23505';
END;
$$;

-- RLS: Provincial PESO works on what is sent to it; a Municipal PESO on what it sent and what it received
DROP POLICY IF EXISTS provincial_peso_all ON esmdd.peso_endorsements;
CREATE POLICY provincial_peso_all ON esmdd.peso_endorsements
FOR ALL TO authenticated
USING (( SELECT core.has_role('admin') ) OR (( SELECT core.has_role('provincial_peso') ) AND to_municipality IS NULL))
WITH CHECK (( SELECT core.has_role('admin') ) OR (( SELECT core.has_role('provincial_peso') ) AND to_municipality IS NULL));

DROP POLICY IF EXISTS municipal_peso_select ON esmdd.peso_endorsements;
CREATE POLICY municipal_peso_select ON esmdd.peso_endorsements
FOR SELECT TO authenticated
USING (
  ( SELECT core.has_role('municipal_peso') )
  AND (core.normalize_place(municipality) = ( SELECT core.current_municipality() )
       OR core.normalize_place(to_municipality) = ( SELECT core.current_municipality() ))
);

DROP POLICY IF EXISTS municipal_peso_update ON esmdd.peso_endorsements;
CREATE POLICY municipal_peso_update ON esmdd.peso_endorsements
FOR UPDATE TO authenticated
USING (
  ( SELECT core.has_role('municipal_peso') )
  AND ((status = 'pending' AND core.normalize_place(municipality) = ( SELECT core.current_municipality() ))
       OR core.normalize_place(to_municipality) = ( SELECT core.current_municipality() ))
)
WITH CHECK (
  ( SELECT core.has_role('municipal_peso') )
  AND (core.normalize_place(municipality) = ( SELECT core.current_municipality() )
       OR core.normalize_place(to_municipality) = ( SELECT core.current_municipality() ))
);

-- One page of referrals, received by or sent from the caller's office, waiting ones first
CREATE OR REPLACE FUNCTION esmdd.peso_referrals_page(
  p_sent BOOLEAN DEFAULT false,
  p_status TEXT DEFAULT 'ALL',
  p_search TEXT DEFAULT NULL,
  p_limit INT DEFAULT 10,
  p_offset INT DEFAULT 0
)
RETURNS TABLE (
  id UUID,
  program TEXT,
  applicant_id UUID,
  subject_name TEXT,
  home_town TEXT,
  from_office TEXT,
  to_office TEXT,
  notes TEXT,
  status TEXT,
  remarks TEXT,
  endorsed_by_name TEXT,
  reviewed_by_name TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ,
  total_count BIGINT
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  WITH page AS (
    SELECT e.*, a.surname, a.first_name, a.suffix, a.address, count(*) OVER () AS total
    FROM esmdd.peso_endorsements e
    JOIN applicants.applicants a ON a.id = e.applicant_id
    WHERE e.kind = 'applicant'
      AND CASE
        WHEN p_sent THEN core.normalize_place(e.municipality) = ( SELECT core.current_municipality() )
        WHEN ( SELECT core.has_role('municipal_peso') ) THEN core.normalize_place(e.to_municipality) = ( SELECT core.current_municipality() )
        ELSE e.to_municipality IS NULL
      END
      AND (coalesce(p_status, 'ALL') = 'ALL' OR e.status = p_status)
      AND (
        nullif(btrim(coalesce(p_search, '')), '') IS NULL
        OR concat_ws(' ', a.first_name, a.surname, a.first_name, e.program) ILIKE '%' || btrim(p_search) || '%'
      )
    ORDER BY (e.status = 'pending') DESC, e.created_at DESC, e.id
    LIMIT least(greatest(coalesce(p_limit, 10), 1), 100)
    OFFSET greatest(coalesce(p_offset, 0), 0)
  )
  SELECT p.id, p.program, p.applicant_id,
         concat_ws(', ', nullif(upper(btrim(p.surname)), ''),
                   nullif(concat_ws(' ', nullif(btrim(p.first_name), ''), nullif(btrim(p.suffix), '')), '')),
         nullif(applicants.applicant_municipality(p.address), 'Agusan del Sur')::TEXT,
         esmdd.office_label(p.municipality), esmdd.office_label(p.to_municipality),
         p.notes, p.status, p.remarks,
         nullif(concat_ws(' ', eb.firstname, eb.lastname), ''),
         nullif(concat_ws(' ', rb.firstname, rb.lastname), ''),
         p.reviewed_at, p.created_at, p.total
  FROM page p
  LEFT JOIN core.profiles eb ON eb.id = p.endorsed_by
  LEFT JOIN core.profiles rb ON rb.id = p.reviewed_by
  ORDER BY (p.status = 'pending') DESC, p.created_at DESC, p.id;
$$;

DROP FUNCTION IF EXISTS esmdd.peso_endorsements_list(TEXT, TEXT, TEXT, TEXT);


-- ─── 6. Residents only: reports, vacancy supply, training candidates, dashboard ───
-- Takes the "or entered by / taken on by this office" part (171) out of each function as it is in the database.
-- Stops with an error if a function doesn't look the way it should, so nothing is half changed.

DO $$
DECLARE
  r RECORD;
  v_def TEXT;
BEGIN
  FOR r IN
    SELECT p.oid, p.oid::regprocedure::TEXT AS name, p.prosrc
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname IN ('applicants', 'esmdd')
      AND (p.prosrc ~ 'v_served BOOLEAN'
           OR p.proname IN ('skills_training_candidates', 'municipal_vacancy_candidates', 'municipal_vacancy_supply'))
      AND p.prosrc ~ 'applicant_offices|v_served'
  LOOP
    v_def := pg_get_functiondef(r.oid);
    v_def := regexp_replace(v_def,
      '\s+OR \(v_served AND (a\.id IS NOT NULL AND )?\(\s*a\.entered_by_office = v_town\s+OR a\.id IN \(SELECT o\.applicant_id FROM applicants\.applicant_offices o\s+WHERE o\.office_key = v_town\)\s*\)\)',
      '', 'g');
    v_def := regexp_replace(v_def, '\n\s*v_served BOOLEAN := [^;]*;', '', 'g');
    v_def := regexp_replace(v_def,
      '\s+OR a\.entered_by_office = \( SELECT core\.current_municipality\(\) \)\s+OR a\.id IN \(SELECT o\.applicant_id FROM applicants\.applicant_offices o\s+WHERE o\.office_key = \( SELECT core\.current_municipality\(\) \)\)',
      '', 'g');
    IF v_def ~ 'v_served|applicant_offices|entered_by_office' THEN
      RAISE EXCEPTION '198: % was not in the expected form', r.name;
    END IF;
    EXECUTE v_def;
  END LOOP;

  -- The dashboard's referral counts: the ones waiting for this office
  SELECT pg_get_functiondef(p.oid) INTO v_def
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'esmdd' AND p.proname = 'municipal_peso_dashboard';
  IF v_def !~ 'x\.to_municipality' THEN
    IF v_def !~ 'WHERE core\.normalize_place\(x\.municipality\) = v_place' THEN
      RAISE EXCEPTION '198: esmdd.municipal_peso_dashboard was not in the expected form';
    END IF;
    EXECUTE replace(v_def, 'WHERE core.normalize_place(x.municipality) = v_place',
                    'WHERE x.kind = ''applicant'' AND core.normalize_place(x.to_municipality) = v_place');
  END IF;
END;
$$;


-- ─── 7. Grants ────────────────────────────────────────────────────────────────

REVOKE ALL ON FUNCTION
  esmdd.office_town_name(TEXT), esmdd.office_staff(TEXT), esmdd.program_office_label(UUID, TEXT),
  esmdd.stamp_program_office(), esmdd.guard_applicant_delete(), esmdd.sync_referred_program(),
  esmdd.referral_is_mine_to_review(TEXT), esmdd.guard_peso_endorsement(), esmdd.notify_peso_endorsement(),
  system.notify_gip_accomplishment()
FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION
  esmdd.office_label(TEXT), esmdd.listed_program(TEXT), esmdd.referral_towns(),
  esmdd.applicant_program_offices(UUID), esmdd.refer_applicant(UUID, TEXT, BOOLEAN, TEXT),
  esmdd.peso_referrals_page(BOOLEAN, TEXT, TEXT, INT, INT), esmdd.apply_to_gip(), esmdd.apply_to_tupad(),
  esmdd.gip_yearly_demographics()
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION
  esmdd.office_label(TEXT), esmdd.listed_program(TEXT), esmdd.referral_towns(),
  esmdd.applicant_program_offices(UUID), esmdd.refer_applicant(UUID, TEXT, BOOLEAN, TEXT),
  esmdd.peso_referrals_page(BOOLEAN, TEXT, TEXT, INT, INT), esmdd.apply_to_gip(), esmdd.apply_to_tupad(),
  esmdd.gip_yearly_demographics()
TO authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';
