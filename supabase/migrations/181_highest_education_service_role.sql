-- ════════════════════════════════════════════════════════════════════════════
-- 181 · Let service_role run applicants.highest_education_level
-- ════════════════════════════════════════════════════════════════════════════
-- 180 revoked EXECUTE from PUBLIC and granted it to authenticated only. The trigger
-- trg_applicants_highest_education (SECURITY INVOKER) calls this function on every insert or
-- educational_background update, so a write made as service_role failed with "permission denied for
-- function highest_education_level". That covers the public API's POST /v1/applicants/register
-- (api_register_applicant) and plain POST /v1/applicants/applicants, which the attendance app's
-- applicant-entry uses, and every other Edge Function that writes applicants with the service key.
-- ════════════════════════════════════════════════════════════════════════════

GRANT EXECUTE ON FUNCTION applicants.highest_education_level(JSONB) TO service_role;
