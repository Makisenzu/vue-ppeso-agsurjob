-- 204: the GIP interns, SPES appointments and TUPAD batches lists are filtered, sorted, counted and paged in the
-- database, like the applicant lists (164-166). RLS applies: each office still reads only its own. Safe to run again.

-- ─── GIP interns ─────────────────────────────────────────────────────────────────────────────

CREATE INDEX IF NOT EXISTS idx_gips_newest ON esmdd.gips (created_at DESC, id);

-- End date of a deployment written as text, for interns with no appointment row: same formats as parsePeriodDates()
-- in gipHelper.ts. NULL when the text isn't a real date.
CREATE OR REPLACE FUNCTION esmdd.gip_period_end(p_period text, p_fallback_year integer)
 RETURNS date
 LANGUAGE plpgsql
 IMMUTABLE PARALLEL SAFE
 SET search_path TO ''
AS $function$
DECLARE
  v TEXT := regexp_replace(coalesce(p_period, ''), '^\s+|\s+$', '', 'g');
  m TEXT[];
  v_year INT;
  v_month INT;
  v_day INT;
BEGIN
  m := regexp_match(v, '^\d{1,2}/\d{1,2}/\d{4}\s*[-–]\s*(\d{1,2})/(\d{1,2})/(\d{4})$');
  IF m IS NOT NULL THEN
    v_month := m[1]; v_day := m[2]; v_year := m[3];
  ELSE
    m := regexp_match(v, '^\d{4}-\d{2}-\d{2}\s*(?:to|[-–])\s*(\d{4})-(\d{2})-(\d{2})$', 'i');
    IF m IS NOT NULL THEN
      v_year := m[1]; v_month := m[2]; v_day := m[3];
    ELSE
      m := regexp_match(v, '^[A-Za-z]+\s+\d{1,2}(?:,?\s+\d{4})?\s*[-–]\s*([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})$');
      IF m IS NOT NULL THEN
        v_month := coalesce(array_position(ARRAY['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'], left(lower(m[1]), 3)), 6);
        v_day := m[2]; v_year := m[3];
      ELSE
        m := regexp_match(v, '^[A-Za-z]+\s+\d{4}\s*[-–]\s*([A-Za-z]+)\s+(\d{4})$');
        IF m IS NOT NULL THEN
          v_month := coalesce(array_position(ARRAY['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'], left(lower(m[1]), 3)), 6);
          v_year := m[2];
          RETURN (make_date(v_year, v_month, 1) + INTERVAL '1 month - 1 day')::DATE;
        END IF;
        v_year := p_fallback_year; v_month := 6; v_day := 30;
      END IF;
    END IF;
  END IF;
  IF v_year < 1 OR v_month NOT BETWEEN 1 AND 12 OR v_day NOT BETWEEN 1 AND 31 THEN
    RETURN NULL;
  END IF;
  RETURN make_date(v_year, v_month, 1) + (v_day - 1);
END;
$function$;

-- One row per intern with what the registry table filters and searches on, worked out as mapToGipInternRecord() does
CREATE OR REPLACE VIEW esmdd.gip_intern_list WITH (security_invoker = true) AS
SELECT
  g.id,
  g.application_id,
  g.created_at,
  CASE WHEN f.name_parts <> '' THEN f.name_parts ELSE 'Intern ' || left(g.id::TEXT, 6) END AS full_name,
  'GIP-' || f.batch_year || '-' || upper(left(g.id::TEXT, 4)) AS code,
  f.municipality,
  f.barangay,
  f.course,
  f.gender,
  f.batch_year,
  p.program,
  coalesce(lp.tag, CASE WHEN f.remarks_text LIKE '%UPLAND%' THEN 'UPLAND' WHEN f.remarks_text LIKE '%WETLAND%' THEN 'WETLAND' ELSE 'LOWLAND' END) AS lpii_tag,
  st.status,
  coalesce(
    nullif(o.parts[1], ''),
    CASE WHEN p.program = 'PGAS' THEN 'Provincial PESO / PGAS Office' ELSE 'DOLE AgSur Field Office' END
  ) AS assigned_office,
  -- An ended or renewed term is never due; the rest go by the end date
  coalesce(due.days < 0, false) AS is_expired,
  coalesce(due.days BETWEEN 0 AND 30, false) AS is_expiring_soon
