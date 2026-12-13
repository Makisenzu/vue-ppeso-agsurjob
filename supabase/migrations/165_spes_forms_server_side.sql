-- ════════════════════════════════════════════════════════════════════════════
-- 165 · SPES applicants: pages from the database instead of every SPES form
-- ════════════════════════════════════════════════════════════════════════════
-- The SPES Applicants table and the SPES beneficiaries page each downloaded every SPES form ever submitted.
--
--   applicants.spes_forms_page            one page of the Applicants table (name / status / municipality,
--                                         sorted by name, municipality, documents or date)
--   applicants.spes_form_municipalities   the municipalities on the forms, for the filter
--   esmdd.spes_enrollable_forms           approved forms not enrolled yet ("Add Beneficiary" and the draw queue)
--
-- The randomizer still reads every Pending form (a fair draw needs its whole pool), straight from the table.
-- SECURITY INVOKER: the tables' RLS decides what each office sees, exactly as the direct reads did.
-- ════════════════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION applicants.spes_forms_page(
  p_search TEXT DEFAULT NULL,
  p_status TEXT DEFAULT NULL,
  p_municipality TEXT DEFAULT NULL,
  p_document_keys TEXT[] DEFAULT '{}',
  p_sort TEXT DEFAULT 'created_at',
  p_desc BOOLEAN DEFAULT true,
  p_limit INT DEFAULT 10,
  p_offset INT DEFAULT 0
)
RETURNS TABLE (form JSONB, total_count BIGINT)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_q TEXT := lower(nullif(btrim(coalesce(p_search, '')), ''));
  v_desc BOOLEAN := coalesce(p_desc, true);
BEGIN
  RETURN QUERY
  WITH base AS (
    SELECT
      f AS form_row,
      f.id AS row_id,
      f.created_at AS added_at,
      -- formatSpesFormName: "Surname, First Middle"
      lower(concat_ws(', ',
        nullif(btrim(f.surname), ''),
        nullif(concat_ws(' ', nullif(btrim(f.first_name), ''), nullif(btrim(f.middle_name), '')), '')
      )) AS name_key,
      coalesce(f.municipality, '') AS town,
      (SELECT count(*) FROM unnest(coalesce(p_document_keys, '{}')) k
        WHERE coalesce((to_jsonb(f) ->> k)::BOOLEAN, false)) AS documents
    FROM applicants.spes_form f
    WHERE (nullif(p_status, '') IS NULL OR lower(coalesce(nullif(f.status, ''), 'Pending')) = lower(p_status))
      AND (nullif(p_municipality, '') IS NULL OR lower(coalesce(f.municipality, '')) = lower(p_municipality))
  ),
  matched AS (
    SELECT b.* FROM base b WHERE v_q IS NULL OR strpos(b.name_key, v_q) > 0
  ),
  page AS (
    SELECT m.*, count(*) OVER () AS total
    FROM matched m
    ORDER BY
      CASE WHEN NOT v_desc THEN CASE p_sort WHEN 'name' THEN m.name_key WHEN 'municipality' THEN lower(m.town) END END ASC,
      CASE WHEN v_desc THEN CASE p_sort WHEN 'name' THEN m.name_key WHEN 'municipality' THEN lower(m.town) END END DESC,
      CASE WHEN p_sort = 'documents' AND NOT v_desc THEN m.documents END ASC,
      CASE WHEN p_sort = 'documents' AND v_desc THEN m.documents END DESC,
      CASE WHEN p_sort = 'created_at' AND NOT v_desc THEN m.added_at END ASC,
      m.added_at DESC,
      m.row_id
    LIMIT least(greatest(coalesce(p_limit, 10), 1), 5000)
    OFFSET greatest(coalesce(p_offset, 0), 0)
  )
  SELECT to_jsonb(pg.form_row), pg.total
  FROM page pg
  ORDER BY
    CASE WHEN NOT v_desc THEN CASE p_sort WHEN 'name' THEN pg.name_key WHEN 'municipality' THEN lower(pg.town) END END ASC,
    CASE WHEN v_desc THEN CASE p_sort WHEN 'name' THEN pg.name_key WHEN 'municipality' THEN lower(pg.town) END END DESC,
    CASE WHEN p_sort = 'documents' AND NOT v_desc THEN pg.documents END ASC,
    CASE WHEN p_sort = 'documents' AND v_desc THEN pg.documents END DESC,
    CASE WHEN p_sort = 'created_at' AND NOT v_desc THEN pg.added_at END ASC,
    pg.added_at DESC,
    pg.row_id;
END;
$$;

GRANT EXECUTE ON FUNCTION applicants.spes_forms_page(TEXT, TEXT, TEXT, TEXT[], TEXT, BOOLEAN, INT, INT) TO authenticated;

CREATE OR REPLACE FUNCTION applicants.spes_form_municipalities()
RETURNS SETOF TEXT
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT DISTINCT btrim(f.municipality)
  FROM applicants.spes_form f
  WHERE nullif(btrim(f.municipality), '') IS NOT NULL
  ORDER BY 1;
$$;

GRANT EXECUTE ON FUNCTION applicants.spes_form_municipalities() TO authenticated;

CREATE OR REPLACE FUNCTION esmdd.spes_enrollable_forms()
RETURNS SETOF applicants.spes_form
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT f.*
  FROM applicants.spes_form f
  WHERE lower(f.status) = 'approved'
    AND NOT EXISTS (SELECT 1 FROM esmdd.spes s WHERE s.application_id = f.id)
  ORDER BY f.created_at DESC, f.id;
$$;

GRANT EXECUTE ON FUNCTION esmdd.spes_enrollable_forms() TO authenticated;
