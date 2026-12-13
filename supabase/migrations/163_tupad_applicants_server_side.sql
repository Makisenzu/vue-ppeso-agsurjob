-- ════════════════════════════════════════════════════════════════════════════
-- 163 · TUPAD applicants: pages from the database instead of the whole program
-- ════════════════════════════════════════════════════════════════════════════
-- The TUPAD Applicants table, the batches page and a batch's "Add beneficiaries" picker each downloaded every
-- TUPAD applicant, then their registry records 150 ids per request, and filtered in the browser.
--
--   esmdd.tupad_applicants_page          one page (search / status / town or barangay / sort), each row with
--                                        its registry record; also the batch picker's list (p_for_batch_id:
--                                        not Rejected, not in that batch, not Active in another)
--   esmdd.tupad_applicant_place_options  the towns (or, for a Municipal PESO, barangays) for the filter
--
-- SECURITY INVOKER: the tables' RLS decides what each office sees, exactly as the direct reads did.
-- ════════════════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION esmdd.tupad_applicants_page(
  p_search TEXT DEFAULT NULL,
  p_status TEXT DEFAULT NULL,
  p_place TEXT DEFAULT NULL,
  p_by_barangay BOOLEAN DEFAULT false,
  p_document_options TEXT[] DEFAULT '{}',
  p_sort TEXT DEFAULT 'created_at',
  p_desc BOOLEAN DEFAULT true,
  p_limit INT DEFAULT 10,
  p_offset INT DEFAULT 0,
  p_for_batch_id UUID DEFAULT NULL
)
RETURNS TABLE (tupad_applicant JSONB, applicant JSONB, total_count BIGINT)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_q TEXT := nullif(btrim(coalesce(p_search, '')), '');
  v_desc BOOLEAN := coalesce(p_desc, true);
BEGIN
  RETURN QUERY
  WITH base AS (
    SELECT
      t AS tupad_row,
      a AS registry_row,
      -- What the table shows: "Surname, First M." and the town / barangay of the registry address
      lower(concat_ws(' ', a.surname, a.first_name, a.middle_name, a.suffix)) AS name_key,
      CASE WHEN a.id IS NULL THEN '—'
           WHEN coalesce(p_by_barangay, false) THEN coalesce(nullif(nullif(a.address ->> 'barangay', ''), 'N/A'), '—')
           ELSE applicants.applicant_municipality(a.address)
      END AS place,
      (SELECT count(*) FROM unnest(t.doc_submitted) d WHERE d = ANY (coalesce(p_document_options, '{}'))) AS documents,
      t.monthly_income AS income,
      t.created_at AS applied_at,
      t.id AS row_id
    FROM esmdd.tupad_applicants t
    LEFT JOIN applicants.applicants a ON a.id = t.applicant_id
    WHERE (nullif(p_status, '') IS NULL OR t.status::TEXT = p_status)
      AND (
        p_for_batch_id IS NULL
        OR (
          t.status::TEXT <> 'Rejected'
          AND NOT EXISTS (SELECT 1 FROM esmdd.tupad m WHERE m.tupad_applicant_id = t.id AND m.batch_id = p_for_batch_id)
          AND NOT EXISTS (SELECT 1 FROM esmdd.tupad m WHERE m.tupad_applicant_id = t.id AND m.status::TEXT = 'Active')
        )
      )
  ),
  matched AS (
    SELECT r.*
    FROM base r
    WHERE (nullif(p_place, '') IS NULL OR r.place = p_place)
      AND (v_q IS NULL OR (r.name_key || ' ' || lower(r.place)) LIKE '%' || lower(v_q) || '%')
  ),
  page AS (
    SELECT m.*, count(*) OVER () AS total
    FROM matched m
    ORDER BY
      CASE WHEN NOT v_desc THEN CASE p_sort WHEN 'name' THEN m.name_key WHEN 'municipality' THEN lower(m.place) END END ASC NULLS LAST,
      CASE WHEN v_desc THEN CASE p_sort WHEN 'name' THEN m.name_key WHEN 'municipality' THEN lower(m.place) END END DESC NULLS LAST,
      CASE WHEN NOT v_desc THEN CASE p_sort WHEN 'monthly_income' THEN m.income::NUMERIC WHEN 'documents' THEN m.documents::NUMERIC END END ASC NULLS LAST,
      CASE WHEN v_desc THEN CASE p_sort WHEN 'monthly_income' THEN m.income::NUMERIC WHEN 'documents' THEN m.documents::NUMERIC END END DESC NULLS LAST,
      CASE WHEN p_sort = 'created_at' AND NOT v_desc THEN m.applied_at END ASC,
      m.applied_at DESC,
      m.row_id
    LIMIT least(greatest(coalesce(p_limit, 10), 1), 1000)
    OFFSET greatest(coalesce(p_offset, 0), 0)
  )
  SELECT
    to_jsonb(pg.tupad_row),
    CASE WHEN (pg.registry_row).id IS NULL THEN NULL ELSE
      jsonb_build_object(
        'id', (pg.registry_row).id,
        'profile_id', (pg.registry_row).profile_id,
        'first_name', (pg.registry_row).first_name,
        'middle_name', (pg.registry_row).middle_name,
        'surname', (pg.registry_row).surname,
        'suffix', (pg.registry_row).suffix,
        'sex', (pg.registry_row).sex,
        'date_of_birth', (pg.registry_row).date_of_birth,
        'age', (pg.registry_row).age,
        'contact_numbers', (pg.registry_row).contact_numbers,
        'address', (pg.registry_row).address
      )
    END,
    pg.total
  FROM page pg
  ORDER BY
    CASE WHEN NOT v_desc THEN CASE p_sort WHEN 'name' THEN pg.name_key WHEN 'municipality' THEN lower(pg.place) END END ASC NULLS LAST,
    CASE WHEN v_desc THEN CASE p_sort WHEN 'name' THEN pg.name_key WHEN 'municipality' THEN lower(pg.place) END END DESC NULLS LAST,
    CASE WHEN NOT v_desc THEN CASE p_sort WHEN 'monthly_income' THEN pg.income::NUMERIC WHEN 'documents' THEN pg.documents::NUMERIC END END ASC NULLS LAST,
    CASE WHEN v_desc THEN CASE p_sort WHEN 'monthly_income' THEN pg.income::NUMERIC WHEN 'documents' THEN pg.documents::NUMERIC END END DESC NULLS LAST,
    CASE WHEN p_sort = 'created_at' AND NOT v_desc THEN pg.applied_at END ASC,
    pg.applied_at DESC,
    pg.row_id;
END;
$$;

GRANT EXECUTE ON FUNCTION esmdd.tupad_applicants_page(TEXT, TEXT, TEXT, BOOLEAN, TEXT[], TEXT, BOOLEAN, INT, INT, UUID) TO authenticated;

CREATE OR REPLACE FUNCTION esmdd.tupad_applicant_place_options(p_by_barangay BOOLEAN DEFAULT false)
RETURNS SETOF TEXT
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT DISTINCT
    CASE WHEN coalesce(p_by_barangay, false) THEN nullif(nullif(a.address ->> 'barangay', ''), 'N/A')
         ELSE applicants.applicant_municipality(a.address)
    END AS place
  FROM esmdd.tupad_applicants t
  JOIN applicants.applicants a ON a.id = t.applicant_id
  ORDER BY 1;
$$;

GRANT EXECUTE ON FUNCTION esmdd.tupad_applicant_place_options(BOOLEAN) TO authenticated;