FROM esmdd.gips g
LEFT JOIN esmdd.gip_applicants ga ON ga.id = g.application_id
LEFT JOIN applicants.applicants a ON a.id = ga.applicant_id
CROSS JOIN LATERAL (
  SELECT
    concat_ws(' ',
      nullif(a.first_name, ''),
      CASE WHEN nullif(a.middle_name, '') IS NOT NULL THEN left(a.middle_name, 1) || '.' END,
      nullif(a.surname, ''),
      nullif(a.suffix, '')
    ) AS name_parts,
    CASE WHEN jsonb_typeof(a.address) = 'object' THEN coalesce(nullif(a.address ->> 'city_municipality', ''), nullif(a.address ->> 'municipality', ''),
      nullif(a.address ->> 'city', ''), nullif(a.address ->> 'geographic', ''), 'Agusan del Sur') ELSE 'Agusan del Sur' END AS municipality,
    CASE WHEN jsonb_typeof(a.address) = 'object' THEN coalesce(nullif(a.address ->> 'barangay', ''), 'N/A') ELSE 'N/A' END AS barangay,
    CASE
      WHEN jsonb_typeof(a.educational_background) = 'array' AND jsonb_array_length(a.educational_background) > 0
        THEN coalesce(nullif(a.educational_background -> -1 ->> 'course', ''), nullif(a.educational_background -> -1 ->> 'level', ''), 'College Graduate')
      WHEN jsonb_typeof(a.educational_background) = 'object' AND nullif(a.educational_background ->> 'course', '') IS NOT NULL
        THEN a.educational_background ->> 'course'
      ELSE 'General Course'
    END AS course,
    CASE WHEN lower(btrim(coalesce(a.sex, ''))) LIKE 'f%' OR lower(btrim(coalesce(a.sex, ''))) = 'woman' THEN 'Female' ELSE 'Male' END AS gender,
    extract(year FROM (coalesce(g.created_at, ga.created_at, a.created_at, now()) AT TIME ZONE 'Asia/Manila'))::INT AS batch_year,
    upper(coalesce(g.remarks, '') || ' ' || coalesce(array_to_string(ga.remarks, ' '), '')) AS remarks_text
  OFFSET 0
) f
CROSS JOIN LATERAL (
  SELECT coalesce(
    upper((regexp_match(coalesce(g.remarks, ''), '^\s*\[(PGAS|DOLE)\]', 'i'))[1]),
    CASE WHEN f.remarks_text LIKE '%DOLE%' THEN 'DOLE' ELSE 'PGAS' END
  ) AS program
  OFFSET 0
) p
CROSS JOIN LATERAL (
  SELECT CASE lower(s.raw)
    WHEN 'approved' THEN 'Active' WHEN 'active' THEN 'Active' WHEN 'hired' THEN 'Hired'
    WHEN 'resigned' THEN 'Resigned' WHEN 'rejected' THEN 'Resigned' ELSE s.raw END AS status
  FROM (SELECT coalesce(nullif(g.status, ''), nullif(ga.status, ''), 'Active') AS raw) s
) st
CROSS JOIN LATERAL (
  -- "[PGAS] Office | Supervisor: … | Period: … | Stipend: …"
  SELECT ARRAY(
    SELECT regexp_replace(x.part, '^\s+|\s+$', '', 'g')
    FROM regexp_split_to_table(regexp_replace(coalesce(g.remarks, ''), '^\[(PGAS|DOLE)\]\s*', '', 'i'), '\|') WITH ORDINALITY AS x (part, ord)
    ORDER BY x.ord
  ) AS parts
  OFFSET 0
) o
LEFT JOIN LATERAL (
  SELECT ap.end_date, ap.status
  FROM esmdd.gip_appointments ap
  WHERE ap.gip_id = g.id
  ORDER BY coalesce(nullif(ap.term_number, 0), 1) DESC, ap.id
  LIMIT 1
) ap ON true
CROSS JOIN LATERAL (
  SELECT CASE WHEN lower(btrim(coalesce(ap.status, st.status))) NOT IN ('completed', 'hired', 'resigned', 'terminated', 'renewed') THEN
    CASE WHEN ap.status IS NOT NULL OR ap.end_date IS NOT NULL THEN ap.end_date
      ELSE esmdd.gip_period_end(
        coalesce(
          (SELECT regexp_replace(o.parts[i], '^period:\s*', '', 'i') FROM generate_series(2, cardinality(o.parts)) i
           WHERE lower(o.parts[i]) LIKE 'period:%' ORDER BY i DESC LIMIT 1),
          'Jan ' || f.batch_year || ' - Jun ' || f.batch_year
        ),
        f.batch_year
      )
    END - (now() AT TIME ZONE 'Asia/Manila')::DATE
  END AS days
) due
LEFT JOIN LATERAL (
  SELECT b.lpii_tag::TEXT AS tag
  FROM public.barangays b
  WHERE b.lpii_tag IS NOT NULL AND nullif(b.name, '') IS NOT NULL AND lower(btrim(b.name)) = lower(btrim(f.barangay))
  ORDER BY b.id DESC
  LIMIT 1
) lp ON true;

