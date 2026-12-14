-- ════════════════════════════════════════════════════════════════════════════
-- 166 · Municipal PESO accounts cannot move themselves to another town
-- ════════════════════════════════════════════════════════════════════════════
-- A Municipal PESO account's core.profiles.geographic is the town it manages (migrations 125, 148, 156, 159
-- scope every row by it). Admin sets it. Until now the guard only protected role and status, so the account
-- could PATCH its own region / province / geographic and start reading another town's records.
--
-- core.guard_profile_privileged_columns (last defined in 083) now also refuses those three columns for a
-- municipal_peso account unless the caller is trusted (admin, service role, postgres). Barangay stays editable.
-- The function body is 083's, with the one new check added beside the role / status check.
-- ════════════════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION core.guard_profile_privileged_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_is_trusted BOOLEAN;
BEGIN
  v_is_trusted :=
    auth.role() = 'service_role'
    OR session_user IN ('postgres', 'supabase_admin')
    OR EXISTS (
      SELECT 1 FROM core.profiles
      WHERE id = auth.uid()
        AND role::TEXT = 'admin'
    );

  IF v_is_trusted THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF current_setting('agsurjobs.accepting_company_invitation', true) = 'on'
       AND NEW.id = auth.uid()
       AND NEW.role::TEXT = 'company_member' THEN
      RETURN NEW;
    END IF;

    IF NEW.role IS NULL OR NEW.role::TEXT NOT IN ('applicant', 'company_owner') THEN
      NEW.role := 'applicant';
    END IF;
    NEW.status := 'pending';
    RETURN NEW;
  END IF;

  IF pg_trigger_depth() > 1 THEN
    RETURN NEW;
  END IF;

  -- Locking / unlocking a member account (employers.set_member_account_access): status only
  IF current_setting('agsurjobs.company_member_access', true) = 'on'
     AND OLD.role::TEXT = 'company_member'
     AND NEW.role IS NOT DISTINCT FROM OLD.role THEN
    RETURN NEW;
  END IF;

  IF NEW.role IS DISTINCT FROM OLD.role OR NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'Not allowed to change account role or status.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  -- The town a Municipal PESO manages is set by admin only
  IF OLD.role::TEXT = 'municipal_peso'
     AND (
       NEW.geographic IS DISTINCT FROM OLD.geographic
       OR NEW.province IS DISTINCT FROM OLD.province
       OR NEW.region IS DISTINCT FROM OLD.region
     ) THEN
    RAISE EXCEPTION 'Not allowed to change the municipality of a Municipal PESO account.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION core.guard_profile_privileged_columns() FROM PUBLIC, anon, authenticated;
