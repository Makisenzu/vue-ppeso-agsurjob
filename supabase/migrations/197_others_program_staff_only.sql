-- =============================================================================
-- 197 · Only Provincial and Municipal PESO can enter "Others" as a referred program
--
-- The applicant's own forms and the registration links never offered it, but an applicant may update their own
-- record (027), so the database refuses it too. Only adding it is checked: an applicant whose record already
-- has "Others" from PESO can still save the rest of their profile.
-- auth.uid() is null in the Supabase console and for the service role, which stay allowed.
-- =============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION applicants.guard_others_program()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM unnest(NEW.referred_programs) p WHERE upper(btrim(p)) = 'OTHERS') THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF EXISTS (SELECT 1 FROM unnest(OLD.referred_programs) p WHERE upper(btrim(p)) = 'OTHERS') THEN
      RETURN NEW;
    END IF;
  END IF;
  IF auth.uid() IS NOT NULL AND NOT core.has_role('provincial_peso', 'municipal_peso') THEN
    RAISE EXCEPTION 'Only a PESO office can enter "Others" as a referred program.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION applicants.guard_others_program() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_applicants_guard_others_program ON applicants.applicants;
CREATE TRIGGER trg_applicants_guard_others_program
  BEFORE INSERT OR UPDATE OF referred_programs ON applicants.applicants
  FOR EACH ROW
  EXECUTE FUNCTION applicants.guard_others_program();

COMMIT;
