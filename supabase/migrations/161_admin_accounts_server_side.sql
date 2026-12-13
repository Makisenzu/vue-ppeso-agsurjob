-- ════════════════════════════════════════════════════════════════════════════
-- 161 · Admin › Accounts and Geographic Data read pages and totals, not every account
-- ════════════════════════════════════════════════════════════════════════════
-- The Accounts table, the Geographic map and the Municipality page each downloaded every profile, every
-- profile picture row and every sign-in email, then filtered in the browser. Province-wide that is tens of
-- thousands of rows per visit.
--
--   core.admin_list_accounts      one page of accounts (search / role / status / sort), with the email and
--                                 latest picture of just those rows, and the total for the pager
--   core.admin_profile_locations  accounts counted per region / province / town / barangay, with up to 4
--                                 recent accounts per barangay for the map's avatar markers
--
-- Admin only (they read auth.users emails and every account), like the pages that call them.
-- ════════════════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION core.admin_list_accounts(
  p_search TEXT DEFAULT NULL,
  p_role TEXT DEFAULT NULL,
  p_status TEXT DEFAULT NULL,
  p_sort TEXT DEFAULT 'created_at',
  p_desc BOOLEAN DEFAULT true,
  p_limit INT DEFAULT 10,
  p_offset INT DEFAULT 0
)
RETURNS TABLE (profile JSONB, email TEXT, avatar_path TEXT, total_count BIGINT)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_q TEXT := nullif(btrim(coalesce(p_search, '')), '');
  v_sort TEXT := CASE WHEN p_sort IN ('firstname', 'email', 'username', 'created_at') THEN p_sort ELSE 'created_at' END;
  v_desc BOOLEAN := coalesce(p_desc, true);
BEGIN
  IF NOT core.has_role('admin') THEN
    RAISE EXCEPTION 'Only administrators can list accounts.' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  WITH matched AS (
    SELECT p.*, u.email::TEXT AS sign_in_email
    FROM core.profiles p
    LEFT JOIN auth.users u ON u.id = p.id
    WHERE (v_q IS NULL OR concat_ws(' ', p.firstname, p.middlename, p.lastname) ILIKE '%' || v_q || '%')
      AND (nullif(p_role, '') IS NULL OR p.role::TEXT = p_role)
      AND (nullif(p_status, '') IS NULL OR p.status::TEXT = p_status)
  ),
  page AS (
    SELECT m.*, count(*) OVER () AS total
    FROM matched m
    ORDER BY
      CASE WHEN NOT v_desc THEN
        CASE v_sort WHEN 'firstname' THEN lower(m.firstname) WHEN 'email' THEN lower(m.sign_in_email) WHEN 'username' THEN lower(m.username) END
      END ASC NULLS LAST,
      CASE WHEN v_desc THEN
        CASE v_sort WHEN 'firstname' THEN lower(m.firstname) WHEN 'email' THEN lower(m.sign_in_email) WHEN 'username' THEN lower(m.username) END
      END DESC NULLS LAST,
      CASE WHEN v_sort = 'created_at' AND NOT v_desc THEN m.created_at END ASC,
      m.created_at DESC,
      m.id
    LIMIT least(greatest(coalesce(p_limit, 10), 1), 1000)
    OFFSET greatest(coalesce(p_offset, 0), 0)
  )
  SELECT
    to_jsonb(pg) - 'sign_in_email' - 'total',
    pg.sign_in_email,
    (SELECT pm.path FROM core.profile_media pm
      WHERE pm.profile_id = pg.id
      ORDER BY pm.created_at DESC, pm.id
      LIMIT 1),
    pg.total
  FROM page pg
  ORDER BY
    CASE WHEN NOT v_desc THEN
      CASE v_sort WHEN 'firstname' THEN lower(pg.firstname) WHEN 'email' THEN lower(pg.sign_in_email) WHEN 'username' THEN lower(pg.username) END
    END ASC NULLS LAST,
    CASE WHEN v_desc THEN
      CASE v_sort WHEN 'firstname' THEN lower(pg.firstname) WHEN 'email' THEN lower(pg.sign_in_email) WHEN 'username' THEN lower(pg.username) END
    END DESC NULLS LAST,
    CASE WHEN v_sort = 'created_at' AND NOT v_desc THEN pg.created_at END ASC,
    pg.created_at DESC,
    pg.id;
END;
$$;

REVOKE ALL ON FUNCTION core.admin_list_accounts(TEXT, TEXT, TEXT, TEXT, BOOLEAN, INT, INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.admin_list_accounts(TEXT, TEXT, TEXT, TEXT, BOOLEAN, INT, INT) TO authenticated;

CREATE OR REPLACE FUNCTION core.admin_profile_locations()
RETURNS TABLE (region TEXT, province TEXT, geographic TEXT, barangay TEXT, total BIGINT, samples JSONB)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT core.has_role('admin') THEN
    RAISE EXCEPTION 'Only administrators can view account locations.' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  WITH ranked AS (
    SELECT
      p.id, p.region, p.province, p.geographic, p.barangay, p.firstname, p.middlename, p.lastname,
      p.username, p.role::TEXT AS role_name,
      count(*) OVER w AS place_total,
      row_number() OVER (w ORDER BY p.created_at DESC, p.id) AS rn
    FROM core.profiles p
    WINDOW w AS (PARTITION BY p.region, p.province, p.geographic, p.barangay)
  ),
  -- Only the 4 shown per barangay look up a picture
  shown AS (
    SELECT r.*,
      (SELECT pm.path FROM core.profile_media pm
        WHERE pm.profile_id = r.id
        ORDER BY pm.created_at DESC, pm.id
        LIMIT 1) AS picture_path
    FROM ranked r
    WHERE r.rn <= 4
  )
  SELECT
    s.region, s.province, s.geographic, s.barangay,
    max(s.place_total),
    jsonb_agg(
      jsonb_build_object(
        'id', s.id, 'firstname', s.firstname, 'middlename', s.middlename, 'lastname', s.lastname,
        'username', s.username, 'role', s.role_name, 'avatar_path', s.picture_path
      ) ORDER BY s.rn
    )
  FROM shown s
  GROUP BY s.region, s.province, s.geographic, s.barangay;
END;
$$;

REVOKE ALL ON FUNCTION core.admin_profile_locations() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.admin_profile_locations() TO authenticated;
