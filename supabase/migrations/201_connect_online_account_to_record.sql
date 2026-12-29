-- =============================================================================
-- 201 · Connect an online account to the record an office already has
--
-- Someone a PESO office registered may later sign up online, which makes a second record. The account is never
-- connected on its own: a name and birthdate are not proof of who someone is. Provincial PESO is notified, checks
-- their ID, then connects:
--   · the office's record stays, with its programs and referrals, and gets the account
--   · its blank fields are filled in from the online record
--   · what the online record has (applications, trainings, hires) moves to it; when both are in the same program,
--     job or activity, the office's record keeps its own
--   · the online record is deleted
--
-- Run after 200. Safe to run again.
-- =============================================================================

BEGIN;

-- ─── 1. Finding the other record ───────────────────────────────────────────────

-- Same rule as guard_one_record_per_person (199)
CREATE OR REPLACE FUNCTION applicants.is_same_person(a applicants.applicants, b applicants.applicants)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT a.date_of_birth = b.date_of_birth
     AND applicants.registry_name_key(a.surname) = applicants.registry_name_key(b.surname)
     AND applicants.registry_name_key(a.first_name) = applicants.registry_name_key(b.first_name)
     AND (applicants.registry_name_key(a.middle_name) = applicants.registry_name_key(b.middle_name)
          OR applicants.registry_name_key(a.middle_name) = ''
          OR applicants.registry_name_key(b.middle_name) = '');
$$;
REVOKE ALL ON FUNCTION applicants.is_same_person(applicants.applicants, applicants.applicants) FROM PUBLIC, anon, authenticated;

-- The office that registered a jobseeker
CREATE OR REPLACE FUNCTION applicants.registered_by_label(a applicants.applicants)
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT esmdd.office_label(CASE WHEN a.entered_by = 'municipal_peso'
    THEN coalesce(esmdd.office_town_name(a.entered_by_office), initcap(a.entered_by_office)) END);
$$;
REVOKE ALL ON FUNCTION applicants.registered_by_label(applicants.applicants) FROM PUBLIC, anon, authenticated;

-- For the record page of Provincial PESO: from either record, the pairs that may be one person
CREATE OR REPLACE FUNCTION applicants.account_matches(p_applicant_id UUID)
RETURNS TABLE (online_id UUID, record_id UUID, other_name TEXT, date_of_birth DATE, registered_by TEXT, account_verified BOOLEAN)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE WHEN me.profile_id IS NOT NULL THEN me.id ELSE o.id END,
         CASE WHEN me.profile_id IS NOT NULL THEN o.id ELSE me.id END,
         concat_ws(' ', nullif(btrim(o.first_name), ''), nullif(btrim(o.middle_name), ''), nullif(btrim(o.surname), ''), nullif(btrim(o.suffix), '')),
         o.date_of_birth,
         CASE WHEN me.profile_id IS NOT NULL THEN applicants.registered_by_label(o) ELSE applicants.registered_by_label(me) END,
         EXISTS (SELECT 1 FROM core.profiles p WHERE p.id = coalesce(me.profile_id, o.profile_id) AND p.status::TEXT = 'approved')
  FROM applicants.applicants me
  JOIN applicants.applicants o ON o.date_of_birth = me.date_of_birth AND o.id <> me.id
  WHERE me.id = p_applicant_id
    AND core.has_role('provincial_peso', 'admin')
    AND (me.profile_id IS NULL) <> (o.profile_id IS NULL)
    AND CASE WHEN me.profile_id IS NOT NULL THEN me.entered_by ELSE o.entered_by END = 'applicant'
    AND applicants.is_same_person(me, o)
  LIMIT 5;
