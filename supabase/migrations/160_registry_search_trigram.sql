-- ════════════════════════════════════════════════════════════════════════════
-- 160 · Jobseeker Registry search uses an index
-- ════════════════════════════════════════════════════════════════════════════
-- search_applicant_registry (035 → 147) built a text from 13 fields of every jobseeker and ran ILIKE '%q%'
-- over it on each keystroke, then counted the matches: a full scan of the registry every time, growing with
-- the province.
--
-- Now:
--   · applicants.search_text — the same text, kept by a trigger (registry_search_text below)
--   · a trigram GIN index on it, so ILIKE '%q%' (3+ characters) reads only the matching rows
--   · the function branches on "is there a search term?" so the planner can use that index; the other
--     filters and the result rows are unchanged
-- ════════════════════════════════════════════════════════════════════════════

CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;

ALTER TABLE applicants.applicants ADD COLUMN IF NOT EXISTS search_text TEXT;

COMMENT ON COLUMN applicants.applicants.search_text IS
  'What the Jobseeker Registry search matches (applicants.registry_search_text), kept by trg_applicants_search_text (160). Read-only for the app.';

-- Exactly the text 147 searched
CREATE OR REPLACE FUNCTION applicants.registry_search_text(a applicants.applicants)
RETURNS TEXT
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT concat_ws(' ',
    a.first_name,
    CASE WHEN COALESCE(a.middle_name, '') <> '' THEN left(a.middle_name, 1) || '.' END,
    a.surname,
    a.suffix,
    a.email,
    array_to_string(a.contact_numbers, ' '),
    applicants.applicant_municipality(a.address),
    COALESCE(a.address ->> 'barangay', a.address ->> 'brgy'),
    (a.educational_background -> -1) ->> 'course',
    (a.educational_background -> -1) ->> 'level',
    array_to_string(a.preferred_occupations, ' '),
    array_to_string(a.other_skills, ' '),
    array_to_string(a.referred_programs, ' ')
  );
$$;

CREATE OR REPLACE FUNCTION applicants.set_search_text()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.search_text := applicants.registry_search_text(NEW);
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION applicants.set_search_text() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_applicants_search_text ON applicants.applicants;
CREATE TRIGGER trg_applicants_search_text
  BEFORE INSERT OR UPDATE ON applicants.applicants
  FOR EACH ROW
  EXECUTE FUNCTION applicants.set_search_text();

-- Backfill without firing the audit / sync triggers (nothing a person changed)
ALTER TABLE applicants.applicants DISABLE TRIGGER USER;
UPDATE applicants.applicants a
   SET search_text = applicants.registry_search_text(a)
 WHERE a.search_text IS DISTINCT FROM applicants.registry_search_text(a);
ALTER TABLE applicants.applicants ENABLE TRIGGER USER;

CREATE INDEX IF NOT EXISTS idx_applicants_search_text_trgm
  ON applicants.applicants USING gin (search_text extensions.gin_trgm_ops);

