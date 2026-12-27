-- =============================================================================
-- Migration: 185_peso_accounts_verified.sql
-- Purpose:   PESO accounts are made by an admin, so they are verified from the start.
--            New ones are saved as 'approved' by the app (userAccountService.createProfile).
--            1. Verifies the existing PESO accounts still 'pending' or 'active'
--               (rejected and inactive ones are left alone), without notifying them.
--            2. system.notify_profile_status(): a verified PESO account is no longer told
--               it can now apply for jobs. Otherwise as in 083.
--
-- Access: unchanged. Personal data: none new. Depends on 057, 083. Safe to re-run.
-- =============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION system.notify_profile_status()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_message TEXT;
BEGIN
  IF OLD.status IS NOT DISTINCT FROM NEW.status OR NEW.status IS NULL THEN
    RETURN NULL;
  END IF;

  -- Locked / unlocked by the Team page (083): the company owner's action, not a PESO decision
  IF current_setting('agsurjobs.company_member_access', true) = 'on' THEN
    RETURN NULL;
  END IF;

  v_message := CASE
    WHEN NEW.status::TEXT = 'approved' AND NEW.role::TEXT IN ('municipal_peso', 'provincial_peso')
      THEN 'Your account has been verified.'
    ELSE CASE NEW.status::TEXT
    WHEN 'approved' THEN 'Congratulations! Your account has been verified. You can now apply for jobs and programs.'
    WHEN 'rejected' THEN 'Your account verification was not approved. Please review your submitted documents and try again.'
    WHEN 'pending'  THEN 'Your account is pending verification by PESO.'
    WHEN 'active'   THEN 'Your account is active. Welcome back!'
    WHEN 'inactive' THEN 'Your account has been deactivated. Please contact the PESO office for assistance.'
    ELSE 'Your account status is now ' || NEW.status::TEXT || '.'
    END
  END;

  PERFORM system.notify(
    NEW.id, 'account_status', 'Account Status Update', v_message,
    system.status_remarks(NEW.status::TEXT, NEW.status_remarks)
  );
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION system.notify_profile_status() FROM PUBLIC, anon, authenticated;

-- The 083 switch silences the notification for this update only
SELECT set_config('agsurjobs.company_member_access', 'on', true);

UPDATE core.profiles
SET status = 'approved'
WHERE role::TEXT IN ('municipal_peso', 'provincial_peso')
  AND (status IS NULL OR status::TEXT IN ('pending', 'active'));

SELECT set_config('agsurjobs.company_member_access', 'off', true);

COMMIT;
