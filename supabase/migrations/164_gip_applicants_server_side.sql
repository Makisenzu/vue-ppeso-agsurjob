-- ════════════════════════════════════════════════════════════════════════════
-- 164 · GIP applicants: pages, counts and the priority ranking from the database
-- ════════════════════════════════════════════════════════════════════════════
-- The GIP Applicants page, the Deploy Intern picker and the Priority Applicants page each downloaded every
-- GIP application, every registry record behind them (whole rows, 150 ids per request), every priority
-- score and every barangay, then filtered, ranked and counted in the browser.
--
--   esmdd.gip_applicant_list         one row per application with the fields the pages show and filter on,
--                                    worked out exactly as mapToGipApplicantRecord (gipHelper.ts) does, and
--                                    the priority score parts (same formula as gip_applicant_priority_scores)
--   esmdd.gip_applicants_page        one page (search / tab / LPII / month / year / sex / available / score),
--                                    or the applications with given ids; whole rows for the page only
--   esmdd.gip_applicants_summary     the status and LPII donuts, the batch years and the total
--   esmdd.gip_priority_page          one page of the ranking (applicants without an appointment)
--   esmdd.gip_priority_summary       the ranking's totals and its municipalities
--
-- All SECURITY INVOKER: the tables' RLS decides what each office sees, exactly as the direct reads did.
-- ════════════════════════════════════════════════════════════════════════════

CREATE OR REPLACE VIEW esmdd.gip_applicant_list
WITH (security_invoker = true)
AS
SELECT
  ga.id,
  ga.applicant_id,
  ga.created_at AS application_created_at,
  f.created_date,
  coalesce(nullif(ga.status, ''), 'Pending') AS status,
  CASE WHEN f.name_parts <> '' THEN f.name_parts ELSE 'Applicant ' || left(ga.id::TEXT, 6) END AS full_name,
  'GIP-APP-' || f.batch_year || '-' || upper(left(ga.id::TEXT, 4)) AS code,
  ad.municipality,
  ad.barangay,
  coalesce(lp.tag, 'LOWLAND') AS lpii_tag,
  f.course,
  f.gender,
  f.batch_year,
  coalesce(nullif(a.contact_numbers[1], ''), nullif(a.email, ''), 'N/A') AS contact,
  CASE
    WHEN a.assessment_date IS NOT NULL THEN extract(MONTH FROM a.assessment_date)::INT
    ELSE extract(MONTH FROM f.created_date AT TIME ZONE 'Asia/Manila')::INT
  END AS month_no,
  -- Deployed: a GIP intern record points at this application
  EXISTS (SELECT 1 FROM esmdd.gips g WHERE g.application_id = ga.id) AS is_deployed,
  -- Appointed: that intern record holds an appointment (any term, any status) — out of the ranking
  EXISTS (
    SELECT 1 FROM esmdd.gips g JOIN esmdd.gip_appointments ap ON ap.gip_id = g.id WHERE g.application_id = ga.id
  ) AS is_appointed,
  s.status_score,
  s.academic_score,
  s.eligibility_score,
  s.cert_score,
  s.poverty_score,
  s.unemployment_score,
  s.status_score + s.academic_score + s.eligibility_score + s.cert_score + s.poverty_score + s.unemployment_score
    AS total_priority_score
