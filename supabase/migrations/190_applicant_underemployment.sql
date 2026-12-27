-- 190: Underemployed applicants
--
-- Not on NSRP Form 1: asked of employed applicants when they complete their profile, to tell who is
-- underemployed the way the PSA's Labor Force Survey does.
--   PSA: an employed person who wants more hours in the present job, an additional job, or a new job with
--   longer hours. Visible = works less than 40 hours a week in all jobs; Invisible = 40 hours or more.
-- `underemployment` is worked out from the answers. It stays NULL for someone who says they are underemployed
-- but only wants better pay, which the PSA doesn't count; is_underemployed still holds their own answer.

BEGIN;

ALTER TABLE applicants.applicants
  -- NULL = not asked yet (records from before this, PESO-encoded ones, and unemployed applicants)
  ADD COLUMN IF NOT EXISTS is_underemployed BOOLEAN,
  ADD COLUMN IF NOT EXISTS weekly_work_hours TEXT,
  ADD COLUMN IF NOT EXISTS underemployment_wants TEXT[],
  ADD COLUMN IF NOT EXISTS underemployment_reasons TEXT[];

-- The same values as src/helpers/applicant/underemploymentHelper.ts
ALTER TABLE applicants.applicants
  DROP CONSTRAINT IF EXISTS applicants_weekly_work_hours_check,
  DROP CONSTRAINT IF EXISTS applicants_underemployment_wants_check,
  DROP CONSTRAINT IF EXISTS applicants_underemployment_reasons_check;
ALTER TABLE applicants.applicants
  ADD CONSTRAINT applicants_weekly_work_hours_check
    CHECK (weekly_work_hours IN ('Less than 40 hours', '40 hours or more')),
  ADD CONSTRAINT applicants_underemployment_wants_check
    CHECK (underemployment_wants <@ ARRAY[
      'More hours in my present job', 'An additional job', 'A new job with longer hours', 'A better-paying job'
    ]::TEXT[]),
  ADD CONSTRAINT applicants_underemployment_reasons_check
    CHECK (underemployment_reasons <@ ARRAY[
      'My salary is not enough', 'My job does not match my education or skills',
      'My job is temporary or seasonal', 'I cannot find full-time work'
    ]::TEXT[]);

ALTER TABLE applicants.applicants
  ADD COLUMN IF NOT EXISTS underemployment TEXT GENERATED ALWAYS AS (
    CASE
      WHEN is_underemployed IS NOT TRUE
        OR NOT COALESCE(underemployment_wants && ARRAY[
             'More hours in my present job', 'An additional job', 'A new job with longer hours'
           ]::TEXT[], false) THEN NULL
      WHEN weekly_work_hours = 'Less than 40 hours' THEN 'Visible'
      WHEN weekly_work_hours = '40 hours or more' THEN 'Invisible'
    END
  ) STORED;

CREATE INDEX IF NOT EXISTS idx_applicants_underemployed
  ON applicants.applicants (underemployment, created_at) WHERE is_underemployed;

-- The answers go with the job: an applicant who becomes unemployed (e.g. edited by PESO) has none
CREATE OR REPLACE FUNCTION applicants.clear_underemployment()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.employment_status IS DISTINCT FROM 'Employed' THEN
    NEW.is_underemployed := NULL;
  END IF;
  IF NEW.is_underemployed IS NOT TRUE THEN
    NEW.weekly_work_hours := NULL;
    NEW.underemployment_wants := NULL;
    NEW.underemployment_reasons := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_applicants_clear_underemployment ON applicants.applicants;
CREATE TRIGGER trg_applicants_clear_underemployment
  BEFORE INSERT OR UPDATE ON applicants.applicants
  FOR EACH ROW EXECUTE FUNCTION applicants.clear_underemployment();

COMMIT;

NOTIFY pgrst, 'reload schema';