$$;
REVOKE ALL ON FUNCTION applicants.account_matches(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION applicants.account_matches(UUID) TO authenticated;

-- Tells Provincial PESO when someone already registered signs up online
CREATE OR REPLACE FUNCTION applicants.notify_account_match()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_office TEXT;
  v_staff UUID;
BEGIN
  SELECT applicants.registered_by_label(a) INTO v_office
  FROM applicants.applicants a
  WHERE a.date_of_birth = NEW.date_of_birth
    AND a.id <> NEW.id
    AND a.profile_id IS NULL
    AND applicants.is_same_person(a, NEW)
  LIMIT 1;
  IF FOUND THEN
    FOR v_staff IN SELECT esmdd.office_staff(NULL) LOOP
      PERFORM system.notify(
        v_staff,
        'application_status',
        'Already registered',
        format('%s %s signed up online but was already registered by %s. Check their ID, then connect the account on their record.',
               NEW.first_name, NEW.surname, v_office)
      );
    END LOOP;
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION applicants.notify_account_match() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_applicants_notify_account_match ON applicants.applicants;
CREATE TRIGGER trg_applicants_notify_account_match
AFTER INSERT ON applicants.applicants
FOR EACH ROW WHEN (NEW.profile_id IS NOT NULL AND NEW.entered_by = 'applicant')
EXECUTE FUNCTION applicants.notify_account_match();


-- ─── 2. These keep whose row it is, except while an account is being connected ─
-- Same as 089, 200 and 144 otherwise.

CREATE OR REPLACE FUNCTION esmdd.guard_job_vacancy_application_review()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_last UUID;
BEGIN
  NEW.job_vacancy_id := OLD.job_vacancy_id;
  IF coalesce(current_setting('applicants.connecting_account', true), '') <> '1' THEN
    NEW.applicant_id := OLD.applicant_id;
  END IF;
  NEW.created_at := OLD.created_at;

  IF NEW.stage_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM esmdd.job_vacancy_stages s WHERE s.id = NEW.stage_id AND s.job_vacancy_id = NEW.job_vacancy_id
  ) THEN
    RAISE EXCEPTION 'That hiring step is not part of this vacancy' USING ERRCODE = '22023';
  END IF;

  IF NEW.stage = 'rejected' THEN
    NEW.status_remarks := nullif(btrim(NEW.status_remarks), '');
    RETURN NEW;
  END IF;

  NEW.status_remarks := NULL;
  IF NEW.stage_id IS NULL THEN
    NEW.stage := 'applied';
  ELSE
    SELECT s.id INTO v_last
    FROM esmdd.job_vacancy_stages s
    WHERE s.job_vacancy_id = NEW.job_vacancy_id
    ORDER BY s.sort_order DESC, s.created_at DESC
    LIMIT 1;
    NEW.stage := CASE WHEN NEW.stage_id = v_last THEN 'hired' ELSE 'in_progress' END;
  END IF;
  RETURN NEW;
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
  IF coalesce(current_setting('applicants.connecting_account', true), '') <> '1' THEN
    NEW.applicant_id := OLD.applicant_id;
  END IF;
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

CREATE OR REPLACE FUNCTION esmdd.sync_wellness_demonstrator_applicant()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_name TEXT;
  v_contact TEXT;
BEGIN
  IF TG_OP = 'INSERT' AND NEW.applicant_id IS NULL THEN
    RAISE EXCEPTION 'Pick the demonstrator from the Entry of Applicants.' USING ERRCODE = '23502';
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.applicant_id IS NOT NULL AND NEW.applicant_id IS DISTINCT FROM OLD.applicant_id
     AND coalesce(current_setting('applicants.connecting_account', true), '') <> '1' THEN
    RAISE EXCEPTION 'A demonstrator''s applicant can''t change. Add the other applicant as a new demonstrator.' USING ERRCODE = '23514';
  END IF;

  IF NEW.applicant_id IS NOT NULL THEN
    SELECT esmdd.wellness_applicant_name(a.first_name, a.middle_name, a.surname, a.suffix),
           left(nullif(btrim(a.contact_numbers[1]), ''), 30)
    INTO v_name, v_contact
    FROM applicants.applicants a
    WHERE a.id = NEW.applicant_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'That applicant was not found in the Entry of Applicants.' USING ERRCODE = '23503';
    END IF;

    NEW.full_name := coalesce(nullif(v_name, ''), NEW.full_name);
    NEW.contact_number := v_contact;
  END IF;

  RETURN NEW;
END;
$$;