-- One page of interns; p_ids reads given interns instead (a details page, an appointment record)
CREATE OR REPLACE FUNCTION esmdd.gip_interns_page(
  p_search text DEFAULT NULL, p_program text DEFAULT NULL, p_lpii text DEFAULT NULL, p_year integer DEFAULT NULL,
  p_gender text DEFAULT NULL, p_status text DEFAULT NULL, p_appointment text DEFAULT NULL,
  p_limit integer DEFAULT 8, p_offset integer DEFAULT 0, p_ids uuid[] DEFAULT NULL
)
 RETURNS TABLE(gip jsonb, application jsonb, applicant jsonb, appointments jsonb, total_count bigint)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  WITH matched AS (
    SELECT l.id, l.created_at
    FROM esmdd.gip_intern_list l
    WHERE (p_ids IS NULL OR l.id = ANY (p_ids))
      AND (nullif(p_program, '') IS NULL OR l.program = upper(btrim(p_program)))
      AND (nullif(p_lpii, '') IS NULL OR upper(l.lpii_tag) = upper(btrim(p_lpii)))
      AND (p_year IS NULL OR l.batch_year = p_year)
      AND (nullif(p_gender, '') IS NULL OR upper(l.gender) = upper(btrim(p_gender)))
      AND (nullif(p_status, '') IS NULL OR upper(btrim(l.status)) = upper(btrim(p_status)))
      AND CASE coalesce(p_appointment, '')
        WHEN 'EXPIRING' THEN l.is_expiring_soon
        WHEN 'EXPIRED' THEN l.is_expired
        WHEN 'ACTIVE' THEN l.status = 'Active'
        WHEN 'COMPLETED' THEN l.status IN ('Completed', 'Hired')
        ELSE true
      END
      AND (
        nullif(btrim(coalesce(p_search, '')), '') IS NULL
        OR strpos(
             lower(concat_ws(chr(31), l.full_name, l.code, l.municipality, l.barangay, l.assigned_office, l.course)),
             lower(btrim(p_search))
           ) > 0
      )
  ),
  page AS (
    SELECT m.*, count(*) OVER () AS total
    FROM matched m
    ORDER BY m.created_at DESC, m.id
    LIMIT least(greatest(coalesce(p_limit, 8), 1), 5000)
    OFFSET greatest(coalesce(p_offset, 0), 0)
  )
  SELECT
    to_jsonb(g),
    CASE WHEN ga.id IS NULL THEN NULL ELSE to_jsonb(ga) END,
    CASE WHEN a.id IS NULL THEN NULL ELSE to_jsonb(a) END,
    coalesce((
      SELECT jsonb_agg(to_jsonb(ap) ORDER BY ap.term_number DESC, ap.id) FROM esmdd.gip_appointments ap WHERE ap.gip_id = g.id
    ), '[]'::JSONB),
    pg.total
  FROM page pg
  JOIN esmdd.gips g ON g.id = pg.id
  LEFT JOIN esmdd.gip_applicants ga ON ga.id = g.application_id
  LEFT JOIN applicants.applicants a ON a.id = ga.applicant_id
  ORDER BY pg.created_at DESC, pg.id;
$function$;

