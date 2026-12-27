-- =============================================================================
-- Migration: 188_highest_education_all_wordings.sql
-- Purpose:   "Applicants by Educational Attainment" counts each applicant once, at the highest level on their
--            record (applicants.highest_education, 180). Only the NSRP form's exact level names were known, so
--            applicants added from GIP, an Excel file or a scanned form ("College Graduate", "Tech-Voc Graduate",
--            "Tertiary / College Graduate") were counted as having no education, or at a lower level.
--            Every wording is now read as one of the form's six levels.
--
-- educational_background itself isn't changed. Notified events: none. Safe to re-run.
-- =============================================================================

BEGIN;

-- Same signature as 180, so its grants (180, 181) and trigger stay as they are
CREATE OR REPLACE FUNCTION applicants.highest_education_level(p_background JSONB)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = ''
AS $$
  SELECT (ARRAY['Elementary', 'Secondary / High School', 'Senior High School', 'Technical-Vocational',
                'College / Tertiary', 'Post-Graduate / Masteral'])[max(ranked.rank)]
  FROM (
    -- First match wins: "Senior High School" before "High School". Keep in step with educationLevelRank (app)
    SELECT CASE
        WHEN lvl ~ 'post.*grad|master|doctor' THEN 6
        WHEN lvl ~ 'college|tertiary|bachelor' THEN 5
        WHEN lvl ~ 'vocational|tech.*voc|tvet|tesda' THEN 4
        WHEN lvl ~ 'senior *high' THEN 3
        WHEN lvl ~ 'secondary|high *school' THEN 2
        WHEN lvl ~ 'elementary|primary' THEN 1
      END AS rank
    FROM (
      SELECT lower(e ->> 'level') AS lvl
      FROM jsonb_array_elements(CASE jsonb_typeof(p_background)
        WHEN 'array' THEN p_background
        WHEN 'object' THEN jsonb_build_array(p_background)
        ELSE '[]'::JSONB
      END) e
    ) levels
  ) ranked;
$$;

-- Recount what is saved, without firing the audit / sync triggers (nothing a person changed)
ALTER TABLE applicants.applicants DISABLE TRIGGER USER;
UPDATE applicants.applicants
   SET highest_education = applicants.highest_education_level(educational_background)
 WHERE highest_education IS DISTINCT FROM applicants.highest_education_level(educational_background);
ALTER TABLE applicants.applicants ENABLE TRIGGER USER;

COMMIT;
