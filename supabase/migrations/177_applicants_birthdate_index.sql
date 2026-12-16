-- =============================================================================
-- 177: Index applicants by date of birth
-- =============================================================================
-- The PPESO Client Attendance app's public applicant entry page (client-attendance-vue, /applicant-entry)
-- adds jobseekers through GET / POST /public-api/v1/applicants/applicants. Before each insert its relay looks up
-- the people born that day (?date_of_birth=…&select=id,surname,first_name,middle_name,suffix) to refuse a person
-- already in the registry. Without an index every entry scanned the whole registry.
-- =============================================================================

BEGIN;

CREATE INDEX IF NOT EXISTS idx_applicants_date_of_birth ON applicants.applicants (date_of_birth);

COMMIT;