FROM esmdd.gip_applicants ga
LEFT JOIN applicants.applicants a ON a.id = ga.applicant_id
-- parseApplicantAddress
CROSS JOIN LATERAL (
  SELECT
    CASE WHEN jsonb_typeof(a.address) = 'object' THEN coalesce(
      nullif(a.address ->> 'city_municipality', ''), nullif(a.address ->> 'municipality', ''),
      nullif(a.address ->> 'city', ''), nullif(a.address ->> 'geographic', ''), 'Agusan del Sur'
    ) ELSE 'Agusan del Sur' END AS municipality,
    CASE WHEN jsonb_typeof(a.address) = 'object' THEN coalesce(nullif(a.address ->> 'barangay', ''), 'N/A')
         ELSE 'N/A' END AS barangay
) ad
CROSS JOIN LATERAL (
  SELECT
    coalesce(ga.created_at, a.created_at, now()) AS created_date,
    extract(YEAR FROM coalesce(ga.created_at, a.created_at, now()) AT TIME ZONE 'Asia/Manila')::INT AS batch_year,
    concat_ws(' ',
      nullif(a.first_name, ''),
      CASE WHEN nullif(a.middle_name, '') IS NOT NULL THEN left(a.middle_name, 1) || '.' END,
      nullif(a.surname, ''),
      nullif(a.suffix, '')
    ) AS name_parts,
    -- parseApplicantCourse
    CASE
      WHEN jsonb_typeof(a.educational_background) = 'array' AND jsonb_array_length(a.educational_background) > 0
        THEN coalesce(
          nullif(a.educational_background -> -1 ->> 'course', ''),
          nullif(a.educational_background -> -1 ->> 'level', ''),
          'College Graduate'
        )
      WHEN jsonb_typeof(a.educational_background) = 'object' AND nullif(a.educational_background ->> 'course', '') IS NOT NULL
        THEN a.educational_background ->> 'course'
      ELSE 'General Course'
    END AS course,
    CASE WHEN lower(btrim(coalesce(a.sex, ''))) LIKE 'f%' OR lower(btrim(coalesce(a.sex, ''))) = 'woman'
         THEN 'Female' ELSE 'Male' END AS gender
) f
-- The barangay's LPII tag; a name in more than one town takes the last barangay row, as the old lookup map did
LEFT JOIN LATERAL (
  SELECT b.lpii_tag::TEXT AS tag
  FROM public.barangays b
  WHERE b.lpii_tag IS NOT NULL
    AND nullif(b.name, '') IS NOT NULL
    AND lower(btrim(b.name)) = lower(btrim(ad.barangay))
  ORDER BY b.id DESC
  LIMIT 1
) lp ON true
-- Priority score parts: the formula of esmdd.gip_applicant_priority_scores
LEFT JOIN LATERAL (
  SELECT
    CASE WHEN a.currently_in_school = true THEN 15
         WHEN a.unemployed_reason ILIKE '%fresh grad%' THEN 15
         ELSE 0 END AS status_score,
    CASE WHEN a.educational_background IS NOT NULL AND EXISTS (
           SELECT 1 FROM jsonb_array_elements(a.educational_background) elem(value)
           WHERE (elem.value ->> 'awards') IS NOT NULL AND btrim(elem.value ->> 'awards') <> ''
         ) THEN 15 ELSE 0 END AS academic_score,
    CASE WHEN a.eligibilities IS NOT NULL AND jsonb_array_length(a.eligibilities) > 0 AND EXISTS (
           SELECT 1 FROM jsonb_array_elements(a.eligibilities) el(value)
           WHERE (el.value ->> 'eligibility_title') IS NOT NULL AND btrim(el.value ->> 'eligibility_title') <> ''
         ) THEN 10 ELSE 0 END AS eligibility_score,
    CASE WHEN a.vocational_trainings IS NOT NULL AND EXISTS (
           SELECT 1 FROM jsonb_array_elements(a.vocational_trainings) vt(value)
           WHERE ((vt.value ->> 'certificates_received') IS NOT NULL AND btrim(vt.value ->> 'certificates_received') <> '')
              OR ((vt.value ->> 'course_training_title') IS NOT NULL AND btrim(vt.value ->> 'course_training_title') <> '')
         ) THEN 10 ELSE 0 END AS cert_score,
    CASE WHEN (a.address ->> 'municipality') = ANY (ARRAY['Loreto', 'Bayugan', 'Esperanza', 'San Francisco', 'La Paz'])
         THEN 25 ELSE 10 END AS poverty_score,
    CASE WHEN (a.address ->> 'municipality') = ANY (ARRAY['Talacogon', 'Rosario', 'Veruela', 'Sibagat', 'San Francisco'])
         THEN 25 ELSE 10 END AS unemployment_score
) s ON a.id IS NOT NULL;

REVOKE ALL ON esmdd.gip_applicant_list FROM anon;
GRANT SELECT ON esmdd.gip_applicant_list TO authenticated;