-- Same parameters, filters and rows as 147; RLS still applies (SECURITY INVOKER). The dropdown filters are
-- written out in both branches (not a helper function) so they stay plain expressions evaluated in-line.
CREATE OR REPLACE FUNCTION applicants.search_applicant_registry(
  p_search TEXT DEFAULT NULL,
  p_gender TEXT DEFAULT 'ALL',
  p_employment_status TEXT DEFAULT 'ALL',
  p_program TEXT DEFAULT 'ALL',
  p_municipality TEXT DEFAULT 'ALL',
  p_entered_by TEXT DEFAULT 'ALL'
)
RETURNS SETOF applicants.applicants
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_q TEXT := NULLIF(btrim(COALESCE(p_search, '')), '');
BEGIN
  IF v_q IS NULL THEN
    RETURN QUERY
      SELECT a.*
      FROM applicants.applicants a
      WHERE true
        AND (
          COALESCE(p_gender, 'ALL') = 'ALL'
          OR (p_gender = 'Male' AND lower(COALESCE(a.sex, '')) LIKE 'm%')
          OR (p_gender = 'Female' AND (lower(COALESCE(a.sex, '')) LIKE 'f%' OR lower(COALESCE(a.sex, '')) = 'woman'))
        )
        AND (
          COALESCE(p_employment_status, 'ALL') = 'ALL'
          OR (p_employment_status = 'Employed'
              AND lower(COALESCE(a.employment_status, 'Unemployed')) LIKE '%employed%'
              AND lower(COALESCE(a.employment_status, 'Unemployed')) NOT LIKE '%unemployed%'
              AND lower(COALESCE(a.employment_status, 'Unemployed')) NOT LIKE '%self%'
              AND lower(COALESCE(a.employment_type, '')) NOT LIKE '%self%')
          OR (p_employment_status = 'Unemployed' AND lower(COALESCE(a.employment_status, 'Unemployed')) LIKE '%unemployed%')
          OR (p_employment_status = 'Self-Employed'
              AND (lower(COALESCE(a.employment_status, 'Unemployed')) LIKE '%self%' OR lower(COALESCE(a.employment_type, '')) LIKE '%self%'))
        )
        AND (
          COALESCE(p_program, 'ALL') = 'ALL'
          OR (p_program = 'NONE' AND COALESCE(cardinality(a.referred_programs), 0) = 0)
          OR (p_program <> 'NONE' AND upper(COALESCE(array_to_string(a.referred_programs, ' '), '')) LIKE '%' || upper(p_program) || '%')
        )
        AND (
          COALESCE(p_municipality, 'ALL') = 'ALL'
          OR lower(applicants.applicant_municipality(a.address)) = lower(p_municipality)
        )
        AND (
          COALESCE(p_entered_by, 'ALL') = 'ALL'
          OR a.entered_by = p_entered_by
        );
  ELSE
    -- A plain predicate on the indexed column (no "term IS NULL OR ..."), so the trigram index is used
    RETURN QUERY
      SELECT a.*
      FROM applicants.applicants a
      WHERE a.search_text ILIKE '%' || v_q || '%'
        AND (
          COALESCE(p_gender, 'ALL') = 'ALL'
          OR (p_gender = 'Male' AND lower(COALESCE(a.sex, '')) LIKE 'm%')
          OR (p_gender = 'Female' AND (lower(COALESCE(a.sex, '')) LIKE 'f%' OR lower(COALESCE(a.sex, '')) = 'woman'))
        )
        AND (
          COALESCE(p_employment_status, 'ALL') = 'ALL'
          OR (p_employment_status = 'Employed'
              AND lower(COALESCE(a.employment_status, 'Unemployed')) LIKE '%employed%'
              AND lower(COALESCE(a.employment_status, 'Unemployed')) NOT LIKE '%unemployed%'
              AND lower(COALESCE(a.employment_status, 'Unemployed')) NOT LIKE '%self%'
              AND lower(COALESCE(a.employment_type, '')) NOT LIKE '%self%')
          OR (p_employment_status = 'Unemployed' AND lower(COALESCE(a.employment_status, 'Unemployed')) LIKE '%unemployed%')
          OR (p_employment_status = 'Self-Employed'
              AND (lower(COALESCE(a.employment_status, 'Unemployed')) LIKE '%self%' OR lower(COALESCE(a.employment_type, '')) LIKE '%self%'))
        )
        AND (
          COALESCE(p_program, 'ALL') = 'ALL'
          OR (p_program = 'NONE' AND COALESCE(cardinality(a.referred_programs), 0) = 0)
          OR (p_program <> 'NONE' AND upper(COALESCE(array_to_string(a.referred_programs, ' '), '')) LIKE '%' || upper(p_program) || '%')
        )
        AND (
          COALESCE(p_municipality, 'ALL') = 'ALL'
          OR lower(applicants.applicant_municipality(a.address)) = lower(p_municipality)
        )
        AND (
          COALESCE(p_entered_by, 'ALL') = 'ALL'
          OR a.entered_by = p_entered_by
        );
  END IF;
END;
$$;

ANALYZE applicants.applicants;
