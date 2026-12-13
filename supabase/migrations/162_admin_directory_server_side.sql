-- ════════════════════════════════════════════════════════════════════════════
-- 162 · Admin › System Directory reads one page, not ten whole tables
-- ════════════════════════════════════════════════════════════════════════════
-- The directory downloaded every jobseeker / employer profile plus every applicant record, requirement,
-- uploaded document, company, membership, profile picture and sign-in email, then filtered in the browser.
--
--   core.admin_directory_page        one page of jobseeker / employer accounts (name, location, status and
--                                    "has files" filters; sort), with the sign-in email and the total.
--                                    p_profile_id reads a single account (the details page opened by URL).
--   core.admin_directory_locations   the places those accounts are in, for the location filter lists
--   core.directory_has_documents     the "Submitted Files" test, also used by the filter
--
-- The app then reads the related rows for just the accounts on the page.
-- Admin only, like the page.
-- ════════════════════════════════════════════════════════════════════════════

-- Same rule as the directory's "Submitted Files" column: a jobseeker's uploaded requirement files; an
-- employer's files on its company's requirements, or uploaded by the account itself.
CREATE OR REPLACE FUNCTION core.directory_has_documents(p_profile_id UUID, p_role TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN p_role IN ('company_owner', 'company_member') THEN
      EXISTS (SELECT 1 FROM employers.employer_requirement_files f WHERE f.profile_id = p_profile_id)
      OR EXISTS (
        SELECT 1
        FROM employers.employer_requirement_files f
        JOIN employers.employer_requirements er ON er.id = f.employer_requirement_id
        WHERE f.profile_id IS NOT NULL
          AND er.employer_id = coalesce(
            (SELECT c.id FROM employers.companies c WHERE c.profile_id = p_profile_id ORDER BY c.id LIMIT 1),
            (SELECT m.company_id FROM employers.company_members m WHERE m.profile_id = p_profile_id ORDER BY m.id LIMIT 1)
          )
      )
    ELSE
      EXISTS (SELECT 1 FROM applicants.applicant_requirement_media m WHERE m.profiles_id = p_profile_id)
  END;
$$;

REVOKE ALL ON FUNCTION core.directory_has_documents(UUID, TEXT) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION core.admin_directory_page(
  p_search TEXT DEFAULT NULL,
  p_region TEXT DEFAULT NULL,
  p_province TEXT DEFAULT NULL,
  p_geographic TEXT DEFAULT NULL,
  p_barangay TEXT DEFAULT NULL,
  p_status TEXT DEFAULT NULL,
  p_has_documents BOOLEAN DEFAULT NULL,
  p_sort TEXT DEFAULT 'created_at',
  p_desc BOOLEAN DEFAULT true,
  p_limit INT DEFAULT 10,
  p_offset INT DEFAULT 0,
  p_profile_id UUID DEFAULT NULL
)
RETURNS TABLE (profile JSONB, email TEXT, total_count BIGINT)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_q TEXT := nullif(btrim(coalesce(p_search, '')), '');
  v_by_name BOOLEAN := p_sort = 'firstname';
  v_desc BOOLEAN := coalesce(p_desc, true);
BEGIN
  IF NOT core.has_role('admin') THEN
    RAISE EXCEPTION 'Only administrators can open the system directory.' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  WITH page AS (
    SELECT p.*, count(*) OVER () AS total
    FROM core.profiles p
    WHERE p.role::TEXT IN ('applicant', 'company_owner', 'company_member')
      AND (p_profile_id IS NULL OR p.id = p_profile_id)
      -- The name box filtered the first-name column
      AND (v_q IS NULL OR p.firstname ILIKE '%' || v_q || '%')
      AND (nullif(p_region, '') IS NULL OR p.region = p_region)
      AND (nullif(p_province, '') IS NULL OR p.province = p_province)
      AND (nullif(p_geographic, '') IS NULL OR p.geographic = p_geographic)
      AND (nullif(p_barangay, '') IS NULL OR p.barangay = p_barangay)
      AND (nullif(p_status, '') IS NULL OR p.status::TEXT = p_status)
      AND (p_has_documents IS NULL OR core.directory_has_documents(p.id, p.role::TEXT) = p_has_documents)
    ORDER BY
      CASE WHEN v_by_name AND NOT v_desc THEN lower(p.firstname) END ASC NULLS LAST,
      CASE WHEN v_by_name AND v_desc THEN lower(p.firstname) END DESC NULLS LAST,
      p.created_at DESC,
      p.id
    LIMIT least(greatest(coalesce(p_limit, 10), 1), 1000)
    OFFSET greatest(coalesce(p_offset, 0), 0)
  )
  SELECT to_jsonb(pg) - 'total', u.email::TEXT, pg.total
  FROM page pg
  LEFT JOIN auth.users u ON u.id = pg.id
  ORDER BY
    CASE WHEN v_by_name AND NOT v_desc THEN lower(pg.firstname) END ASC NULLS LAST,
    CASE WHEN v_by_name AND v_desc THEN lower(pg.firstname) END DESC NULLS LAST,
    pg.created_at DESC,
    pg.id;
END;
$$;

REVOKE ALL ON FUNCTION core.admin_directory_page(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, TEXT, BOOLEAN, INT, INT, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.admin_directory_page(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, TEXT, BOOLEAN, INT, INT, UUID) TO authenticated;

CREATE OR REPLACE FUNCTION core.admin_directory_locations()
RETURNS TABLE (region TEXT, province TEXT, geographic TEXT, barangay TEXT)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT core.has_role('admin') THEN
    RAISE EXCEPTION 'Only administrators can open the system directory.' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT DISTINCT p.region, p.province, p.geographic, p.barangay
  FROM core.profiles p
  WHERE p.role::TEXT IN ('applicant', 'company_owner', 'company_member');
END;
$$;

REVOKE ALL ON FUNCTION core.admin_directory_locations() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.admin_directory_locations() TO authenticated;
