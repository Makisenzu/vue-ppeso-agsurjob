-- =============================================================================
-- 200 · Applications belong to the office the jobseeker went to; Provincial PESO sees them all
--
--   How they registered               | Registry record seen by                | GIP / SPES / TUPAD handled by
--   Online, by themselves             | Provincial PESO, their town            | Provincial PESO, until it refers them
--   Walk-in or link of a town's PESO  | Provincial PESO, that town, their town | that town, wherever they live
--   Walk-in or link of Provincial PESO| Provincial PESO, their town            | the office that adds them
--
-- Replaces the residents-only rule of 198: a Municipal PESO may refer someone from another town, or handle the
-- application itself. New: Provincial PESO refers a jobseeker to the town they live in. When the other office
-- accepts, an application that the sender already has moves with its documents.
-- esmdd.program_applications_page lists every office's applications for Provincial PESO (view only).
--
-- Run after 199. Safe to run again.
-- =============================================================================

BEGIN;

-- ─── 1. Moving an application to another office ───────────────────────────────

-- Refused once the jobseeker is deployed or enrolled: the records of that office hang on it
CREATE OR REPLACE FUNCTION esmdd.assert_application_can_move(p_applicant_id UUID, p_program TEXT)
RETURNS VOID
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_profile UUID;
  v_program TEXT := esmdd.listed_program(p_program);
  v_started BOOLEAN := false;
