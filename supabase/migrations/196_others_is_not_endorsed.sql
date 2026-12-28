-- =============================================================================
-- 196 · "Others" is not endorsed to Provincial PESO
--
-- "Others" in referred_programs marks a jobseeker who only filled in the NSRP form (for skill tagging), with
-- no program. Without this, each one a Municipal PESO registers would create a pending endorsement.
-- Same function as 171 with that one condition added.
-- =============================================================================

BEGIN;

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
      AND upper(btrim(p)) <> 'OTHERS'  -- not a program (196)
      AND (
        -- Not this office's own entry: its GIP / SPES / TUPAD referral is endorsed too (171)
        NEW.entered_by_office IS DISTINCT FROM core.current_municipality()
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

COMMIT;