-- ─── 3. Connect ────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION applicants.connect_account(p_online_id UUID, p_record_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_online applicants.applicants%ROWTYPE;
  v_record applicants.applicants%ROWTYPE;
  v_fill applicants.applicants%ROWTYPE;
  v_program TEXT;
  v_table TEXT;
  v_row TID;
BEGIN
  IF NOT core.has_role('provincial_peso', 'admin') THEN
    RAISE EXCEPTION 'Only Provincial PESO can connect an account.' USING ERRCODE = '42501';
  END IF;

  -- Always in the same order, so two staff doing this at once can't block each other
  PERFORM 1 FROM applicants.applicants a WHERE a.id IN (p_online_id, p_record_id) ORDER BY a.id FOR UPDATE;
  SELECT * INTO v_online FROM applicants.applicants a WHERE a.id = p_online_id;
  SELECT * INTO v_record FROM applicants.applicants a WHERE a.id = p_record_id;
  IF v_online.id IS NULL OR v_record.id IS NULL THEN
    RAISE EXCEPTION 'One of the records was not found. Refresh the page.' USING ERRCODE = 'P0002';
  END IF;
  IF v_online.profile_id IS NULL OR v_online.entered_by <> 'applicant' OR v_record.profile_id IS NOT NULL THEN
    RAISE EXCEPTION 'This record already has an account, or the other one has none.' USING ERRCODE = '22023';
  END IF;
  IF NOT coalesce(applicants.is_same_person(v_online, v_record), false) THEN
    RAISE EXCEPTION 'The name and birthdate of the two records don''t match.' USING ERRCODE = '22023';
  END IF;

  PERFORM set_config('applicants.connecting_account', '1', true);

  -- Programs: one application each. Refused when both exist and the online one is already deployed
  FOREACH v_program IN ARRAY ARRAY['GIP', 'SPES', 'TUPAD'] LOOP
    IF esmdd.program_office_label(p_online_id, v_program) IS NOT NULL
       AND esmdd.program_office_label(p_record_id, v_program) IS NOT NULL THEN
      PERFORM esmdd.assert_application_can_move(p_online_id, v_program);
      CASE v_program
        WHEN 'GIP' THEN DELETE FROM esmdd.gip_applicants WHERE applicant_id IN (p_online_id, v_online.profile_id);
        WHEN 'TUPAD' THEN DELETE FROM esmdd.tupad_applicants WHERE applicant_id = p_online_id;
        WHEN 'SPES' THEN DELETE FROM applicants.spes_form
          WHERE applicant_id = p_online_id OR (applicant_id IS NULL AND profile_id = v_online.profile_id);
      END CASE;
    END IF;
  END LOOP;
  UPDATE esmdd.gip_applicants SET applicant_id = p_record_id WHERE applicant_id IN (p_online_id, v_online.profile_id);
  UPDATE esmdd.tupad_applicants SET applicant_id = p_record_id WHERE applicant_id = p_online_id;
  UPDATE applicants.spes_form SET applicant_id = p_record_id
  WHERE applicant_id = p_online_id OR (applicant_id IS NULL AND profile_id = v_online.profile_id);
  UPDATE applicants.spes_form SET profile_id = v_online.profile_id WHERE applicant_id = p_record_id AND profile_id IS NULL;

  -- Everything else that points at the online record (gip_accomplishments read it from the GIP application)
  FOREACH v_table IN ARRAY ARRAY[
    'esmdd.gip_accomplishments', 'esmdd.job_fair_applicants', 'esmdd.hots', 'esmdd.job_vacancy_applications',
    'esmdd.job_vacancy_application_shortlists', 'esmdd.skills_training_participants', 'esmdd.wellness_demonstrators',
    'esmdd.peso_endorsements', 'applicants.registration_link_submissions', 'applicants.applicant_offices'
  ] LOOP
    FOR v_row IN EXECUTE format('SELECT ctid FROM %s WHERE applicant_id = $1', v_table) USING p_online_id LOOP
      BEGIN
        EXECUTE format('UPDATE %s SET applicant_id = $1 WHERE ctid = $2', v_table) USING p_record_id, v_row;
      EXCEPTION WHEN unique_violation THEN
        -- The office's record is already in it
        EXECUTE format('DELETE FROM %s WHERE ctid = $1', v_table) USING v_row;
      END;
    END LOOP;
  END LOOP;

  -- Read again: moving the rows above may have changed its programs
  SELECT * INTO v_online FROM applicants.applicants a WHERE a.id = p_online_id;
  DELETE FROM applicants.applicants WHERE id = p_online_id;

  -- Blank fields of the office's record come from the online one
  SELECT * INTO v_fill FROM jsonb_populate_record(
    v_online,
    (SELECT coalesce(jsonb_object_agg(f.key, f.value), '{}')
     FROM jsonb_each(to_jsonb(v_record)) f
     WHERE f.value NOT IN ('null'::JSONB, '""'::JSONB, '[]'::JSONB, '{}'::JSONB))
  );
  UPDATE applicants.applicants r
  SET profile_id = v_online.profile_id,
      middle_name = v_fill.middle_name,
      suffix = v_fill.suffix,
      sex = v_fill.sex,
      civil_status = v_fill.civil_status,
      religion = v_fill.religion,
      tin = v_fill.tin,
      height_ft = v_fill.height_ft,
      email = v_fill.email,
      contact_numbers = v_fill.contact_numbers,
      educational_background = v_fill.educational_background,
      vocational_trainings = v_fill.vocational_trainings,
      eligibilities = v_fill.eligibilities,
      work_experiences = v_fill.work_experiences,
      language_proficiencies = v_fill.language_proficiencies,
      other_skills = v_fill.other_skills,
      other_skills_specified = v_fill.other_skills_specified,
      preferred_occupations = v_fill.preferred_occupations,
      preferred_local_locations = v_fill.preferred_local_locations,
      preferred_overseas_locations = v_fill.preferred_overseas_locations,
      job_type_preference = v_fill.job_type_preference,
      documents_submitted = v_fill.documents_submitted,
      referred_programs = ARRAY(
        SELECT p FROM (
          SELECT DISTINCT ON (lower(btrim(u.p))) u.p, u.n
          FROM unnest(coalesce(v_record.referred_programs, '{}') || coalesce(v_online.referred_programs, '{}')) WITH ORDINALITY u(p, n)
          ORDER BY lower(btrim(u.p)), u.n
        ) x ORDER BY x.n)
  WHERE r.id = p_record_id;

  PERFORM set_config('applicants.connecting_account', '', true);
END;
$$;
REVOKE ALL ON FUNCTION applicants.connect_account(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION applicants.connect_account(UUID, UUID) TO authenticated;

COMMIT;
