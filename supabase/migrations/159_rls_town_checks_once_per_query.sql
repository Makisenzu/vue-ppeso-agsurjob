-- ════════════════════════════════════════════════════════════════════════════
-- 159 · Town checks in RLS: look up the signed-in office once per query, not once per row
-- ════════════════════════════════════════════════════════════════════════════
-- Municipal PESO policies asked "is this row in my town?" through helpers that read the caller's profile
-- (core.current_municipality / core.has_role) and re-parsed the row's address JSON for EVERY row scanned:
--
--   applicants.applicants        applicants.in_my_municipality(address)   per row: JSON parse + profile read
--   job_fairs, tupad_batch,      core.is_my_town(municipality)            per row: profile read
--     spes_town_slots
--   spes_form, gip_appointment_  esmdd.my_office_owns(office_municipality) per row: 2-3 profile reads
--     records, recruitment_activities, skills_trainings, wellness_services, wellness_demonstrators
--
-- Now:
--   1. applicants.municipality_key — the normalized town of the address, kept by a trigger and indexed.
--      Same value in_my_municipality() computed: core.normalize_place(applicants.applicant_municipality(address)).
--   2. Policies compare the row's town to `( SELECT core.current_municipality() )` / `( SELECT
--      core.current_office_key() )`: a sub-select runs once per statement (an InitPlan), not per row.
--   3. The applicant lookup helpers used by child-table policies read municipality_key instead of parsing
--      the address.
-- Who can see / change what is unchanged.
-- ════════════════════════════════════════════════════════════════════════════

-- ── 1. applicants.municipality_key ──────────────────────────────────────────────
ALTER TABLE applicants.applicants ADD COLUMN IF NOT EXISTS municipality_key TEXT;

COMMENT ON COLUMN applicants.applicants.municipality_key IS
  'core.normalize_place(applicants.applicant_municipality(address)), kept by trg_applicants_municipality_key (159). Read-only for the app.';

CREATE OR REPLACE FUNCTION applicants.set_municipality_key()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.municipality_key := core.normalize_place(applicants.applicant_municipality(NEW.address));
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION applicants.set_municipality_key() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_applicants_municipality_key ON applicants.applicants;
CREATE TRIGGER trg_applicants_municipality_key
  BEFORE INSERT OR UPDATE ON applicants.applicants
  FOR EACH ROW
  EXECUTE FUNCTION applicants.set_municipality_key();

-- Backfill without firing the audit / sync triggers (nothing a person changed)
ALTER TABLE applicants.applicants DISABLE TRIGGER USER;
UPDATE applicants.applicants
   SET municipality_key = core.normalize_place(applicants.applicant_municipality(address))
 WHERE municipality_key IS DISTINCT FROM core.normalize_place(applicants.applicant_municipality(address));
ALTER TABLE applicants.applicants ENABLE TRIGGER USER;

CREATE INDEX IF NOT EXISTS idx_applicants_municipality_key ON applicants.applicants (municipality_key);

-- ── 2a. applicants.applicants: Municipal PESO policies ───────────────────────────
ALTER POLICY municipal_peso_select ON applicants.applicants
  USING (
    ( SELECT core.has_role('municipal_peso') )
    AND municipality_key = ( SELECT core.current_municipality() )
  );

-- WITH CHECK sees the row after BEFORE triggers, so municipality_key is already set from the new address
ALTER POLICY municipal_peso_insert ON applicants.applicants
  WITH CHECK (
    ( SELECT core.has_role('municipal_peso') )
    AND municipality_key = ( SELECT core.current_municipality() )
  );

ALTER POLICY municipal_peso_update ON applicants.applicants
  USING (
    ( SELECT core.has_role('municipal_peso') )
    AND municipality_key = ( SELECT core.current_municipality() )
  )
  WITH CHECK (
    ( SELECT core.has_role('municipal_peso') )
    AND municipality_key = ( SELECT core.current_municipality() )
  );

-- ── 2b. The caller's office in one read ──────────────────────────────────────────
-- '#provincial' for Provincial PESO, the normalized town for a Municipal PESO, NULL for anyone else
-- (and for a Municipal PESO account without a town, which owns nothing — as before).
CREATE OR REPLACE FUNCTION core.current_office_key()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE p.role::TEXT
           WHEN 'provincial_peso' THEN '#provincial'
           WHEN 'municipal_peso' THEN core.normalize_place(p.geographic)
         END
  FROM core.profiles p
  WHERE p.id = auth.uid();
$$;

REVOKE ALL ON FUNCTION core.current_office_key() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.current_office_key() TO authenticated;

-- ── 2c. Rewrite the per-row calls inside existing policies ───────────────────────
--   esmdd.my_office_owns(col)  →  Provincial PESO owns rows with no town; a Municipal PESO its own town's
--   core.is_my_town(col)       →  the row's town is the caller's town
-- Same meaning as the two functions (both stay, for the SQL functions that call them).
DO $$
DECLARE
  r RECORD;
  v_using TEXT;
  v_check TEXT;
  owns_re CONSTANT TEXT := 'esmdd\.my_office_owns\(([a-z_]+)\)';
  owns_to CONSTANT TEXT := '(CASE WHEN (( SELECT core.current_office_key()) = ''#provincial'') THEN (\1 IS NULL) '
                        || 'ELSE COALESCE((core.normalize_place(\1) = ( SELECT core.current_office_key())), false) END)';
  town_re CONSTANT TEXT := 'core\.is_my_town\(([a-z_]+)\)';
  town_to CONSTANT TEXT := 'COALESCE((core.normalize_place(\1) = ( SELECT core.current_municipality())), false)';
BEGIN
  FOR r IN
    SELECT schemaname, tablename, policyname, qual, with_check
    FROM pg_policies
    WHERE schemaname IN ('applicants', 'esmdd')
      AND (coalesce(qual, '') || ' ' || coalesce(with_check, '')) ~ '(esmdd\.my_office_owns|core\.is_my_town)\([a-z_]+\)'
  LOOP
    v_using := regexp_replace(regexp_replace(r.qual, owns_re, owns_to, 'g'), town_re, town_to, 'g');
    v_check := regexp_replace(regexp_replace(r.with_check, owns_re, owns_to, 'g'), town_re, town_to, 'g');

    EXECUTE format(
      'ALTER POLICY %I ON %I.%I%s%s',
      r.policyname, r.schemaname, r.tablename,
      CASE WHEN v_using IS NOT NULL THEN ' USING (' || v_using || ')' ELSE '' END,
      CASE WHEN v_check IS NOT NULL THEN ' WITH CHECK (' || v_check || ')' ELSE '' END
    );
    RAISE NOTICE '159: rewrote %.% / %', r.schemaname, r.tablename, r.policyname;
  END LOOP;
END;
$$;

-- ── 3. Applicant lookup helpers (child-table policies): indexed town, no address parsing ──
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
      AND a.municipality_key = core.current_municipality()
  );
$$;

CREATE OR REPLACE FUNCTION applicants.profile_in_my_municipality(p_profile_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM applicants.applicants a
    WHERE a.profile_id = p_profile_id
      AND a.municipality_key = core.current_municipality()
  );
$$;

CREATE OR REPLACE FUNCTION applicants.applicant_entered_by_my_town(p_applicant_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM applicants.applicants a
    WHERE a.id = p_applicant_id
      AND a.entered_by = 'municipal_peso'
      AND a.municipality_key = core.current_municipality()
  );
$$;

-- One profile read instead of up to three; the id / profile_id lookups use their indexes (157)
CREATE OR REPLACE FUNCTION esmdd.my_office_owns_applicant(p_ref UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH me AS (SELECT core.current_office_key() AS office)
  SELECT CASE
    WHEN me.office = '#provincial' THEN NOT EXISTS (
      SELECT 1 FROM applicants.applicants a
      WHERE (a.id = p_ref OR a.profile_id = p_ref) AND a.entered_by = 'municipal_peso'
    )
    WHEN me.office IS NOT NULL THEN EXISTS (
      SELECT 1 FROM applicants.applicants a
      WHERE (a.id = p_ref OR a.profile_id = p_ref)
        AND a.entered_by = 'municipal_peso'
        AND a.municipality_key = me.office
    )
    ELSE false
  END
  FROM me;
$$;

ANALYZE applicants.applicants;
