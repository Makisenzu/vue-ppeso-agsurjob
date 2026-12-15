-- ════════════════════════════════════════════════════════════════════════════
-- 170 · Registration links: jobseekers register without an account
-- ════════════════════════════════════════════════════════════════════════════
-- Some jobseekers don't want an account. A PESO office (Provincial or Municipal) creates a registration
-- link, shares it, and the jobseeker fills in the same NSRP form the office uses in Entry of Applicants
-- (without the staff-only fields). The form is held for review; the office accepts it into the Applicant
-- Registry, where its NSRP can be printed like any other record.
--
--   applicants.registration_links             one row per link an office created
--   applicants.registration_link_submissions  one row per form sent through a link, until reviewed
--
-- Who sees what: each office its own links and submissions only, matched by core.current_office_key()
-- ('#provincial' for Provincial PESO, the normalized town for a Municipal PESO), once per query (159).
--
-- The public never touches these tables. The Edge Function `registration-link` (service role) checks the
-- CAPTCHA and a hidden honeypot field, then calls:
--   applicants.registration_link_public(token)          the link's name, office and whether it is open
--   applicants.submit_registration_link(token, payload)  saves the form after the checks below
-- Both are granted to service_role only, so the CAPTCHA can't be skipped by calling the database directly.
--
-- Submit checks: the link exists, is on and not past its closing time; at most 60 forms per link per hour;
-- the same name and birthdate can't wait in review twice; a Municipal PESO's link only takes residents of
-- its town; only the jobseeker's own NSRP fields are kept (programs, documents, assessment and account
-- fields are dropped: the office fills those in when it accepts).
--
-- Depends on 125 (normalize_place, current_municipality_name),
-- 159 (current_office_key), 160 (pg_trgm in extensions). Safe to re-run. Then run `npm run types:gen`.
-- ════════════════════════════════════════════════════════════════════════════

BEGIN;

