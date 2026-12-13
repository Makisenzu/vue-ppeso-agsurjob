-- ════════════════════════════════════════════════════════════════════════════
-- 157 · Performance indexes for province-wide load
-- ════════════════════════════════════════════════════════════════════════════
-- Found with `supabase db advisors --type performance` and pg_stat on the live project (2026-12-13).
--
-- 1. Owner / foreign-key columns that the app and RLS filter on had no index, so each lookup read the
--    whole table. With thousands of jobseekers these run on every login and every list:
--      · authService.fetchUserBundle reads applicants, applicant_experiences, applicant_skills and
--        profile_media by profile_id on each sign-in
--      · esmdd.my_office_owns_applicant() (RLS on gip_applicants and its children) matches
--        `a.id = p_ref OR a.profile_id = p_ref` once per row: without a profile_id index every row
--        scanned all of applicants
--      · the notification bell reads notifications by recipient_id (latest first, and the unread count)
--      · employers.is_company_member() / is_company_owner() read company_members and companies
-- 2. Five indexes existed twice under two names; the copies are dropped (writes maintained both).
--
-- Audit-only FKs (created_by, uploaded_by, reviewed_by, ...) are left unindexed on purpose: nothing
-- filters on them, and they only matter when a profile is deleted.
-- ════════════════════════════════════════════════════════════════════════════

-- ── Jobseeker records, read by owner on every sign-in ────────────────────────
CREATE INDEX IF NOT EXISTS idx_applicants_profile_id
  ON applicants.applicants (profile_id);
CREATE INDEX IF NOT EXISTS idx_applicant_experiences_profile_id
  ON applicants.applicant_experiences (profile_id);
CREATE INDEX IF NOT EXISTS idx_applicant_skills_profile_id
  ON applicants.applicant_skills (profile_id);
CREATE INDEX IF NOT EXISTS idx_applicant_skill_media_applicant_skill_id
  ON applicants.applicant_skill_media (applicant_skill_id);
CREATE INDEX IF NOT EXISTS idx_profile_media_profile_id_created_at
  ON core.profile_media (profile_id, created_at DESC);

-- ── Employers ─────────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_companies_profile_id
  ON employers.companies (profile_id);
CREATE INDEX IF NOT EXISTS idx_company_members_company_id
  ON employers.company_members (company_id);
CREATE INDEX IF NOT EXISTS idx_company_members_profile_id
  ON employers.company_members (profile_id);
CREATE INDEX IF NOT EXISTS idx_employer_requirements_employer_id
  ON employers.employer_requirements (employer_id);
CREATE INDEX IF NOT EXISTS idx_employer_requirements_requirement_id
  ON employers.employer_requirements (requirement_id);
CREATE INDEX IF NOT EXISTS idx_employer_requirement_files_employer_requirement_id
  ON employers.employer_requirement_files (employer_requirement_id);
CREATE INDEX IF NOT EXISTS idx_employer_requirement_files_profile_id
  ON employers.employer_requirement_files (profile_id);

-- ── Programs (GIP, job fair, recruitment activity) ───────────────────────────
CREATE INDEX IF NOT EXISTS idx_gip_applicants_applicant_id
  ON esmdd.gip_applicants (applicant_id);
CREATE INDEX IF NOT EXISTS idx_gips_application_id
  ON esmdd.gips (application_id);
CREATE INDEX IF NOT EXISTS idx_hots_applicant_profile_id
  ON esmdd.hots (applicant_profile_id);
CREATE INDEX IF NOT EXISTS idx_recruitment_activity_requirements_template_id
  ON esmdd.recruitment_activity_requirements (template_id);

-- ── Notifications: the bell's list (newest first) and its unread count ───────
CREATE INDEX IF NOT EXISTS idx_notifications_recipient_created_at
  ON system.notifications (recipient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_recipient_unread
  ON system.notifications (recipient_id)
  WHERE is_read = false;

-- ── Duplicate indexes (an identical copy is kept under its other name) ───────
DROP INDEX IF EXISTS applicants.idx_applicant_req_media_req_id;        -- = idx_applicants_applicant_requirement_media_requirement_id
DROP INDEX IF EXISTS applicants.idx_applicant_req_media_profiles_id;   -- = idx_applicants_applicant_requirement_media_profile_id
DROP INDEX IF EXISTS core.idx_profiles_role_created_at;                -- = idx_core_profiles_role_created_at
DROP INDEX IF EXISTS core.idx_profiles_status;                         -- = idx_core_profiles_status
DROP INDEX IF EXISTS esmdd.hots_job_fair_id_idx;                       -- = idx_esmdd_hots_job_fair_id

ANALYZE applicants.applicants, applicants.applicant_experiences, applicants.applicant_skills,
        core.profile_media, employers.companies, employers.company_members,
        esmdd.gip_applicants, esmdd.gips, system.notifications;
