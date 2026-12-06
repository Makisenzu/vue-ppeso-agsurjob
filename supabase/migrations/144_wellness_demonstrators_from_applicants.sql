-- ════════════════════════════════════════════════════════════════════════════
-- 144 · Free Wellness Services: demonstrators come from the Entry of Applicants
-- ════════════════════════════════════════════════════════════════════════════
-- A demonstrator submits an NSRP, so they are registered in applicants.applicants (Entry of Applicants) first.
-- A demonstrator record now points to that applicant; PESO only adds their category, remarks and status.
--
--   wellness_demonstrators.applicant_id → applicants.applicants (one demonstrator record per applicant)
--   full_name / contact_number: copied from the applicant (name parts, first contact number) and kept in
--     sync when the applicant's record changes, so the services' demonstrator lists read them as before.
--
-- Rules (trg_wellness_demonstrator_applicant):
--   - a new demonstrator needs an applicant; the applicant of a demonstrator can't change afterwards
--   - an applicant who is a demonstrator can't be deleted (ON DELETE RESTRICT)
-- Demonstrators typed in before this migration (no applicant) stay as they are and can still be edited.
--
-- Depends on 140. Safe to re-run. After applying, re-run `npm run types:gen`.

BEGIN;

ALTER TABLE esmdd.wellness_demonstrators
  ADD COLUMN IF NOT EXISTS applicant_id UUID REFERENCES applicants.applicants (id) ON DELETE RESTRICT;

CREATE UNIQUE INDEX IF NOT EXISTS uq_wellness_demonstrators_applicant
  ON esmdd.wellness_demonstrators (applicant_id)
  WHERE applicant_id IS NOT NULL;

COMMENT ON COLUMN esmdd.wellness_demonstrators.applicant_id IS
  'The demonstrator''s NSRP record (Entry of Applicants). full_name and contact_number are copied from it.';


-- ─── Name and contact number from the applicant ─────────────────────────────

CREATE OR REPLACE FUNCTION esmdd.wellness_applicant_name(p_first TEXT, p_middle TEXT, p_surname TEXT, p_suffix TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT left(concat_ws(' ', nullif(btrim(p_first), ''), nullif(btrim(p_middle), ''), nullif(btrim(p_surname), ''), nullif(btrim(p_suffix), '')), 120)
$$;

-- SECURITY DEFINER: reads the applicant whatever the caller's row access to applicants.applicants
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

  IF TG_OP = 'UPDATE' AND OLD.applicant_id IS NOT NULL AND NEW.applicant_id IS DISTINCT FROM OLD.applicant_id THEN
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

DROP TRIGGER IF EXISTS trg_wellness_demonstrator_applicant ON esmdd.wellness_demonstrators;
CREATE TRIGGER trg_wellness_demonstrator_applicant
  BEFORE INSERT OR UPDATE ON esmdd.wellness_demonstrators
  FOR EACH ROW EXECUTE FUNCTION esmdd.sync_wellness_demonstrator_applicant();

-- The applicant's name or number changes: their demonstrator record follows
CREATE OR REPLACE FUNCTION esmdd.sync_wellness_demonstrators_from_applicant()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE esmdd.wellness_demonstrators d
  SET full_name = coalesce(nullif(esmdd.wellness_applicant_name(NEW.first_name, NEW.middle_name, NEW.surname, NEW.suffix), ''), d.full_name),
      contact_number = left(nullif(btrim(NEW.contact_numbers[1]), ''), 30)
  WHERE d.applicant_id = NEW.id;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_applicants_wellness_demonstrator_sync ON applicants.applicants;
CREATE TRIGGER trg_applicants_wellness_demonstrator_sync
  AFTER UPDATE OF first_name, middle_name, surname, suffix, contact_numbers ON applicants.applicants
  FOR EACH ROW EXECUTE FUNCTION esmdd.sync_wellness_demonstrators_from_applicant();

REVOKE ALL ON FUNCTION esmdd.sync_wellness_demonstrator_applicant() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION esmdd.sync_wellness_demonstrators_from_applicant() FROM PUBLIC, anon;

COMMIT;
