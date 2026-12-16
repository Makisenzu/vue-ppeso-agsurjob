-- =============================================================================
-- 174: Let the service role call the place helpers
-- =============================================================================
-- core.normalize_place (125) and applicants.applicant_municipality (035) were granted to `authenticated` only.
-- The public-api Edge Function runs as `service_role`, so:
--   * GET /v1/applicants/by-location failed: applicants.api_applicants_by_location (173) is SECURITY INVOKER
--     and normalizes its filters with core.normalize_place ("permission denied for function normalize_place");
--   * an API POST / PATCH on applicants.applicants would fail too: trg_applicants_municipality_key runs as the
--     caller and calls both helpers.
-- Both are IMMUTABLE text helpers that read no table, so granting them exposes no data.
-- =============================================================================

BEGIN;

GRANT EXECUTE ON FUNCTION core.normalize_place(TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION applicants.applicant_municipality(JSONB) TO service_role;

COMMIT;
