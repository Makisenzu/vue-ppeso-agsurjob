-- =============================================================================
-- 195 · Registry name lookup uses an index
--
-- Register New Jobseeker now checks for an existing record while staff type the name, not only on save.
-- find_registered_elsewhere and serve_registered_applicant (171) compare these exact expressions; without
-- an index each call read the whole registry.
-- =============================================================================

BEGIN;

CREATE INDEX IF NOT EXISTS idx_applicants_name_lookup
  ON applicants.applicants (lower(btrim(surname)), lower(btrim(first_name)));

COMMIT;
