-- ════════════════════════════════════════════════════════════════════════════
-- 141 · Free Wellness Services: the people who availed a service
-- ════════════════════════════════════════════════════════════════════════════
-- Each wellness service (140) records who availed it: basic information only, typed by PESO staff at the
-- venue (no NSRP record needed).
--
--   esmdd.wellness_services ──< esmdd.wellness_service_beneficiaries
--
-- Name (first, middle, last), address from PSGC (region → province → city / municipality → barangay, the
-- names and the barangay's PSGC code), birth date (the page shows the age), sex, civil status, religion
-- (core.religions, or typed), contact number.
--
-- Access Matrix (as 140):
--   Resource                          | provincial_peso | municipal_peso / dole / admin | applicant / employer
--   ----------------------------------|-----------------|-------------------------------|---------------------
--   wellness_service_beneficiaries    | full CRUD       | read                          | none
--
-- Personal data: names, birth date, address, contact number of people who availed a free government
-- service, for program records and reporting. Removed with the service (ON DELETE CASCADE).
-- Depends on 140. Safe to re-run. After applying, re-run `npm run types:gen`.

BEGIN;

CREATE TABLE IF NOT EXISTS esmdd.wellness_service_beneficiaries (
  id                 UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id         UUID        NOT NULL REFERENCES esmdd.wellness_services (id) ON DELETE CASCADE,
  first_name         TEXT        NOT NULL CHECK (char_length(btrim(first_name)) BETWEEN 1 AND 80),
  middle_name        TEXT        CHECK (middle_name IS NULL OR char_length(middle_name) <= 80),
  last_name          TEXT        NOT NULL CHECK (char_length(btrim(last_name)) BETWEEN 1 AND 80),
  -- Address (PSGC names, as picked) and the barangay's PSGC code
  region             TEXT        NOT NULL CHECK (char_length(region) <= 120),
  province           TEXT        CHECK (province IS NULL OR char_length(province) <= 120),
  city_municipality  TEXT        NOT NULL CHECK (char_length(city_municipality) <= 120),
  barangay           TEXT        NOT NULL CHECK (char_length(barangay) <= 120),
  barangay_code      TEXT        CHECK (barangay_code IS NULL OR char_length(barangay_code) <= 20),
  birth_date         DATE        NOT NULL CHECK (birth_date > DATE '1900-01-01'),
  sex                TEXT        NOT NULL CHECK (sex IN ('Male', 'Female')),
  civil_status       TEXT        NOT NULL CHECK (civil_status IN ('Single', 'Married', 'Widowed', 'Separated', 'Solo Parent')),
  religion           TEXT        CHECK (religion IS NULL OR char_length(religion) <= 100),
  contact_number     TEXT        CHECK (contact_number IS NULL OR char_length(contact_number) <= 30),
  created_by         UUID        REFERENCES auth.users (id) ON DELETE SET NULL DEFAULT auth.uid(),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE esmdd.wellness_service_beneficiaries IS
  'People who availed a Free Wellness Service: name, PSGC address, birth date, sex, civil status, religion, contact number.';

CREATE INDEX IF NOT EXISTS idx_wellness_service_beneficiaries_service
  ON esmdd.wellness_service_beneficiaries (service_id, last_name, first_name);

DROP TRIGGER IF EXISTS trg_wellness_service_beneficiaries_updated_at ON esmdd.wellness_service_beneficiaries;
CREATE TRIGGER trg_wellness_service_beneficiaries_updated_at
  BEFORE UPDATE ON esmdd.wellness_service_beneficiaries
  FOR EACH ROW EXECUTE FUNCTION esmdd.set_wellness_updated_at();

GRANT SELECT, INSERT, UPDATE, DELETE ON esmdd.wellness_service_beneficiaries TO authenticated;
GRANT ALL ON esmdd.wellness_service_beneficiaries TO service_role;

ALTER TABLE esmdd.wellness_service_beneficiaries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "provincial_peso_all" ON esmdd.wellness_service_beneficiaries;
CREATE POLICY "provincial_peso_all"
  ON esmdd.wellness_service_beneficiaries
  FOR ALL
  TO authenticated
  USING ((SELECT core.has_role('provincial_peso')))
  WITH CHECK ((SELECT core.has_role('provincial_peso')));

DROP POLICY IF EXISTS "oversight_select" ON esmdd.wellness_service_beneficiaries;
CREATE POLICY "oversight_select"
  ON esmdd.wellness_service_beneficiaries
  FOR SELECT
  TO authenticated
  USING ((SELECT core.has_role('municipal_peso', 'dole', 'admin')));

COMMIT;
