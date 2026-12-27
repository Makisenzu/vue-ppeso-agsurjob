-- =============================================================================
-- Migration: 186_find_existing_peso_account.sql
-- Purpose:   Admin › Accounts › New account: is there already an account for this PESO office?
--            core.admin_find_peso_account(role, email, province, municipality) returns at most one row
--            per conflict:
--              'town'   a Municipal PESO account of the same town, whatever its status. Spelling
--                       variants match ("City of Bayugan" / "Bayugan City", "Sta. Josefa" / "Santa
--                       Josefa"); a town of another province with the same name does not.
--              'email'  any account signing in with this email.
--
-- Access: admin only (checked inside; SECURITY DEFINER to read auth.users).
-- Personal data: returns the found account's id and name. Notified events: none.
-- Depends on 034, 125. Safe to re-run.
-- =============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION core.admin_find_peso_account(
  p_role TEXT,
  p_email TEXT,
  p_province TEXT DEFAULT NULL,
  p_municipality TEXT DEFAULT NULL
)
RETURNS TABLE (conflict TEXT, profile_id UUID, account_name TEXT)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_town TEXT := regexp_replace(core.normalize_place(p_municipality), '^sta\.?\s+', 'santa ');
  v_province TEXT := nullif(lower(btrim(coalesce(p_province, ''))), '');
BEGIN
  IF NOT core.has_role('admin') THEN
    RAISE EXCEPTION 'Only administrators can look up accounts.' USING ERRCODE = '42501';
  END IF;

  IF p_role = 'municipal_peso' AND v_town IS NOT NULL THEN
    RETURN QUERY
    SELECT 'town'::TEXT, p.id, concat_ws(' ', p.firstname, p.lastname)
    FROM core.profiles p
    WHERE p.role = 'municipal_peso'
      AND regexp_replace(core.normalize_place(p.geographic), '^sta\.?\s+', 'santa ') = v_town
      -- An account without a province still serves the town of that name
      AND (v_province IS NULL OR nullif(lower(btrim(p.province)), '') IS NULL OR lower(btrim(p.province)) = v_province)
    ORDER BY p.created_at
    LIMIT 1;
  END IF;

  -- Supabase Auth stores emails in lowercase
  RETURN QUERY
  SELECT 'email'::TEXT, p.id, concat_ws(' ', p.firstname, p.lastname)
  FROM auth.users u
  LEFT JOIN core.profiles p ON p.id = u.id
  WHERE u.email = lower(btrim(p_email))
  LIMIT 1;
END;
$$;
REVOKE ALL ON FUNCTION core.admin_find_peso_account(TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.admin_find_peso_account(TEXT, TEXT, TEXT, TEXT) TO authenticated;

COMMIT;
