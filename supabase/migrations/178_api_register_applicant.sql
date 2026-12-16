-- ============================================================================
-- 178: One-call applicant registration for the public API
-- ============================================================================
-- POST /v1/applicants/register (public-api CUSTOM_ROUTES) adds one applicant unless the same person is already in
-- the registry, in a single database call. Partner systems (the attendance system's public jobseeker entry) used to
-- GET the applicants born that day and then POST the row: two API round trips, and two encoders saving the same
-- person at the same moment could both get in.
--
-- Same person: same date of birth, surname and first name, and the same middle name when both have one. Names are
-- compared by letters and digits only, ignoring case and accents ("DELA CRUZ" = "Dela Cruz" = "dela-cruz").
-- A transaction lock on that key makes concurrent saves of one person wait for each other.
--
-- Called by public-api with the service role (it checks the key's POST grant on applicants.applicants first).
-- Uses idx_applicants_date_of_birth (migration 177).
-- ============================================================================

/** Letters and digits only, lower case, accents dropped: the key two names are compared by */
CREATE OR REPLACE FUNCTION applicants.registry_name_key(p_value TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = ''
AS $$
  SELECT regexp_replace(lower(normalize(coalesce(p_value, ''), NFD)), '[^a-z0-9]', '', 'g')
$$;

/**
 * p_row: one applicants.applicants row as JSON (column names as keys). Returns {"status":"created","id":…} or
 * {"status":"duplicate"}. Unknown columns are refused; omitted columns get their defaults (entered_by:
 * 'provincial_peso' without a signed-in user, migration 147).
 */
CREATE OR REPLACE FUNCTION applicants.api_register_applicant(p_row JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_dob DATE;
  v_surname TEXT;
  v_first TEXT;
  v_middle TEXT;
  v_unknown TEXT;
  v_columns TEXT;
  v_id TEXT;
BEGIN
  IF p_row IS NULL OR jsonb_typeof(p_row) <> 'object' THEN
    RAISE EXCEPTION 'Send the applicant as one JSON object.' USING ERRCODE = '22023';
  END IF;

  BEGIN
    v_dob := (p_row ->> 'date_of_birth')::DATE;
  EXCEPTION WHEN others THEN
    RAISE EXCEPTION 'date_of_birth must be a date (YYYY-MM-DD).' USING ERRCODE = '22023';
  END;
  v_surname := applicants.registry_name_key(p_row ->> 'surname');
  v_first := applicants.registry_name_key(p_row ->> 'first_name');
  v_middle := applicants.registry_name_key(p_row ->> 'middle_name');
  IF v_dob IS NULL OR v_surname = '' OR v_first = '' THEN
    RAISE EXCEPTION 'surname, first_name and date_of_birth are required.' USING ERRCODE = '22023';
  END IF;

  SELECT string_agg(k, ', ' ORDER BY k) INTO v_unknown
  FROM jsonb_object_keys(p_row) AS k
  WHERE NOT EXISTS (
    SELECT 1 FROM information_schema.columns c
    WHERE c.table_schema = 'applicants' AND c.table_name = 'applicants' AND c.column_name = k
      AND c.is_generated = 'NEVER' AND c.is_identity = 'NO'
  );
  IF v_unknown IS NOT NULL THEN
    RAISE EXCEPTION 'Unknown or read-only column(s): %', v_unknown USING ERRCODE = '42703';
  END IF;

  -- Saves of the same person wait here for each other, so only the first gets in
  PERFORM pg_advisory_xact_lock(hashtextextended('applicant-register:' || v_dob || ':' || v_surname || ':' || v_first, 0));

  IF EXISTS (
    SELECT 1 FROM applicants.applicants a
    WHERE a.date_of_birth = v_dob
      AND applicants.registry_name_key(a.surname) = v_surname
      AND applicants.registry_name_key(a.first_name) = v_first
      AND (v_middle = '' OR applicants.registry_name_key(a.middle_name) IN ('', v_middle))
  ) THEN
    RETURN jsonb_build_object('status', 'duplicate');
  END IF;

  SELECT string_agg(quote_ident(k), ', ') INTO v_columns FROM jsonb_object_keys(p_row) AS k;
  EXECUTE format(
    'INSERT INTO applicants.applicants (%1$s) SELECT %1$s FROM jsonb_populate_record(NULL::applicants.applicants, $1) RETURNING id::text',
    v_columns
  ) INTO v_id USING p_row;

  RETURN jsonb_build_object('status', 'created', 'id', v_id);
END;
$$;

REVOKE ALL ON FUNCTION applicants.registry_name_key(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION applicants.api_register_applicant(JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION applicants.registry_name_key(TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION applicants.api_register_applicant(JSONB) TO service_role;