BEGIN
  SELECT a.profile_id INTO v_profile FROM applicants.applicants a WHERE a.id = p_applicant_id;
  IF v_program = 'GIP' THEN
    v_started := EXISTS (SELECT 1 FROM esmdd.gips x JOIN esmdd.gip_applicants g ON g.id = x.application_id
                         WHERE g.applicant_id IN (p_applicant_id, v_profile));
  ELSIF v_program = 'TUPAD' THEN
    v_started := EXISTS (SELECT 1 FROM esmdd.tupad x JOIN esmdd.tupad_applicants t ON t.id = x.tupad_applicant_id
                         WHERE t.applicant_id = p_applicant_id);
  ELSIF v_program = 'SPES' THEN
    v_started := EXISTS (SELECT 1 FROM esmdd.spes x JOIN applicants.spes_form f ON f.id = x.application_id
                         WHERE f.applicant_id = p_applicant_id OR (f.applicant_id IS NULL AND f.profile_id = v_profile));
  END IF;
  IF v_started THEN
    RAISE EXCEPTION 'Already working under %, so the application can''t move to another office.', v_program
      USING ERRCODE = '22023';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION esmdd.move_program_application(p_applicant_id UUID, p_program TEXT, p_to TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_profile UUID;
BEGIN
  PERFORM esmdd.assert_application_can_move(p_applicant_id, p_program);
  SELECT a.profile_id INTO v_profile FROM applicants.applicants a WHERE a.id = p_applicant_id;
  -- Read by stamp_program_office, which otherwise keeps the office as it was
  PERFORM set_config('esmdd.moving_application', '1', true);
  CASE esmdd.listed_program(p_program)
    WHEN 'GIP' THEN
      UPDATE esmdd.gip_applicants SET office_municipality = p_to WHERE applicant_id IN (p_applicant_id, v_profile);
    WHEN 'TUPAD' THEN
      UPDATE esmdd.tupad_applicants SET office_municipality = p_to WHERE applicant_id = p_applicant_id;
    WHEN 'SPES' THEN
      UPDATE applicants.spes_form SET office_municipality = p_to
      WHERE applicant_id = p_applicant_id OR (applicant_id IS NULL AND profile_id = v_profile);
  END CASE;
  PERFORM set_config('esmdd.moving_application', '', true);
END;
$$;

REVOKE ALL ON FUNCTION esmdd.assert_application_can_move(UUID, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION esmdd.move_program_application(UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated;

COMMENT ON COLUMN esmdd.gip_applicants.office_municipality IS
  'Town whose Municipal PESO handles this application; NULL = Provincial PESO. Set on insert; moves only with an accepted referral (200).';
COMMENT ON COLUMN esmdd.tupad_applicants.office_municipality IS
  'Town whose Municipal PESO handles this application; NULL = Provincial PESO. Set on insert; moves only with an accepted referral (200).';


-- ─── 2. Which office handles a new application ─────────────────────────────────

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
  v_town TEXT;
  v_other TEXT;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    -- Scripts and the service role may correct it
    IF auth.uid() IS NOT NULL AND coalesce(current_setting('esmdd.moving_application', true), '') <> '1' THEN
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
    -- The office the jobseeker went to handles the application, wherever they live
    IF v_has_record THEN
      IF NOT applicants.applicant_in_my_municipality(v_applicant.id) THEN
        RAISE EXCEPTION 'You can only add jobseekers your office serves.' USING ERRCODE = '42501';
      END IF;
      -- Online sign-ups are Provincial PESO's until it refers them to the town
      IF v_applicant.entered_by = 'applicant' AND NOT EXISTS (
        SELECT 1 FROM esmdd.peso_endorsements e
        WHERE e.applicant_id = v_applicant.id
          AND e.municipality IS NULL
          AND e.status IN ('pending', 'accepted')
          AND core.normalize_place(e.to_municipality) = core.current_municipality()
      ) THEN
        RAISE EXCEPTION 'This jobseeker signed up online. Provincial PESO handles their programs until it refers them to you.'
          USING ERRCODE = '42501';
      END IF;
    END IF;
    NEW.office_municipality := v_town;
  ELSIF core.has_role('applicant') THEN
    -- Their own application: the Municipal PESO that entered them, else Provincial PESO
    NEW.office_municipality := CASE
      WHEN v_has_record AND v_applicant.entered_by = 'municipal_peso'
      THEN coalesce(esmdd.office_town_name(v_applicant.entered_by_office), initcap(v_applicant.entered_by_office))
    END;
  ELSIF auth.uid() IS NOT NULL THEN
    NEW.office_municipality := NULL;
  END IF;
  RETURN NEW;
END;
$$;


-- ─── 3. Provincial PESO refers too ─────────────────────────────────────────────

ALTER TABLE esmdd.peso_endorsements ALTER COLUMN municipality DROP NOT NULL;
COMMENT ON COLUMN esmdd.peso_endorsements.municipality IS 'The Municipal PESO that sent it; NULL = Provincial PESO (200).';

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
  v_online BOOLEAN := false;
BEGIN
  NEW.updated_at := now();
  NEW.program := btrim(NEW.program);
  NEW.notes := nullif(btrim(NEW.notes), '');
  NEW.remarks := nullif(btrim(NEW.remarks), '');
  NEW.to_municipality := nullif(btrim(NEW.to_municipality), '');

  IF TG_OP = 'INSERT' THEN
    IF NEW.kind = 'applicant' THEN
      SELECT applicants.applicant_municipality(a.address), a.entered_by = 'applicant' INTO v_place, v_online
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
    IF NEW.kind = 'applicant' AND core.has_role('provincial_peso') THEN
      -- From Provincial PESO to the town the jobseeker lives in
      NEW.municipality := NULL;
      NEW.endorsed_by := auth.uid();
      NEW.status := 'pending';
      NEW.remarks := NULL;
      NEW.reviewed_by := NULL;
      NEW.reviewed_at := NULL;
      IF NEW.to_municipality IS NULL THEN
        RAISE EXCEPTION 'Pick the town the jobseeker lives in.' USING ERRCODE = '22023';
      END IF;
    ELSE
      NEW.municipality := coalesce(nullif(btrim(NEW.municipality), ''), v_place, 'Unknown');
    END IF;

    IF NEW.kind = 'applicant' THEN
      IF NEW.to_municipality IS NOT NULL THEN
        IF v_online AND NEW.municipality IS NOT NULL THEN
          RAISE EXCEPTION 'This jobseeker signed up online. Refer them to Provincial PESO.' USING ERRCODE = '22023';
        END IF;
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
      IF v_office = esmdd.office_label(NEW.municipality) THEN
        -- The sender's own application moves when the other office accepts
        PERFORM esmdd.assert_application_can_move(NEW.applicant_id, NEW.program);
      ELSIF v_office IS NOT NULL THEN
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
        IF v_office = esmdd.office_label(NEW.municipality) THEN
          PERFORM esmdd.move_program_application(NEW.applicant_id, NEW.program, NEW.to_municipality);
          v_office := esmdd.office_label(NEW.to_municipality);
        END IF;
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
          THEN format('%s referred %s to you for %s.', esmdd.office_label(NEW.municipality), v_subject, NEW.program)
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

-- By default a Municipal PESO sends to the jobseeker's own town when it isn't the caller's and has an account, else
-- to Provincial PESO. Provincial PESO always sends to the jobseeker's own town.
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
  IF NOT core.has_role('provincial_peso') AND (NOT core.has_role('municipal_peso') OR core.current_municipality() IS NULL) THEN
    RAISE EXCEPTION 'Only a PESO office can refer a jobseeker.' USING ERRCODE = '42501';
  END IF;

  SELECT a.municipality_key INTO v_home FROM applicants.applicants a WHERE a.id = p_applicant_id;
  IF core.has_role('provincial_peso') THEN
    v_to := esmdd.office_town_name(v_home);
    IF v_to IS NULL THEN
      RAISE EXCEPTION 'The town this jobseeker lives in has no PESO account yet.' USING ERRCODE = '22023';
    END IF;
  ELSIF NOT coalesce(p_to_provincial, false) AND v_home IS DISTINCT FROM core.current_municipality() THEN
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

-- Provincial PESO can take back what it sent, while it waits
DROP POLICY IF EXISTS provincial_peso_delete_sent ON esmdd.peso_endorsements;
CREATE POLICY provincial_peso_delete_sent ON esmdd.peso_endorsements
FOR DELETE TO authenticated
USING (( SELECT core.has_role('provincial_peso') ) AND kind = 'applicant' AND municipality IS NULL AND status = 'pending');

-- p_view: 'received', 'sent', or 'towns' (Provincial PESO: between two towns)
DROP FUNCTION IF EXISTS esmdd.peso_referrals_page(BOOLEAN, TEXT, TEXT, INT, INT);
CREATE OR REPLACE FUNCTION esmdd.peso_referrals_page(
  p_view TEXT DEFAULT 'received',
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
        WHEN ( SELECT core.has_role('municipal_peso') ) THEN
          core.normalize_place(CASE WHEN p_view = 'sent' THEN e.municipality ELSE e.to_municipality END) = ( SELECT core.current_municipality() )
        WHEN p_view = 'sent' THEN e.municipality IS NULL
        WHEN p_view = 'towns' THEN e.municipality IS NOT NULL AND e.to_municipality IS NOT NULL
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

REVOKE ALL ON FUNCTION esmdd.peso_referrals_page(TEXT, TEXT, TEXT, INT, INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION esmdd.peso_referrals_page(TEXT, TEXT, TEXT, INT, INT) TO authenticated;


-- ─── 4. Every office's applications, for Provincial PESO ───────────────────────
-- SECURITY DEFINER with its own role check: the tables' policies stay per office, so the program pages, their
-- counts and the hiring steps of Provincial PESO still work on its own applications only.
-- p_office: NULL = all, 'PROVINCIAL', or a town.

CREATE OR REPLACE FUNCTION esmdd.program_applications_page(
  p_program TEXT DEFAULT NULL,
  p_office TEXT DEFAULT NULL,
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
  office TEXT,
  status TEXT,
  applied_at TIMESTAMPTZ,
  total_count BIGINT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH apps AS (
    SELECT g.id, 'GIP' AS program, coalesce(a.id, b.id) AS applicant_id,
           coalesce(a.surname, b.surname) AS surname, coalesce(a.first_name, b.first_name) AS first_name,
           coalesce(a.address, b.address) AS address, NULL::TEXT AS form_town,
           g.office_municipality, g.status::TEXT AS status, g.created_at::TIMESTAMPTZ AS applied_at
    FROM esmdd.gip_applicants g
    LEFT JOIN applicants.applicants a ON a.id = g.applicant_id
    -- Old GIP rows hold the account id
    LEFT JOIN applicants.applicants b ON a.id IS NULL AND b.profile_id = g.applicant_id
    WHERE p_program IS NULL OR p_program = 'GIP'
    UNION ALL
    SELECT t.id, 'TUPAD', a.id, a.surname, a.first_name, a.address, NULL,
           t.office_municipality, t.status::TEXT, t.created_at::TIMESTAMPTZ
    FROM esmdd.tupad_applicants t
    JOIN applicants.applicants a ON a.id = t.applicant_id
    WHERE p_program IS NULL OR p_program = 'TUPAD'
    UNION ALL
    -- A walk-in SPES form need not be in the registry
    SELECT f.id, 'SPES', f.applicant_id, f.surname, f.first_name, NULL, f.municipality,
           f.office_municipality, f.status::TEXT, coalesce(f.applied_at, f.created_at)::TIMESTAMPTZ
    FROM applicants.spes_form f
    WHERE p_program IS NULL OR p_program = 'SPES'
  ), page AS (
    SELECT x.*, count(*) OVER () AS total
    FROM apps x
    WHERE ( SELECT core.has_role('provincial_peso', 'admin') )
      AND (p_office IS NULL
           OR (p_office = 'PROVINCIAL' AND x.office_municipality IS NULL)
           OR core.normalize_place(x.office_municipality) = core.normalize_place(p_office))
      AND (nullif(btrim(coalesce(p_search, '')), '') IS NULL
           OR concat_ws(' ', x.first_name, x.surname, x.first_name) ILIKE '%' || btrim(p_search) || '%')
    ORDER BY x.applied_at DESC NULLS LAST, x.id
    LIMIT least(greatest(coalesce(p_limit, 10), 1), 100)
    OFFSET greatest(coalesce(p_offset, 0), 0)
  )
  SELECT p.id, p.program, p.applicant_id,
         concat_ws(', ', nullif(upper(btrim(p.surname)), ''), nullif(btrim(p.first_name), '')),
         coalesce(nullif(btrim(p.form_town), ''), nullif(applicants.applicant_municipality(p.address), 'Agusan del Sur'))::TEXT,
         esmdd.office_label(p.office_municipality), coalesce(nullif(btrim(p.status), ''), 'Pending'), p.applied_at, p.total
  FROM page p
  ORDER BY p.applied_at DESC NULLS LAST, p.id;
$$;

REVOKE ALL ON FUNCTION esmdd.program_applications_page(TEXT, TEXT, TEXT, INT, INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION esmdd.program_applications_page(TEXT, TEXT, TEXT, INT, INT) TO authenticated;

COMMIT;