-- ─── One page of GIP applicants ───
CREATE OR REPLACE FUNCTION esmdd.gip_applicants_page(
  p_search TEXT DEFAULT NULL,
  p_status TEXT DEFAULT NULL,
  p_lpii TEXT DEFAULT NULL,
  p_month INT DEFAULT NULL,
  p_year INT DEFAULT NULL,
  p_gender TEXT DEFAULT NULL,
  p_available_only BOOLEAN DEFAULT false,
  p_min_score INT DEFAULT NULL,
  p_sort TEXT DEFAULT 'created_at',
  p_limit INT DEFAULT 8,
  p_offset INT DEFAULT 0,
  p_ids UUID[] DEFAULT NULL
)
RETURNS TABLE (application JSONB, applicant JSONB, priority JSONB, is_deployed BOOLEAN, total_count BIGINT)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  WITH ranked AS (
    -- priorityRank: place among every scored application (score high to low)
    SELECT l.*,
           CASE WHEN l.total_priority_score IS NULL THEN NULL
                ELSE row_number() OVER (ORDER BY l.total_priority_score DESC NULLS LAST, l.id) END AS priority_rank
    FROM esmdd.gip_applicant_list l
  ),
  matched AS (
    SELECT r.*
    FROM ranked r
    WHERE (p_ids IS NULL OR r.id = ANY (p_ids) OR r.applicant_id = ANY (p_ids))
      AND (nullif(p_status, '') IS NULL OR upper(btrim(r.status)) = upper(btrim(p_status)))
      AND (nullif(p_lpii, '') IS NULL OR upper(r.lpii_tag) = upper(btrim(p_lpii)))
      AND (p_month IS NULL OR r.month_no = p_month)
      AND (p_year IS NULL OR r.batch_year = p_year)
      AND (nullif(p_gender, '') IS NULL OR upper(r.gender) = upper(btrim(p_gender)))
      AND (NOT coalesce(p_available_only, false) OR NOT r.is_deployed)
      AND (p_min_score IS NULL OR coalesce(r.total_priority_score, 0) >= p_min_score)
      AND (
        nullif(btrim(coalesce(p_search, '')), '') IS NULL
        OR strpos(
             lower(concat_ws(chr(31), r.full_name, r.code, r.municipality, r.barangay, r.course, r.contact)),
             lower(btrim(p_search))
           ) > 0
      )
  ),
  page AS (
    SELECT m.*, count(*) OVER () AS total
    FROM matched m
    ORDER BY
      CASE WHEN p_sort = 'priority' THEN coalesce(m.total_priority_score, 0) END DESC NULLS LAST,
      m.application_created_at DESC NULLS LAST,
      m.id
    LIMIT least(greatest(coalesce(p_limit, 8), 1), 5000)
    OFFSET greatest(coalesce(p_offset, 0), 0)
  )
  SELECT
    to_jsonb(ga),
    CASE WHEN a.id IS NULL THEN NULL ELSE to_jsonb(a) END,
    CASE WHEN pg.total_priority_score IS NULL THEN NULL ELSE jsonb_build_object(
      'total', pg.total_priority_score,
      'rank', pg.priority_rank,
      'status', pg.status_score,
      'academic', pg.academic_score,
      'eligibility', pg.eligibility_score,
      'cert', pg.cert_score,
      'poverty', pg.poverty_score,
      'unemployment', pg.unemployment_score
    ) END,
    pg.is_deployed,
    pg.total
  FROM page pg
  JOIN esmdd.gip_applicants ga ON ga.id = pg.id
  LEFT JOIN applicants.applicants a ON a.id = ga.applicant_id
  ORDER BY
    CASE WHEN p_sort = 'priority' THEN coalesce(pg.total_priority_score, 0) END DESC NULLS LAST,
    pg.application_created_at DESC NULLS LAST,
    pg.id;
$$;

GRANT EXECUTE ON FUNCTION esmdd.gip_applicants_page(TEXT, TEXT, TEXT, INT, INT, TEXT, BOOLEAN, INT, TEXT, INT, INT, UUID[]) TO authenticated;

-- ─── The applicants page's donuts, years and total ───
CREATE OR REPLACE FUNCTION esmdd.gip_applicants_summary()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'total', count(*),
    'status', jsonb_build_object(
      'hired', count(*) FILTER (WHERE lower(btrim(l.status)) IN ('hired', 'deployed')),
      'pending', count(*) FILTER (WHERE lower(btrim(l.status)) = 'pending'),
      'approved', count(*) FILTER (WHERE lower(btrim(l.status)) = 'approved'),
      'rejected', count(*) FILTER (WHERE lower(btrim(l.status)) = 'rejected')
    ),
    'lpii', jsonb_build_object(
      'overall', jsonb_build_object(
        'LOWLAND', count(*) FILTER (WHERE l.lpii_tag = 'LOWLAND'),
        'UPLAND', count(*) FILTER (WHERE l.lpii_tag = 'UPLAND'),
        'WETLAND', count(*) FILTER (WHERE l.lpii_tag = 'WETLAND')
      ),
      'male', jsonb_build_object(
        'LOWLAND', count(*) FILTER (WHERE l.lpii_tag = 'LOWLAND' AND l.gender = 'Male'),
        'UPLAND', count(*) FILTER (WHERE l.lpii_tag = 'UPLAND' AND l.gender = 'Male'),
        'WETLAND', count(*) FILTER (WHERE l.lpii_tag = 'WETLAND' AND l.gender = 'Male')
      ),
      'female', jsonb_build_object(
        'LOWLAND', count(*) FILTER (WHERE l.lpii_tag = 'LOWLAND' AND l.gender = 'Female'),
        'UPLAND', count(*) FILTER (WHERE l.lpii_tag = 'UPLAND' AND l.gender = 'Female'),
        'WETLAND', count(*) FILTER (WHERE l.lpii_tag = 'WETLAND' AND l.gender = 'Female')
      )
    ),
    'years', coalesce((SELECT jsonb_agg(DISTINCT y.batch_year) FROM esmdd.gip_applicant_list y), '[]'::JSONB)
  )
  FROM esmdd.gip_applicant_list l;
