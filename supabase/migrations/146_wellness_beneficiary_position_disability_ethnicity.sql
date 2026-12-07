-- ════════════════════════════════════════════════════════════════════════════
-- 146 · Free Wellness Services: position, disability, ethnicity / tribe of who availed
-- ════════════════════════════════════════════════════════════════════════════
-- The paper attendance sheet also records these three; all optional.
--
--   wellness_service_beneficiaries.position   TEXT   e.g. Barangay Captain (some services involve public officials)
--   wellness_service_beneficiaries.disability TEXT   the NSRP disability types (Visual, Hearing, ...); NULL = none
--   wellness_service_beneficiaries.ethnicity  TEXT   ethnicity / tribe, typed (e.g. Manobo)
--
-- Access unchanged (141). Depends on 141. Safe to re-run. After applying, re-run `npm run types:gen`.

BEGIN;

ALTER TABLE esmdd.wellness_service_beneficiaries ADD COLUMN IF NOT EXISTS position   TEXT;
ALTER TABLE esmdd.wellness_service_beneficiaries ADD COLUMN IF NOT EXISTS disability TEXT;
ALTER TABLE esmdd.wellness_service_beneficiaries ADD COLUMN IF NOT EXISTS ethnicity  TEXT;

ALTER TABLE esmdd.wellness_service_beneficiaries DROP CONSTRAINT IF EXISTS wellness_service_beneficiaries_position;
ALTER TABLE esmdd.wellness_service_beneficiaries ADD CONSTRAINT wellness_service_beneficiaries_position
  CHECK (position IS NULL OR char_length(position) <= 120);

ALTER TABLE esmdd.wellness_service_beneficiaries DROP CONSTRAINT IF EXISTS wellness_service_beneficiaries_disability;
ALTER TABLE esmdd.wellness_service_beneficiaries ADD CONSTRAINT wellness_service_beneficiaries_disability
  CHECK (disability IS NULL OR char_length(disability) <= 100);

ALTER TABLE esmdd.wellness_service_beneficiaries DROP CONSTRAINT IF EXISTS wellness_service_beneficiaries_ethnicity;
ALTER TABLE esmdd.wellness_service_beneficiaries ADD CONSTRAINT wellness_service_beneficiaries_ethnicity
  CHECK (ethnicity IS NULL OR char_length(ethnicity) <= 100);

COMMENT ON COLUMN esmdd.wellness_service_beneficiaries.position IS 'Optional: their position, e.g. Barangay Captain.';
COMMENT ON COLUMN esmdd.wellness_service_beneficiaries.disability IS 'Optional: their disability (NSRP types); NULL = none.';
COMMENT ON COLUMN esmdd.wellness_service_beneficiaries.ethnicity IS 'Optional: their ethnicity / tribe.';

COMMIT;