-- The donuts, batch years and the appointments waiting for a decision, over every intern the office reads
CREATE OR REPLACE FUNCTION esmdd.gip_interns_summary()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  SELECT jsonb_build_object(
    'total', count(*),
    'expiring', count(*) FILTER (WHERE l.is_expiring_soon AND l.status = 'Active'),
    'expired', count(*) FILTER (WHERE l.is_expired AND l.status = 'Active'),
    'years', coalesce(jsonb_agg(DISTINCT l.batch_year), '[]'::JSONB),
    'pgas', jsonb_build_object(
      'LOWLAND', count(*) FILTER (WHERE l.program = 'PGAS' AND l.lpii_tag = 'LOWLAND'),
      'UPLAND', count(*) FILTER (WHERE l.program = 'PGAS' AND l.lpii_tag = 'UPLAND'),
      'WETLAND', count(*) FILTER (WHERE l.program = 'PGAS' AND l.lpii_tag = 'WETLAND')
    ),
    'dole', jsonb_build_object(
      'LOWLAND', count(*) FILTER (WHERE l.program = 'DOLE' AND l.lpii_tag = 'LOWLAND'),
      'UPLAND', count(*) FILTER (WHERE l.program = 'DOLE' AND l.lpii_tag = 'UPLAND'),
      'WETLAND', count(*) FILTER (WHERE l.program = 'DOLE' AND l.lpii_tag = 'WETLAND')
    )
  )
  FROM esmdd.gip_intern_list l;
$function$;

-- Which of these GIP applications can't be deployed again: already an intern, or the same name and town as an active one
CREATE OR REPLACE FUNCTION esmdd.gip_deployed_applications(p_application_ids uuid[])
 RETURNS SETOF uuid
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  WITH active AS MATERIALIZED (
    SELECT DISTINCT lower(btrim(i.full_name)) AS name, lower(btrim(i.municipality)) AS town
    FROM esmdd.gip_intern_list i
    WHERE i.status = 'Active'
  )
  SELECT l.id
  FROM esmdd.gip_applicant_list l
  WHERE l.id = ANY (p_application_ids)
    AND (l.is_deployed OR (lower(btrim(l.full_name)), lower(btrim(l.municipality))) IN (SELECT x.name, x.town FROM active x));
$function$;

-- ─── SPES appointments ───────────────────────────────────────────────────────────────────────

-- One SPES year's appointments, with the beneficiary (form and every yearly appointment) of the page's rows only
CREATE OR REPLACE FUNCTION esmdd.spes_appointments_page(
  p_year integer, p_search text DEFAULT NULL, p_status text DEFAULT NULL, p_sort text DEFAULT 'name',
  p_desc boolean DEFAULT false, p_limit integer DEFAULT 10, p_offset integer DEFAULT 0
)
 RETURNS TABLE(appointment jsonb, beneficiary jsonb, availment_number integer, total_count bigint)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  WITH base AS (
    SELECT
      ap.id, ap.spes_id, ap.start_date, ap.assigned_municipality,
      -- "Surname, First Middle" as the table shows it
      coalesce(nullif(concat_ws(', ', nullif(btrim(sf.surname), ''), nullif(concat_ws(' ', nullif(btrim(sf.first_name), ''), nullif(btrim(sf.middle_name), '')), '')), ''), '—') AS name,
      (SELECT count(*) FROM esmdd.spes_appointments x WHERE x.spes_id = ap.spes_id AND x.spes_year <= ap.spes_year)::INT AS availment,
      CASE
        WHEN ap.status <> 'Active' OR ap.end_date IS NULL THEN ap.status
        WHEN ap.end_date < (now() AT TIME ZONE 'Asia/Manila')::DATE THEN 'Expired'
        WHEN ap.end_date <= (now() AT TIME ZONE 'Asia/Manila')::DATE + 7 THEN 'Expiring Soon'
        ELSE 'Active'
      END AS display_status
    FROM esmdd.spes_appointments ap
    JOIN esmdd.spes s ON s.id = ap.spes_id
    LEFT JOIN applicants.spes_form sf ON sf.id = s.application_id
    WHERE ap.spes_year = p_year
  ),
  page AS (
    SELECT b.*, count(*) OVER () AS total,
      row_number() OVER (
        ORDER BY
          CASE WHEN NOT p_desc THEN CASE p_sort WHEN 'assignment' THEN lower(b.assigned_municipality) WHEN 'name' THEN lower(b.name) END END ASC NULLS LAST,
          CASE WHEN p_desc THEN CASE p_sort WHEN 'assignment' THEN lower(b.assigned_municipality) WHEN 'name' THEN lower(b.name) END END DESC NULLS LAST,
          CASE WHEN NOT p_desc THEN CASE p_sort WHEN 'availment' THEN b.availment WHEN 'period' THEN b.start_date - DATE '2000-01-01' END END ASC NULLS LAST,
          CASE WHEN p_desc THEN CASE p_sort WHEN 'availment' THEN b.availment WHEN 'period' THEN b.start_date - DATE '2000-01-01' END END DESC NULLS LAST,
          lower(b.name), b.id
      ) AS pos
    FROM base b
    WHERE (nullif(p_status, '') IS NULL OR b.display_status = p_status)
      AND (nullif(btrim(coalesce(p_search, '')), '') IS NULL OR strpos(lower(b.name), lower(btrim(p_search))) > 0)
    ORDER BY pos
    LIMIT least(greatest(coalesce(p_limit, 10), 1), 100)
    OFFSET greatest(coalesce(p_offset, 0), 0)
  )
  SELECT
    to_jsonb(ap),
    to_jsonb(s) || jsonb_build_object(
      'spes_form', CASE WHEN sf.id IS NULL THEN NULL ELSE to_jsonb(sf) END,
      'appointments', (SELECT jsonb_agg(to_jsonb(x) ORDER BY x.spes_year DESC) FROM esmdd.spes_appointments x WHERE x.spes_id = s.id)
    ),
    pg.availment,
    pg.total
  FROM page pg
  JOIN esmdd.spes_appointments ap ON ap.id = pg.id
  JOIN esmdd.spes s ON s.id = pg.spes_id
  LEFT JOIN applicants.spes_form sf ON sf.id = s.application_id
  ORDER BY pg.pos;
