-- =============================================================================
-- 199 · One registry record per jobseeker, and Provincial PESO sees every referral
--
-- 1. An office can't add a second record for someone already in the registry (same surname, first name and
--    birthdate; middle names must differ to be another person). Same rule as the partner API (178). The record
--    counts for the town in its address, whichever office entered it and whatever programs it has.
--    Online sign-ups are not blocked here: the account is created before the record.
--    Existing double records are left as they are.
-- 2. Provincial PESO also reads the referrals between two towns. It can't answer or change them.
--
-- Run after 198. Safe to run again.
-- =============================================================================

BEGIN;

-- ─── 1. One record per jobseeker ───────────────────────────────────────────────

CREATE OR REPLACE FUNCTION applicants.guard_one_record_per_person()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_surname TEXT := applicants.registry_name_key(NEW.surname);
  v_first   TEXT := applicants.registry_name_key(NEW.first_name);
  v_middle  TEXT := applicants.registry_name_key(NEW.middle_name);
  v_address JSONB;
BEGIN
  -- The jobseeker's own account
  IF NEW.profile_id IS NOT NULL AND NEW.profile_id = auth.uid() THEN
    RETURN NEW;
  END IF;
  IF NEW.date_of_birth IS NULL OR v_surname = '' OR v_first = '' THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE'
     AND NEW.date_of_birth = OLD.date_of_birth
     AND v_surname = applicants.registry_name_key(OLD.surname)
     AND v_first = applicants.registry_name_key(OLD.first_name)
     AND v_middle = applicants.registry_name_key(OLD.middle_name) THEN
    RETURN NEW;
  END IF;

  -- Two offices saving the same person at once: the second waits, then finds the first (same lock as 178)
  PERFORM pg_advisory_xact_lock(hashtextextended('applicant-register:' || NEW.date_of_birth || ':' || v_surname || ':' || v_first, 0));

  SELECT a.address INTO v_address
  FROM applicants.applicants a
  WHERE a.date_of_birth = NEW.date_of_birth
    AND a.id <> NEW.id
    AND applicants.registry_name_key(a.surname) = v_surname
    AND applicants.registry_name_key(a.first_name) = v_first
    AND (v_middle = '' OR applicants.registry_name_key(a.middle_name) IN ('', v_middle))
  LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'This applicant is already registered (%). Use the existing record.',
      applicants.applicant_municipality(v_address)
      USING ERRCODE = '23505';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION applicants.guard_one_record_per_person() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_applicants_one_record ON applicants.applicants;
CREATE TRIGGER trg_applicants_one_record
BEFORE INSERT OR UPDATE OF surname, first_name, middle_name, date_of_birth ON applicants.applicants
FOR EACH ROW EXECUTE FUNCTION applicants.guard_one_record_per_person();


-- ─── 2. Provincial PESO reads every referral ───────────────────────────────────

DROP POLICY IF EXISTS provincial_peso_select_all ON esmdd.peso_endorsements;
CREATE POLICY provincial_peso_select_all ON esmdd.peso_endorsements
FOR SELECT TO authenticated
USING (( SELECT core.has_role('provincial_peso') ));

-- As in 198; p_sent for Provincial PESO: the referrals between two towns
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
        WHEN ( SELECT core.has_role('municipal_peso') ) THEN
          core.normalize_place(CASE WHEN p_sent THEN e.municipality ELSE e.to_municipality END) = ( SELECT core.current_municipality() )
        WHEN p_sent THEN e.to_municipality IS NOT NULL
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

COMMIT;