$$;

GRANT EXECUTE ON FUNCTION esmdd.gip_applicants_summary() TO authenticated;

-- ─── Priority ranking: applicants without an appointment, ranked by score ───
CREATE OR REPLACE FUNCTION esmdd.gip_priority_page(
  p_search TEXT DEFAULT NULL,
  p_municipality TEXT DEFAULT NULL,
  p_tier TEXT DEFAULT NULL,
  p_limit INT DEFAULT 10,
  p_offset INT DEFAULT 0
)
RETURNS TABLE (score_row JSONB, rank BIGINT, total_count BIGINT)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  WITH ranked AS (
    -- Ranks count every unappointed scored applicant, before the page's filters (as before)
    SELECT l.*,
           row_number() OVER (ORDER BY l.total_priority_score DESC, l.id) AS prio_rank,
           'GIP-PRIO-' || CASE WHEN l.application_created_at IS NULL
                               THEN extract(YEAR FROM now() AT TIME ZONE 'Asia/Manila')::INT
                               ELSE extract(YEAR FROM l.application_created_at AT TIME ZONE 'Asia/Manila')::INT END
             || '-' || upper(left(coalesce(l.applicant_id::TEXT, ''), 4)) AS prio_code
    FROM esmdd.gip_applicant_list l
    WHERE l.total_priority_score IS NOT NULL
      AND NOT l.is_appointed
  ),
  matched AS (
    SELECT r.*
    FROM ranked r
    WHERE (nullif(p_municipality, '') IS NULL OR lower(r.municipality) = lower(btrim(p_municipality)))
      AND (
        coalesce(p_tier, '') NOT IN ('HIGH', 'MODERATE', 'BASELINE')
        OR (p_tier = 'HIGH' AND r.total_priority_score >= 70)
        OR (p_tier = 'MODERATE' AND r.total_priority_score >= 40 AND r.total_priority_score < 70)
        OR (p_tier = 'BASELINE' AND r.total_priority_score < 40)
      )
      AND (
        nullif(btrim(coalesce(p_search, '')), '') IS NULL
        OR strpos(
             lower(concat_ws(chr(31), r.full_name, r.prio_code, r.course, r.municipality, r.barangay)),
             lower(btrim(p_search))
           ) > 0
      )
  ),
  page AS (
    SELECT m.id, m.prio_rank, count(*) OVER () AS total
    FROM matched m
    ORDER BY m.prio_rank
    LIMIT least(greatest(coalesce(p_limit, 10), 1), 5000)
    OFFSET greatest(coalesce(p_offset, 0), 0)
  )
  -- The ranking's own row (the priority view), as the page showed it before
  SELECT to_jsonb(v), pg.prio_rank, pg.total
  FROM page pg
  JOIN esmdd.gip_applicant_priority_scores v ON v.gip_applicant_id = pg.id
  ORDER BY pg.prio_rank;
$$;

GRANT EXECUTE ON FUNCTION esmdd.gip_priority_page(TEXT, TEXT, TEXT, INT, INT) TO authenticated;

CREATE OR REPLACE FUNCTION esmdd.gip_priority_summary()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'total', count(*),
    'maxScore', coalesce(max(l.total_priority_score), 0),
    'avgScore', coalesce(round(avg(l.total_priority_score)), 0),
    'highCount', count(*) FILTER (WHERE l.total_priority_score >= 70),
    'municipalities', coalesce(
      (SELECT jsonb_agg(DISTINCT m.municipality ORDER BY m.municipality)
       FROM esmdd.gip_applicant_list m
       WHERE m.total_priority_score IS NOT NULL AND NOT m.is_appointed
         AND m.municipality IS NOT NULL AND m.municipality <> 'N/A'),
      '[]'::JSONB
    )
  )
  FROM esmdd.gip_applicant_list l
  WHERE l.total_priority_score IS NOT NULL
    AND NOT l.is_appointed;
$$;

GRANT EXECUTE ON FUNCTION esmdd.gip_priority_summary() TO authenticated;