$function$;

CREATE OR REPLACE FUNCTION esmdd.spes_appointments_summary(p_year integer)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  SELECT jsonb_build_object(
    'appointed', count(*),
    'active', count(*) FILTER (WHERE ap.status = 'Active'),
    'completed', count(*) FILTER (WHERE ap.status = 'Completed'),
    'returning', count(*) FILTER (WHERE EXISTS (SELECT 1 FROM esmdd.spes_appointments x WHERE x.spes_id = ap.spes_id AND x.spes_year < ap.spes_year)),
    'expired', count(*) FILTER (WHERE ap.status = 'Active' AND ap.end_date < (now() AT TIME ZONE 'Asia/Manila')::DATE),
    'expiringSoon', count(*) FILTER (WHERE ap.status = 'Active' AND ap.end_date BETWEEN (now() AT TIME ZONE 'Asia/Manila')::DATE AND (now() AT TIME ZONE 'Asia/Manila')::DATE + 7),
    'years', coalesce((SELECT jsonb_agg(DISTINCT y.spes_year) FROM esmdd.spes_appointments y), '[]'::JSONB)
  )
  FROM esmdd.spes_appointments ap
  JOIN esmdd.spes s ON s.id = ap.spes_id
  WHERE ap.spes_year = p_year;
$function$;

-- Appoint picker: former beneficiaries without an appointment in the year, matching the search
CREATE OR REPLACE FUNCTION esmdd.spes_reappointable_search(p_year integer, p_search text DEFAULT NULL, p_limit integer DEFAULT 100)
 RETURNS SETOF jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  SELECT to_jsonb(s) || jsonb_build_object(
    'spes_form', CASE WHEN sf.id IS NULL THEN NULL ELSE to_jsonb(sf) END,
    'appointments', coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY x.spes_year DESC) FROM esmdd.spes_appointments x WHERE x.spes_id = s.id), '[]'::JSONB)
  )
  FROM esmdd.spes s
  LEFT JOIN applicants.spes_form sf ON sf.id = s.application_id
  WHERE NOT EXISTS (SELECT 1 FROM esmdd.spes_appointments x WHERE x.spes_id = s.id AND x.spes_year = p_year)
    AND (nullif(btrim(coalesce(p_search, '')), '') IS NULL
         OR NOT EXISTS (
           SELECT 1 FROM regexp_split_to_table(lower(btrim(p_search)), '\s+') w
           WHERE strpos(lower(concat_ws(' ', sf.surname, sf.first_name, sf.middle_name)), w) = 0
         ))
  ORDER BY s.created_at DESC, s.id
  LIMIT least(greatest(coalesce(p_limit, 100), 1), 200);
$function$;