-- ─── 1. Links ──────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS applicants.registration_links (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  -- 128-bit random code in the URL (/register/<token>)
  token            TEXT NOT NULL UNIQUE DEFAULT replace(gen_random_uuid()::TEXT, '-', ''),
  label            TEXT NOT NULL CHECK (char_length(trim(label)) BETWEEN 1 AND 120),
  -- '#provincial' or the normalized town; set from the creating account (trigger), never by the client
  office_key       TEXT NOT NULL DEFAULT '',
  -- 'Provincial PESO' or the town as the admin typed it, for the public page
  office_name      TEXT NOT NULL DEFAULT '',
  closes_at        TIMESTAMPTZ,
  is_active        BOOLEAN NOT NULL DEFAULT TRUE,
  submission_count INTEGER NOT NULL DEFAULT 0,
  pending_count    INTEGER NOT NULL DEFAULT 0,
  created_by       UUID REFERENCES core.profiles (id) ON DELETE SET NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE applicants.registration_links IS
  'Registration links a PESO office shares so jobseekers can register without an account (170).';

CREATE INDEX IF NOT EXISTS idx_registration_links_office_created
  ON applicants.registration_links (office_key, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_registration_links_created_by
  ON applicants.registration_links (created_by);

-- Stamp the office from the signed-in account; keep the token and office fixed afterwards
CREATE OR REPLACE FUNCTION applicants.stamp_registration_link()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_office TEXT := core.current_office_key();
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF auth.uid() IS NOT NULL THEN
      IF v_office IS NULL THEN
        RAISE EXCEPTION 'Only a PESO office can create registration links' USING ERRCODE = '42501';
      END IF;
      NEW.office_key := v_office;
      NEW.office_name := CASE WHEN v_office = '#provincial' THEN 'Provincial PESO'
                              ELSE COALESCE(core.current_municipality_name(), v_office) END;
      NEW.created_by := auth.uid();
    END IF;
    NEW.token := replace(gen_random_uuid()::TEXT, '-', '');
    NEW.submission_count := 0;
    NEW.pending_count := 0;
  ELSE
    NEW.token := OLD.token;
    NEW.office_key := OLD.office_key;
    NEW.office_name := OLD.office_name;
    NEW.created_by := OLD.created_by;
    NEW.created_at := OLD.created_at;
    NEW.updated_at := now();
  END IF;
  NEW.label := trim(NEW.label);
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION applicants.stamp_registration_link() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_registration_links_stamp ON applicants.registration_links;
CREATE TRIGGER trg_registration_links_stamp
  BEFORE INSERT OR UPDATE ON applicants.registration_links
  FOR EACH ROW
  EXECUTE FUNCTION applicants.stamp_registration_link();


-- ─── 2. Submissions ─────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS applicants.registration_link_submissions (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  link_id            UUID NOT NULL REFERENCES applicants.registration_links (id) ON DELETE CASCADE,
  -- Copied from the link so the policies need no join
  office_key         TEXT NOT NULL,
  -- The jobseeker's NSRP fields, shaped like an applicants.applicants insert
  payload            JSONB NOT NULL,
  -- Columns for the review list (search, sort, show) without reading the payload
  first_name         TEXT NOT NULL,
  middle_name        TEXT,
  surname            TEXT NOT NULL,
  date_of_birth      DATE NOT NULL,
  sex                TEXT,
  municipality       TEXT,
  barangay           TEXT,
  contact_number     TEXT,
  search_text        TEXT GENERATED ALWAYS AS (
                       lower(coalesce(first_name, '') || ' ' || coalesce(middle_name, '') || ' ' || coalesce(surname, ''))
                     ) STORED,
  status             TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  -- The registry record it became (accepted), or the existing one it was matched to
  applicant_id       UUID REFERENCES applicants.applicants (id) ON DELETE SET NULL,
  privacy_consent_at TIMESTAMPTZ NOT NULL,
  submitted_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_by        UUID REFERENCES core.profiles (id) ON DELETE SET NULL,
  reviewed_at        TIMESTAMPTZ
);

COMMENT ON TABLE applicants.registration_link_submissions IS
  'NSRP forms sent through a registration link, held until the office accepts or rejects them (170).';

CREATE INDEX IF NOT EXISTS idx_registration_link_submissions_office_status
  ON applicants.registration_link_submissions (office_key, status, submitted_at DESC);
CREATE INDEX IF NOT EXISTS idx_registration_link_submissions_link
  ON applicants.registration_link_submissions (link_id, submitted_at DESC);
CREATE INDEX IF NOT EXISTS idx_registration_link_submissions_applicant
  ON applicants.registration_link_submissions (applicant_id);
CREATE INDEX IF NOT EXISTS idx_registration_link_submissions_reviewed_by
  ON applicants.registration_link_submissions (reviewed_by);
CREATE INDEX IF NOT EXISTS idx_registration_link_submissions_search_trgm
  ON applicants.registration_link_submissions USING gin (search_text extensions.gin_trgm_ops);
-- One form per person waiting in review
CREATE UNIQUE INDEX IF NOT EXISTS uq_registration_link_submissions_pending_person
  ON applicants.registration_link_submissions (lower(first_name), lower(surname), date_of_birth)
  WHERE status = 'pending';

-- Review: only the status and the matched record change; who and when are stamped here
CREATE OR REPLACE FUNCTION applicants.stamp_registration_submission_review()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    -- pending → accepted / rejected, and a rejection can be undone; an accepted form stays accepted
    IF NOT ((OLD.status = 'pending' AND NEW.status IN ('accepted', 'rejected'))
            OR (OLD.status = 'rejected' AND NEW.status = 'pending')) THEN
      RAISE EXCEPTION 'This form was already %', OLD.status USING ERRCODE = '22023';
    END IF;
    IF NEW.status = 'accepted' AND NEW.applicant_id IS NULL THEN
      RAISE EXCEPTION 'An accepted form needs its registry record' USING ERRCODE = '22023';
    END IF;
    NEW.reviewed_by := CASE WHEN NEW.status = 'pending' THEN NULL ELSE auth.uid() END;
    NEW.reviewed_at := CASE WHEN NEW.status = 'pending' THEN NULL ELSE now() END;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION applicants.stamp_registration_submission_review() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_registration_link_submissions_review ON applicants.registration_link_submissions;
CREATE TRIGGER trg_registration_link_submissions_review
  BEFORE UPDATE ON applicants.registration_link_submissions
  FOR EACH ROW
  EXECUTE FUNCTION applicants.stamp_registration_submission_review();

-- Keep the link's counters (shown on the links list) without counting rows per page
CREATE OR REPLACE FUNCTION applicants.count_registration_submissions()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE applicants.registration_links
       SET submission_count = submission_count + 1,
           pending_count = pending_count + CASE WHEN NEW.status = 'pending' THEN 1 ELSE 0 END
     WHERE id = NEW.link_id;
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    UPDATE applicants.registration_links
       SET pending_count = greatest(0, pending_count
             + CASE WHEN NEW.status = 'pending' THEN 1 ELSE 0 END
             - CASE WHEN OLD.status = 'pending' THEN 1 ELSE 0 END)
     WHERE id = NEW.link_id;
  END IF;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION applicants.count_registration_submissions() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_registration_link_submissions_count ON applicants.registration_link_submissions;
CREATE TRIGGER trg_registration_link_submissions_count
  AFTER INSERT OR UPDATE OF status ON applicants.registration_link_submissions
  FOR EACH ROW
  EXECUTE FUNCTION applicants.count_registration_submissions();


-- ─── 3. Row-level security: each office its own ─────────────────────────────────

ALTER TABLE applicants.registration_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE applicants.registration_link_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS office_select ON applicants.registration_links;
CREATE POLICY office_select ON applicants.registration_links
  FOR SELECT TO authenticated
  USING (office_key = ( SELECT core.current_office_key() ));

DROP POLICY IF EXISTS office_insert ON applicants.registration_links;
CREATE POLICY office_insert ON applicants.registration_links
  FOR INSERT TO authenticated
  WITH CHECK (office_key = ( SELECT core.current_office_key() ));

DROP POLICY IF EXISTS office_update ON applicants.registration_links;
CREATE POLICY office_update ON applicants.registration_links
  FOR UPDATE TO authenticated
  USING (office_key = ( SELECT core.current_office_key() ))
  WITH CHECK (office_key = ( SELECT core.current_office_key() ));

DROP POLICY IF EXISTS office_select ON applicants.registration_link_submissions;
CREATE POLICY office_select ON applicants.registration_link_submissions
  FOR SELECT TO authenticated
  USING (office_key = ( SELECT core.current_office_key() ));

DROP POLICY IF EXISTS office_update ON applicants.registration_link_submissions;
CREATE POLICY office_update ON applicants.registration_link_submissions
  FOR UPDATE TO authenticated
  USING (office_key = ( SELECT core.current_office_key() ))
  WITH CHECK (office_key = ( SELECT core.current_office_key() ));

-- Links: no delete (turn off instead, so the forms sent through it stay); the office edits only these
REVOKE ALL ON applicants.registration_links FROM PUBLIC, anon, authenticated;
GRANT SELECT ON applicants.registration_links TO authenticated;
GRANT INSERT (label, closes_at, is_active) ON applicants.registration_links TO authenticated;
GRANT UPDATE (label, closes_at, is_active) ON applicants.registration_links TO authenticated;

-- Submissions: inserted only by submit_registration_link; the office changes the review fields only
REVOKE ALL ON applicants.registration_link_submissions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON applicants.registration_link_submissions TO authenticated;
GRANT UPDATE (status, applicant_id) ON applicants.registration_link_submissions TO authenticated;


-- ─── 4. Public side, through the Edge Function only (service role) ──────────────

-- The link's name and office, and whether it takes forms now. No row → unknown link.
CREATE OR REPLACE FUNCTION applicants.registration_link_public(p_token TEXT)
RETURNS TABLE (label TEXT, office_name TEXT, is_provincial BOOLEAN, is_open BOOLEAN)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT l.label,
         l.office_name,
         l.office_key = '#provincial',
         l.is_active AND (l.closes_at IS NULL OR l.closes_at > now())
  FROM applicants.registration_links l
  WHERE l.token = p_token;
$$;

-- Saves one form. Errors carry a code the Edge Function turns into a message:
--   link_not_found, link_closed, rate_limited, already_submitted, outside_town, invalid_form
CREATE OR REPLACE FUNCTION applicants.submit_registration_link(p_token TEXT, p_payload JSONB)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  -- The jobseeker's own NSRP fields (ApplicantInsert); everything else in the payload is dropped
  c_allowed CONSTANT TEXT[] := ARRAY[
    'first_name', 'middle_name', 'surname', 'suffix', 'date_of_birth', 'age', 'sex', 'civil_status',
    'religion', 'height_ft', 'tin', 'contact_numbers', 'email', 'address',
    'employment_status', 'employment_type', 'unemployed_reason', 'months_looking_for_work', 'self_employed_type',
    'is_4ps_beneficiary', 'household_id_4ps', 'has_disability', 'disabilities', 'disability_others',
    'is_ofw', 'ofw_country', 'is_former_ofw', 'former_ofw_country', 'former_ofw_return_date',
    'currently_in_school', 'educational_background', 'work_experiences', 'vocational_trainings',
    'eligibilities', 'language_proficiencies', 'other_skills', 'other_skills_specified',
    'preferred_occupations', 'preferred_local_locations', 'preferred_overseas_locations', 'job_type_preference'
  ];
  v_link      applicants.registration_links%ROWTYPE;
  v_payload   JSONB;
  v_first     TEXT;
  v_surname   TEXT;
  v_dob       DATE;
  v_town      TEXT;
  v_barangay  TEXT;
  v_id        UUID;
BEGIN
  IF p_token IS NULL OR p_token !~ '^[0-9a-f]{32}$' THEN
    RAISE EXCEPTION 'link_not_found' USING ERRCODE = 'P0001';
  END IF;

  -- Lock the link so the hourly cap holds under parallel submits
  SELECT * INTO v_link FROM applicants.registration_links WHERE token = p_token FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'link_not_found' USING ERRCODE = 'P0001';
  END IF;
  IF NOT v_link.is_active OR (v_link.closes_at IS NOT NULL AND v_link.closes_at <= now()) THEN
    RAISE EXCEPTION 'link_closed' USING ERRCODE = 'P0001';
  END IF;

  IF (SELECT count(*) FROM applicants.registration_link_submissions s
       WHERE s.link_id = v_link.id AND s.submitted_at > now() - INTERVAL '1 hour') >= 60 THEN
    RAISE EXCEPTION 'rate_limited' USING ERRCODE = 'P0001';
  END IF;

  IF p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object' OR octet_length(p_payload::TEXT) > 100000 THEN
    RAISE EXCEPTION 'invalid_form' USING ERRCODE = 'P0001';
  END IF;

  SELECT COALESCE(jsonb_object_agg(e.key, e.value), '{}'::JSONB) INTO v_payload
  FROM jsonb_each(p_payload) e
  WHERE e.key = ANY (c_allowed);

  v_first := nullif(trim(v_payload ->> 'first_name'), '');
  v_surname := nullif(trim(v_payload ->> 'surname'), '');
  BEGIN
    v_dob := (v_payload ->> 'date_of_birth')::DATE;
  EXCEPTION WHEN others THEN
    v_dob := NULL;
  END;
  -- The form's own key (NewEntry buildPayload); not applicant_municipality(), which falls back to the province
  v_town := nullif(trim(v_payload -> 'address' ->> 'municipality'), '');
  v_barangay := nullif(trim(v_payload -> 'address' ->> 'barangay'), '');

  IF v_first IS NULL OR v_surname IS NULL OR char_length(v_first) > 100 OR char_length(v_surname) > 100
     OR v_dob IS NULL OR v_dob > current_date OR v_dob < DATE '1900-01-01'
     OR v_town IS NULL OR v_barangay IS NULL
     OR COALESCE(CASE WHEN jsonb_typeof(v_payload -> 'contact_numbers') = 'array'
                      THEN jsonb_array_length(v_payload -> 'contact_numbers') END, 0) = 0 THEN
    RAISE EXCEPTION 'invalid_form' USING ERRCODE = 'P0001';
  END IF;

  -- A Municipal PESO's link takes its own residents only
  IF v_link.office_key <> '#provincial' AND core.normalize_place(v_town) IS DISTINCT FROM v_link.office_key THEN
    RAISE EXCEPTION 'outside_town' USING ERRCODE = 'P0001';
  END IF;

  BEGIN
    INSERT INTO applicants.registration_link_submissions (
      link_id, office_key, payload, first_name, middle_name, surname, date_of_birth, sex,
      municipality, barangay, contact_number, privacy_consent_at
    ) VALUES (
      v_link.id, v_link.office_key, v_payload, v_first, nullif(trim(v_payload ->> 'middle_name'), ''), v_surname, v_dob,
      nullif(trim(v_payload ->> 'sex'), ''), v_town, v_barangay, v_payload -> 'contact_numbers' ->> 0, now()
    )
    RETURNING id INTO v_id;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'already_submitted' USING ERRCODE = 'P0001';
  END;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION applicants.registration_link_public(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION applicants.submit_registration_link(TEXT, JSONB) FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA applicants TO service_role;
GRANT EXECUTE ON FUNCTION applicants.registration_link_public(TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION applicants.submit_registration_link(TEXT, JSONB) TO service_role;

COMMIT;
