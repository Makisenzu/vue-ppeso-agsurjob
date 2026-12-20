-- ════════════════════════════════════════════════════════════════════════════
-- 179 · A Municipal PESO can delete the jobseekers its own office entered
-- ════════════════════════════════════════════════════════════════════════════
-- Until now only Provincial PESO (and admin) could delete from the registry (125: "no delete" for MPESO).
-- A Municipal PESO may now delete a jobseeker when:
--   · its office entered them (applicants.entered_by_office = its town, 171), and
--   · the record isn't linked to a user account (profile_id IS NULL).
-- People who live in its town but were entered by Provincial PESO, another office or the jobseeker, and people
-- it took on through serve_registered_applicant (applicant_offices), stay undeletable for it.
--
-- Its programs (GIP, SPES, TUPAD) already belong to the office that entered the jobseeker (171), so the
-- referral rows the delete removes are its own. The app still refuses a jobseeker with a GIP deployment, a SPES
-- beneficiary record or a TUPAD batch engagement (applicantEntryService.deleteApplicantRecord).
--
-- Uses idx_applicants_entered_by_office (171). Depends on 125, 171. Safe to re-run.
-- ════════════════════════════════════════════════════════════════════════════

BEGIN;

DROP POLICY IF EXISTS municipal_peso_delete ON applicants.applicants;
CREATE POLICY municipal_peso_delete ON applicants.applicants
FOR DELETE TO authenticated
USING (
  ( SELECT core.has_role('municipal_peso') )
  AND entered_by_office = ( SELECT core.current_municipality() )
  AND profile_id IS NULL
);

GRANT DELETE ON applicants.applicants TO authenticated;

COMMIT;