-- Appoint picker: approved forms not enrolled yet (spes_enrollable_forms) with every word typed in the name; p_ids reads given forms
CREATE OR REPLACE FUNCTION esmdd.spes_enrollable_search(p_search text DEFAULT NULL, p_ids uuid[] DEFAULT NULL, p_limit integer DEFAULT 100)
 RETURNS SETOF applicants.spes_form
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  SELECT f.*
  FROM esmdd.spes_enrollable_forms() f
  WHERE (p_ids IS NULL OR f.id = ANY (p_ids))
    AND (nullif(btrim(coalesce(p_search, '')), '') IS NULL
         OR NOT EXISTS (
           SELECT 1 FROM regexp_split_to_table(lower(btrim(p_search)), '\s+') w
           WHERE strpos(lower(concat_ws(' ', f.surname, f.first_name, f.middle_name)), w) = 0
         ))
  ORDER BY f.created_at DESC, f.id
  LIMIT least(greatest(coalesce(p_limit, 100), 1), 1000);
$function$;

-- ─── TUPAD batches ───────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION esmdd.tupad_batches_page(
  p_search text DEFAULT NULL, p_status text DEFAULT NULL, p_sort text DEFAULT 'created_at', p_desc boolean DEFAULT true,
  p_limit integer DEFAULT 10, p_offset integer DEFAULT 0
)
 RETURNS TABLE(batch jsonb, member_count integer, total_count bigint)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  WITH matched AS (
    SELECT b.id, b.edl_number, b.start_date, b.created_at,
      CASE WHEN p_sort = 'member_count' THEN (SELECT count(*) FROM esmdd.tupad t WHERE t.batch_id = b.id)::INT END AS members
    FROM esmdd.tupad_batch b
    WHERE (nullif(p_status, '') IS NULL OR b.status::TEXT = p_status)
      AND (nullif(btrim(coalesce(p_search, '')), '') IS NULL OR strpos(lower(b.edl_number), lower(btrim(p_search))) > 0)
  ),
  page AS (
    SELECT m.*, count(*) OVER () AS total,
      row_number() OVER (
        ORDER BY
          CASE WHEN NOT p_desc AND p_sort = 'edl_number' THEN lower(m.edl_number) END ASC NULLS LAST,
          CASE WHEN p_desc AND p_sort = 'edl_number' THEN lower(m.edl_number) END DESC NULLS LAST,
          CASE WHEN NOT p_desc THEN CASE p_sort WHEN 'member_count' THEN m.members WHEN 'period' THEN coalesce(m.start_date - DATE '2000-01-01', -100000) END END ASC NULLS LAST,
          CASE WHEN p_desc THEN CASE p_sort WHEN 'member_count' THEN m.members WHEN 'period' THEN coalesce(m.start_date - DATE '2000-01-01', -100000) END END DESC NULLS LAST,
          CASE WHEN NOT p_desc AND p_sort = 'created_at' THEN m.created_at END ASC,
          m.created_at DESC, m.id
      ) AS pos
    FROM matched m
    ORDER BY pos
    LIMIT least(greatest(coalesce(p_limit, 10), 1), 100)
    OFFSET greatest(coalesce(p_offset, 0), 0)
  )
  SELECT to_jsonb(b), (SELECT count(*) FROM esmdd.tupad t WHERE t.batch_id = b.id)::INT, pg.total
  FROM page pg
  JOIN esmdd.tupad_batch b ON b.id = pg.id
  ORDER BY pg.pos;
$function$;

CREATE OR REPLACE FUNCTION esmdd.tupad_batches_summary()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  SELECT jsonb_build_object(
    'batches', (SELECT count(*) FROM esmdd.tupad_batch),
    'openBatches', (SELECT count(*) FROM esmdd.tupad_batch b WHERE b.status::TEXT IN ('Pending', 'Ongoing')),
    'engaged', (SELECT count(*) FROM esmdd.tupad t JOIN esmdd.tupad_batch b ON b.id = t.batch_id)
  );
$function$;

-- ─── Grants ──────────────────────────────────────────────────────────────────────────────────

REVOKE ALL ON esmdd.gip_intern_list FROM PUBLIC, anon;
GRANT SELECT ON esmdd.gip_intern_list TO authenticated;

DO $$
DECLARE
  f REGPROCEDURE;
BEGIN
  FOR f IN
    SELECT p.oid::REGPROCEDURE FROM pg_proc p
    WHERE p.pronamespace = 'esmdd'::REGNAMESPACE
      AND p.proname IN ('gip_period_end', 'gip_interns_page', 'gip_interns_summary', 'gip_deployed_applications', 'spes_appointments_page',
                        'spes_appointments_summary', 'spes_reappointable_search', 'spes_enrollable_search', 'tupad_batches_page', 'tupad_batches_summary')
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', f);
  END LOOP;
END $$;
