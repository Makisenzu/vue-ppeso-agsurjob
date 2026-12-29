-- 206: lighter GIP graph, applicants by best fit, GIP priority ranking, Skills Demand and Skills Repository.
-- Results are unchanged. Safe to run again.

-- ─── Town lists ───
-- Asked once per skill or course and town. Written as RETURN they are merged into the calling query (see 205).

CREATE OR REPLACE FUNCTION applicants.sr_agusan_municipalities()
 RETURNS text[]
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
RETURN ARRAY['City of Bayugan', 'Bunawan', 'Esperanza', 'La Paz', 'Loreto', 'Prosperidad', 'Rosario',
             'San Francisco', 'San Luis', 'Santa Josefa', 'Sibagat', 'Talacogon', 'Trento', 'Veruela'];

CREATE OR REPLACE FUNCTION applicants.sr_agusan_municipality_keys()
 RETURNS text[]
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
RETURN ARRAY['bayugan', 'bunawan', 'esperanza', 'la paz', 'loreto', 'prosperidad', 'rosario',
             'san francisco', 'san luis', 'santa josefa', 'sibagat', 'talacogon', 'trento', 'veruela'];

CREATE OR REPLACE FUNCTION esmdd.skills_demand_in_province(p_place_key text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
RETURN p_place_key = 'unspecified' OR p_place_key = ANY (applicants.sr_agusan_municipality_keys());

CREATE OR REPLACE FUNCTION esmdd.skills_demand_place_name(p_key text, p_fallback text)
 RETURNS text
 LANGUAGE sql
 STABLE
RETURN coalesce(
    (applicants.sr_agusan_municipalities())[array_position(applicants.sr_agusan_municipality_keys(), p_key)],
    nullif(btrim(coalesce(p_fallback, '')), ''),
    'Unspecified'
  );

-- Counting jobseekers by skill reads their employment status without opening their whole records
CREATE INDEX IF NOT EXISTS idx_applicants_employment ON applicants.applicants (id) INCLUDE (employment_status);

-- ─── 1. GIP yearly graph ───
-- Each application finds its person by record id first, then by account id (old rows), each through its own index.
-- Whether an office is the viewer's is asked once per office, not once per application.

CREATE OR REPLACE FUNCTION esmdd.gip_yearly_demographics()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  c_start_year CONSTANT INT := 2026;
  v_all BOOLEAN := core.has_role('admin', 'dole');
  v_result JSONB;
BEGIN
  IF NOT core.has_role('provincial_peso', 'admin', 'municipal_peso', 'dole') THEN
    RAISE EXCEPTION 'Only PESO staff can view the GIP dashboard.' USING ERRCODE = '42501';
  END IF;

  WITH my_offices AS MATERIALIZED (
    -- OFFSET 0 keeps the check after the DISTINCT
    SELECT o.office
    FROM (SELECT DISTINCT ga.office_municipality AS office FROM esmdd.gip_applicants ga OFFSET 0) o
    WHERE v_all OR esmdd.my_office_owns(o.office)
  ),
  applications AS (
    SELECT ga.id, ga.created_at, ga.remarks,
           CASE WHEN a.id IS NOT NULL THEN a.created_at ELSE b.created_at END AS applicant_created_at,
           CASE WHEN a.id IS NOT NULL THEN a.sex::TEXT ELSE b.sex END AS sex
    FROM esmdd.gip_applicants ga
    JOIN my_offices o ON o.office IS NOT DISTINCT FROM ga.office_municipality
    LEFT JOIN applicants.applicants a ON a.id = ga.applicant_id
    LEFT JOIN LATERAL (
      SELECT x.created_at, x.sex::TEXT AS sex
      FROM applicants.applicants x
      WHERE a.id IS NULL AND x.profile_id = ga.applicant_id
      LIMIT 1
    ) b ON true
  ),
  points AS (
    SELECT 'APPLICANT'::TEXT AS series,
           extract(year FROM (coalesce(ap.created_at, ap.applicant_created_at, now()) AT TIME ZONE 'Asia/Manila'))::INT AS year,
           ap.sex
    FROM applications ap
    UNION ALL
    SELECT CASE WHEN upper(concat_ws(' ', g.remarks, array_to_string(ap.remarks, ' '))) LIKE '%DOLE%' THEN 'DOLE' ELSE 'PGAS' END,
           extract(year FROM (coalesce(g.created_at, ap.created_at, ap.applicant_created_at, now()) AT TIME ZONE 'Asia/Manila'))::INT,
           ap.sex
    FROM esmdd.gips g
    JOIN applications ap ON ap.id = g.application_id
  ),
  flagged AS (
    SELECT series, year,
           (lower(trim(coalesce(sex, ''))) LIKE 'f%' OR lower(trim(coalesce(sex, ''))) = 'woman') AS is_female
    FROM points
  ),
  chart_years AS (
    SELECT s.kind, y.year
    FROM (VALUES ('INTERN'), ('APPLICANT')) s(kind)
    CROSS JOIN generate_series(c_start_year, c_start_year + 2) y(year)
    UNION
    SELECT CASE WHEN f.series = 'APPLICANT' THEN 'APPLICANT' ELSE 'INTERN' END, f.year
    FROM flagged f WHERE f.year >= c_start_year
  ),
  series_points AS (
    SELECT sr.series, cy.year,
           count(f.*) FILTER (WHERE NOT f.is_female)::INT AS male,
           count(f.*) FILTER (WHERE f.is_female)::INT AS female
    FROM (VALUES ('PGAS', 'INTERN'), ('DOLE', 'INTERN'), ('APPLICANT', 'APPLICANT')) sr(series, kind)
    JOIN chart_years cy ON cy.kind = sr.kind
    LEFT JOIN flagged f ON f.series = sr.series AND f.year = cy.year
    GROUP BY sr.series, cy.year
  )
  SELECT jsonb_build_object(
    'pgas', coalesce((SELECT jsonb_agg(jsonb_build_object('year', year, 'male', male, 'female', female) ORDER BY year)
                      FROM series_points WHERE series = 'PGAS'), '[]'::jsonb),
    'dole', coalesce((SELECT jsonb_agg(jsonb_build_object('year', year, 'male', male, 'female', female) ORDER BY year)
                      FROM series_points WHERE series = 'DOLE'), '[]'::jsonb),
    'applicants', coalesce((SELECT jsonb_agg(jsonb_build_object('year', year, 'male', male, 'female', female) ORDER BY year)
                            FROM series_points WHERE series = 'APPLICANT'), '[]'::jsonb)
  )
  INTO v_result;

  RETURN v_result;
END;
$function$;

-- ─── 2. Applicants of a job, best fit first ───
-- The scores of many applicants at once, for sorting and the band filter only. Same rules and weights as
-- esmdd.job_vacancy_fit_for (103), which still builds the details of the page's rows: change both together.

CREATE OR REPLACE FUNCTION esmdd.job_vacancy_fit_scores(p_req jsonb, p_applicant_ids uuid[])
 RETURNS TABLE(applicant_id uuid, score integer)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  WITH req AS MATERIALIZED (
    SELECT
      nullif((SELECT array_agg((s ->> 'id')::INT ORDER BY n) FROM jsonb_array_elements(p_req -> 'skills_required') WITH ORDINALITY AS x (s, n)), '{}') AS must_ids,
      (SELECT array_agg(s ->> 'key' ORDER BY n) FROM jsonb_array_elements(p_req -> 'skills_required') WITH ORDINALITY AS x (s, n)) AS must_keys,
      nullif((SELECT array_agg((s ->> 'id')::INT ORDER BY n) FROM jsonb_array_elements(p_req -> 'skills_optional') WITH ORDINALITY AS x (s, n)), '{}') AS nice_ids,
      (SELECT array_agg(s ->> 'key' ORDER BY n) FROM jsonb_array_elements(p_req -> 'skills_optional') WITH ORDINALITY AS x (s, n)) AS nice_keys,
      p_req ->> 'education_level' IS NOT NULL AS asks_level,
      esmdd.vacancy_education_rank(p_req ->> 'education_level') AS min_rank,
      (SELECT array_agg(esmdd.normalize_match_key(c)) FROM jsonb_array_elements_text(p_req -> 'courses') AS c) AS course_keys,
      coalesce((p_req ->> 'experience_months')::NUMERIC, 0) AS months,
      CASE WHEN jsonb_typeof(p_req -> 'eligibility') = 'object' THEN p_req -> 'eligibility' -> 'accept' END AS eligibility,
      jsonb_typeof(p_req -> 'eligibility') = 'object' AS asks_eligibility,
      CASE WHEN jsonb_typeof(p_req -> 'license') = 'object' THEN p_req -> 'license' -> 'accept' END AS license,
      jsonb_typeof(p_req -> 'license') = 'object' AS asks_license,
      coalesce((p_req ->> 'training_hours')::NUMERIC, 0) AS hours,
      CASE WHEN jsonb_array_length(p_req -> 'languages') > 0 THEN p_req -> 'languages' END AS languages
  ),
  -- What the vacancy asks for sets the highest possible points
  asked AS MATERIALIZED (
    SELECT r.*,
      (CASE WHEN r.must_ids IS NOT NULL THEN 30 ELSE 0 END + CASE WHEN r.asks_level THEN 15 ELSE 0 END
        + CASE WHEN r.course_keys IS NOT NULL THEN 15 ELSE 0 END + CASE WHEN r.months > 0 THEN 15 ELSE 0 END
        + CASE WHEN r.asks_eligibility THEN 10 ELSE 0 END + CASE WHEN r.asks_license THEN 10 ELSE 0 END
        + CASE WHEN r.hours > 0 THEN 5 ELSE 0 END + CASE WHEN r.nice_ids IS NOT NULL THEN 5 ELSE 0 END
        + CASE WHEN r.languages IS NOT NULL THEN 5 ELSE 0 END)::NUMERIC AS total
    FROM req r
  )
  SELECT p.id, round((
      CASE WHEN r.must_ids IS NULL THEN 0 ELSE (
        SELECT 30 * CASE WHEN count(*) FILTER (WHERE q.has) = count(*) THEN 1 ELSE round(count(*) FILTER (WHERE q.has)::NUMERIC / count(*), 2) END
        FROM (SELECT coalesce(s.id = ANY (mine.ids), false) OR coalesce(s.key = ANY (mine.keys), false) AS has FROM unnest(r.must_ids, r.must_keys) AS s (id, key)) q
      ) END
      + CASE WHEN r.asks_level AND edu.top_rank >= r.min_rank THEN 15 ELSE 0 END
      + CASE WHEN r.course_keys IS NOT NULL AND (
          coalesce(edu.course_keys && r.course_keys, false)
          OR ('any bachelor''s degree' = ANY (r.course_keys) AND coalesce(edu.top_rank, 0) >= 6)
        ) THEN 15 ELSE 0 END
      + CASE WHEN r.months > 0 THEN (
          SELECT 15 * CASE WHEN w.part >= 1 THEN 1 WHEN w.part >= 0.5 THEN round(w.part, 2) ELSE 0 END
          FROM (
            SELECT coalesce(sum(substring(j ->> 'number_of_months' FROM '^\s*(\d{1,4})')::INT), 0)::NUMERIC / r.months AS part
            FROM jsonb_array_elements(esmdd.match_jsonb_array(p.work_experiences::JSONB)) AS j
          ) w
        ) ELSE 0 END
      + CASE WHEN r.asks_eligibility AND r.eligibility ?| elig.keys THEN 10 ELSE 0 END
      + CASE WHEN r.asks_license AND r.license ?| elig.keys THEN 10 ELSE 0 END
      + CASE WHEN r.hours > 0 THEN (
          -- A duration that can't be read makes an unmet training requirement unknown: no points
          SELECT 5 * CASE WHEN t.part >= 1 THEN 1 WHEN t.unread > 0 THEN 0 ELSE round(t.part, 2) END
          FROM (
            SELECT coalesce(sum(h.hours), 0) / r.hours AS part, count(*) FILTER (WHERE h.hours IS NULL) AS unread
            FROM (
              SELECT esmdd.training_duration_hours(j ->> 'duration') AS hours
              FROM jsonb_array_elements(esmdd.match_jsonb_array(p.vocational_trainings::JSONB)) AS j
            ) h
          ) t
        ) ELSE 0 END
      + CASE WHEN r.nice_ids IS NULL THEN 0 ELSE (
        SELECT 5 * CASE WHEN count(*) FILTER (WHERE q.has) = count(*) THEN 1 ELSE round(count(*) FILTER (WHERE q.has)::NUMERIC / count(*), 2) END
        FROM (SELECT coalesce(s.id = ANY (mine.ids), false) OR coalesce(s.key = ANY (mine.keys), false) AS has FROM unnest(r.nice_ids, r.nice_keys) AS s (id, key)) q
      ) END
      + CASE WHEN r.languages IS NULL THEN 0 ELSE (
        SELECT 5 * CASE WHEN count(*) FILTER (WHERE q.has) = count(*) THEN 1 ELSE round(count(*) FILTER (WHERE q.has)::NUMERIC / count(*), 2) END
        FROM (SELECT coalesce((l -> 'accept') ?| lang.keys, false) AS has FROM jsonb_array_elements(r.languages) AS l) q
      ) END
    )::NUMERIC / nullif(r.total, 0) * 100)::INT
  FROM applicants.applicants p
  CROSS JOIN asked r
  CROSS JOIN LATERAL (
    SELECT
      CASE WHEN r.must_ids IS NOT NULL OR r.nice_ids IS NOT NULL THEN
        ARRAY(SELECT i.skill_id FROM applicants.applicant_skill_index i WHERE i.applicant_id = p.id AND i.skill_id IS NOT NULL)
      END AS ids,
      CASE WHEN r.must_ids IS NOT NULL OR r.nice_ids IS NOT NULL THEN ARRAY(
        SELECT esmdd.normalize_match_key(sk.skill_name) FROM applicants.applicant_skills sk WHERE sk.profile_id = p.profile_id
        UNION ALL
        SELECT esmdd.normalize_match_key(x) FROM unnest(p.other_skills) AS x
        UNION ALL
        SELECT esmdd.normalize_match_key(x) FROM regexp_split_to_table(p.other_skills_specified, '[,;\n]') AS x WHERE p.other_skills_specified <> ''
        UNION ALL
        SELECT esmdd.normalize_match_key(x)
        FROM jsonb_array_elements(esmdd.match_jsonb_array(p.vocational_trainings::JSONB)) AS t
        CROSS JOIN LATERAL regexp_split_to_table(t ->> 'skills_acquired', '[,;\n]') AS x
        WHERE t ->> 'skills_acquired' <> ''
      ) END AS keys
    OFFSET 0
  ) mine
  CROSS JOIN LATERAL (
    SELECT max(esmdd.applicant_education_rank(e ->> 'level', e ->> 'year_graduated')) AS top_rank,
           array_agg(esmdd.normalize_match_key(e ->> 'course')) AS course_keys
    FROM jsonb_array_elements(CASE WHEN r.asks_level OR r.course_keys IS NOT NULL
                                   THEN esmdd.match_jsonb_array(p.educational_background::JSONB) ELSE '[]'::JSONB END) AS e
    OFFSET 0
  ) edu
  CROSS JOIN LATERAL (
    SELECT coalesce(array_agg(k.key) FILTER (WHERE k.key IS NOT NULL), '{}') AS keys
    FROM jsonb_array_elements(CASE WHEN r.asks_eligibility OR r.asks_license
                                   THEN esmdd.match_jsonb_array(p.eligibilities::JSONB) ELSE '[]'::JSONB END) AS e
    CROSS JOIN LATERAL (SELECT esmdd.normalize_match_key(e ->> 'eligibility_title') AS key) k
    OFFSET 0
  ) elig
  CROSS JOIN LATERAL (
    SELECT coalesce(array_agg(k.key) FILTER (WHERE k.key IS NOT NULL), '{}') AS keys
    FROM jsonb_array_elements(CASE WHEN r.languages IS NOT NULL
                                   THEN esmdd.match_jsonb_array(p.language_proficiencies::JSONB) ELSE '[]'::JSONB END) AS l
    CROSS JOIN LATERAL (
      SELECT esmdd.normalize_match_key(l ->> 'language') AS key
      UNION ALL
      SELECT esmdd.normalize_match_key(x) FROM regexp_split_to_table(l ->> 'language', '/') AS x WHERE strpos(l ->> 'language', '/') > 0
    ) k
    WHERE lower(coalesce(l ->> 'speak', '')) IN ('true', 't')
       OR lower(coalesce(l ->> 'understand', '')) IN ('true', 't')
    OFFSET 0
  ) lang
  WHERE p.id = ANY (p_applicant_ids);
$function$;

REVOKE ALL ON FUNCTION esmdd.job_vacancy_fit_scores(jsonb, uuid[]) FROM PUBLIC, anon, authenticated;

-- The list carries only ids and scores until the page's rows are known, then opens those people's records.

CREATE OR REPLACE FUNCTION esmdd.search_job_vacancy_applications(p_job_vacancy_id uuid, p_search text DEFAULT NULL::text, p_stage text DEFAULT NULL::text, p_stage_id uuid DEFAULT NULL::uuid, p_shortlisted boolean DEFAULT false, p_limit integer DEFAULT 10, p_offset integer DEFAULT 0, p_sort text DEFAULT 'newest'::text, p_fit_band text DEFAULT NULL::text)
 RETURNS TABLE(id uuid, full_name text, municipality text, avatar_path text, course text, is_shortlisted boolean, stage text, stage_id uuid, stage_name text, fit_score integer, fit_band text, fit_met_count integer, fit_required_count integer, fit_unknown_count integer, created_at timestamp with time zone, updated_at timestamp with time zone, total_count bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
#variable_conflict use_column
DECLARE
  v_req JSONB;
  v_sort_fit BOOLEAN := lower(btrim(coalesce(p_sort, ''))) = 'fit';
  v_band TEXT := nullif(lower(btrim(coalesce(p_fit_band, ''))), '');
  v_ids UUID[];
BEGIN
  IF NOT esmdd.can_review_job_vacancy(p_job_vacancy_id) THEN
    RAISE EXCEPTION 'You can only view the applicants of your own job postings' USING ERRCODE = '42501';
  END IF;

  v_req := esmdd.job_vacancy_fit_requirements(p_job_vacancy_id);

  IF v_sort_fit OR v_band IS NOT NULL THEN
    SELECT array_agg(DISTINCT ja.applicant_id) INTO v_ids
    FROM esmdd.job_vacancy_applications ja
    WHERE ja.job_vacancy_id = p_job_vacancy_id;
  END IF;

  RETURN QUERY
  WITH matched AS (
    SELECT ja.id AS application_id, a.id AS person_id, ja.created_at AS applied_at, sl.application_id IS NOT NULL AS shortlisted
    FROM esmdd.job_vacancy_applications ja
    JOIN applicants.applicants a ON a.id = ja.applicant_id
    LEFT JOIN esmdd.job_vacancy_application_shortlists sl ON sl.application_id = ja.id
    WHERE ja.job_vacancy_id = p_job_vacancy_id
      AND (nullif(btrim(p_stage), '') IS NULL OR ja.stage = btrim(p_stage))
      -- Rejected applications keep their step but are listed under Not selected only
      AND (p_stage_id IS NULL OR (ja.stage_id = p_stage_id AND ja.stage <> 'rejected'))
      AND (NOT coalesce(p_shortlisted, FALSE) OR sl.application_id IS NOT NULL)
      AND (
        nullif(btrim(p_search), '') IS NULL
        OR concat_ws(' ', a.first_name, a.middle_name, a.surname, a.suffix) ILIKE '%' || btrim(p_search) || '%'
      )
  ),
  page AS (
    SELECT m.*, fs.score, count(*) OVER () AS total
    FROM matched m
    -- No ids, no scoring: the newest-first list needs none
    LEFT JOIN esmdd.job_vacancy_fit_scores(v_req, v_ids) fs ON fs.applicant_id = m.person_id
    WHERE v_band IS NULL
       OR v_band = CASE WHEN fs.score >= 80 THEN 'strong' WHEN fs.score >= 50 THEN 'partial' WHEN fs.score IS NOT NULL THEN 'low' END
    ORDER BY CASE WHEN v_sort_fit THEN fs.score END DESC NULLS LAST, m.applied_at DESC, m.application_id
    LIMIT least(greatest(coalesce(p_limit, 10), 1), 50)
    OFFSET greatest(coalesce(p_offset, 0), 0)
  )
  SELECT
    ja.id,
    btrim(concat_ws(' ', a.first_name, a.middle_name, a.surname, a.suffix)),
    nullif(applicants.applicant_municipality(a.address), 'N/A')::TEXT,
    -- Latest profile picture, as the applicant's own avatar shows it (092)
    (
      SELECT pm.path
      FROM core.profile_media pm
      WHERE pm.profile_id = a.profile_id
      ORDER BY pm.created_at DESC, pm.id
      LIMIT 1
    ),
    -- Latest education entry's course, else its level (092)
    CASE jsonb_typeof(a.educational_background::jsonb)
      WHEN 'array' THEN coalesce(
        nullif(btrim(a.educational_background::jsonb -> -1 ->> 'course'), ''),
        nullif(btrim(a.educational_background::jsonb -> -1 ->> 'level'), '')
      )
      WHEN 'object' THEN nullif(btrim(a.educational_background::jsonb ->> 'course'), '')
    END,
    pg.shortlisted,
    ja.stage,
    ja.stage_id,
    st.stage_name,
    (f.fit ->> 'score')::INT,
    f.fit ->> 'band',
    (f.fit ->> 'met_count')::INT,
    (f.fit ->> 'required_count')::INT,
    (f.fit ->> 'unknown_count')::INT,
    ja.created_at,
    ja.updated_at,
    pg.total
  FROM page pg
  JOIN esmdd.job_vacancy_applications ja ON ja.id = pg.application_id
  JOIN applicants.applicants a ON a.id = pg.person_id
  LEFT JOIN esmdd.job_vacancy_stages st ON st.id = ja.stage_id
  -- OFFSET 0 keeps the score from being worked out again for every column that reads it
  CROSS JOIN LATERAL (SELECT esmdd.job_vacancy_fit_for(v_req, a) AS fit OFFSET 0) f
  ORDER BY CASE WHEN v_sort_fit THEN pg.score END DESC NULLS LAST, pg.applied_at DESC, pg.application_id;
END;
$function$;

-- ─── 3. GIP priority ranking ───
-- The list is read once and scored for the GIP applicants only: the "has a score" filter used to be tried on every
-- jobseeker in the registry.

CREATE OR REPLACE FUNCTION esmdd.gip_priority_summary()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  WITH listed AS MATERIALIZED (
    -- OFFSET 0 keeps the filters below from moving into the list
    SELECT l.total_priority_score, l.is_appointed, l.municipality FROM esmdd.gip_applicant_list l OFFSET 0
  )
  SELECT jsonb_build_object(
    'total', count(*),
    'maxScore', coalesce(max(l.total_priority_score), 0),
    'avgScore', coalesce(round(avg(l.total_priority_score)), 0),
    'highCount', count(*) FILTER (WHERE l.total_priority_score >= 70),
    'municipalities', coalesce(
      jsonb_agg(DISTINCT l.municipality ORDER BY l.municipality) FILTER (WHERE l.municipality IS NOT NULL AND l.municipality <> 'N/A'),
      '[]'::JSONB
    )
  )
  FROM listed l
  WHERE l.total_priority_score IS NOT NULL
    AND NOT l.is_appointed;
$function$;

CREATE OR REPLACE FUNCTION esmdd.gip_priority_page(p_search text DEFAULT NULL::text, p_municipality text DEFAULT NULL::text, p_tier text DEFAULT NULL::text, p_limit integer DEFAULT 10, p_offset integer DEFAULT 0)
 RETURNS TABLE(score_row jsonb, rank bigint, total_count bigint)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  WITH listed AS MATERIALIZED (
    -- OFFSET 0 keeps the filters below from moving into the list
    SELECT l.id, l.applicant_id, l.application_created_at, l.full_name, l.course, l.municipality, l.barangay,
           l.total_priority_score, l.is_appointed
    FROM esmdd.gip_applicant_list l
    OFFSET 0
  ),
  ranked AS (
    -- Ranks count every unappointed scored applicant, before the page's filters (as before)
    SELECT l.*,
           row_number() OVER (ORDER BY l.total_priority_score DESC, l.id) AS prio_rank,
           'GIP-PRIO-' || CASE WHEN l.application_created_at IS NULL
                               THEN extract(YEAR FROM now() AT TIME ZONE 'Asia/Manila')::INT
                               ELSE extract(YEAR FROM l.application_created_at AT TIME ZONE 'Asia/Manila')::INT END
             || '-' || upper(left(coalesce(l.applicant_id::TEXT, ''), 4)) AS prio_code
    FROM listed l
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
  CROSS JOIN LATERAL (SELECT s.* FROM esmdd.gip_applicant_priority_scores s WHERE s.gip_applicant_id = pg.id) v
  ORDER BY pg.prio_rank;
$function$;

-- ─── 4. Skills Demand ───
-- Each person's skill is made unique before counting, and the "who has some to spare" lists are built once per skill
-- instead of once per town. These run for Provincial PESO only, so they may use more memory than the default.

CREATE OR REPLACE FUNCTION esmdd.skills_demand_grid(p_supply text DEFAULT 'UNEMPLOYED'::text, p_skill_id integer DEFAULT NULL::integer)
 RETURNS TABLE(skill_id integer, place_key text, place text, vacancies integer, demand integer, supply integer, trained integer, closed_vacancies integer, closed_demand integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
 SET work_mem TO '16MB'
AS $function$
  WITH today AS (
    SELECT (now() AT TIME ZONE 'Asia/Manila')::DATE AS d
  ),
  -- One row per vacancy and required skill, open or closed (two wordings of one skill on a vacancy count once)
  vacancy_skills AS (
    SELECT DISTINCT
      v.id AS vacancy_id,
      ks.skill_id AS sid,
      greatest(coalesce(v.vacancy_count, 1), 1) AS slots,
      coalesce(nullif(applicants.sr_normalize_geo(e.city_municipality), ''), 'unspecified') AS pkey,
      e.city_municipality AS raw_place,
      (coalesce(v.status::TEXT, 'open') = 'open' AND (v.valid_until IS NULL OR v.valid_until::DATE >= today.d)) AS is_open
    FROM esmdd.job_vacancies v
    JOIN employers.establishments e ON e.id = v.establishment_id
    LEFT JOIN employers.companies c ON c.id = e.company_id
    JOIN esmdd.job_vacancy_skills ks ON ks.job_vacancy_id = v.id AND ks.is_required AND ks.skill_id IS NOT NULL
    CROSS JOIN today
    WHERE (c.verification_status::TEXT = 'approved' OR (e.company_id IS NULL AND e.status::TEXT = 'Verified')
           OR EXISTS (SELECT 1 FROM esmdd.job_fair_vacancies jfv WHERE jfv.job_vacancy_id = v.id))
      AND (p_skill_id IS NULL OR ks.skill_id = p_skill_id)
  ),
  demand AS (
    SELECT
      vs.sid,
      vs.pkey,
      min(vs.raw_place) AS raw_place,
      -- Every vacancy counts as demand, open or closed; the closed share is broken out below
      count(*)::INT AS vacancies,
      sum(vs.slots)::INT AS slots,
      (count(*) FILTER (WHERE NOT vs.is_open))::INT AS closed_vacancies,
      coalesce(sum(vs.slots) FILTER (WHERE NOT vs.is_open), 0)::INT AS closed_slots
    FROM vacancy_skills vs
    GROUP BY vs.sid, vs.pkey
  ),
  -- Only the skills a vacancy requires are counted, so the index is never aggregated whole
  wanted AS (
    SELECT DISTINCT d.sid FROM demand d
  ),
  -- A skill recorded twice for a person (checklist and training) counts once
  held AS (
    SELECT DISTINCT i.skill_id AS sid, i.applicant_id
    FROM applicants.applicant_skill_index i
    WHERE i.skill_id IN (SELECT w.sid FROM wanted w)
  ),
  holders AS (
    SELECT h.sid, sp.municipality_key AS pkey, (count(*) FILTER (WHERE coalesce(p_supply, 'UNEMPLOYED') = 'ALL' OR lower(coalesce(a.employment_status, 'Unemployed')) LIKE '%unemployed%'))::INT AS n
    FROM held h
    JOIN applicants.sr_profiles sp ON sp.applicant_id = h.applicant_id AND sp.is_agusan
    JOIN applicants.applicants a ON a.id = h.applicant_id
    GROUP BY h.sid, sp.municipality_key
    -- Filtered here and not in the joins, where the planner expects almost no one to be left and picks a slow plan
    HAVING count(*) FILTER (WHERE coalesce(p_supply, 'UNEMPLOYED') = 'ALL' OR lower(coalesce(a.employment_status, 'Unemployed')) LIKE '%unemployed%') > 0
  ),
  trained AS (
    SELECT ts.skill_id AS sid, sp.municipality_key AS pkey, count(DISTINCT p.applicant_id)::INT AS n
    FROM esmdd.skills_training_skills ts
    JOIN esmdd.skills_training_participants p ON p.training_id = ts.training_id AND p.completion_status = 'Completed'
    JOIN applicants.sr_profiles sp ON sp.applicant_id = p.applicant_id AND sp.is_agusan
    WHERE ts.skill_id IN (SELECT w.sid FROM wanted w)
      AND (coalesce(p_supply, 'UNEMPLOYED') = 'ALL' OR p.employment_status NOT IN ('Hired', 'Self-Employed'))
      AND NOT EXISTS (
        SELECT 1 FROM applicants.applicant_skill_index i
        WHERE i.applicant_id = p.applicant_id AND i.skill_id = ts.skill_id
      )
    GROUP BY ts.skill_id, sp.municipality_key
  ),
  cells AS (
    SELECT d.sid, d.pkey FROM demand d
    UNION SELECT h.sid, h.pkey FROM holders h
    UNION SELECT t.sid, t.pkey FROM trained t
  )
  SELECT
    k.sid,
    k.pkey,
    esmdd.skills_demand_place_name(k.pkey, d.raw_place),
    coalesce(d.vacancies, 0),
    coalesce(d.slots, 0),
    coalesce(h.n, 0),
    coalesce(t.n, 0),
    coalesce(d.closed_vacancies, 0),
    coalesce(d.closed_slots, 0)
  FROM cells k
  LEFT JOIN demand d ON d.sid = k.sid AND d.pkey = k.pkey
  LEFT JOIN holders h ON h.sid = k.sid AND h.pkey = k.pkey
  LEFT JOIN trained t ON t.sid = k.sid AND t.pkey = k.pkey
  WHERE (SELECT esmdd.skills_training_is_staff());
$function$;

CREATE OR REPLACE FUNCTION esmdd.skills_demand_map(p_supply text DEFAULT 'UNEMPLOYED'::text, p_category text DEFAULT NULL::text)
 RETURNS TABLE(place_key text, place text, vacancies integer, demand integer, supply integer, gap integer, surplus integer, can_supply integer, skills_in_demand integer, skills_with_gap integer, top_gaps jsonb, top_supply jsonb)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH g AS (
    SELECT
      x.skill_id,
      x.place_key,
      x.place,
      x.vacancies,
      x.demand,
      x.supply + x.trained AS supply,
      greatest(x.demand - x.supply - x.trained, 0) AS gap,
      greatest(x.supply + x.trained - x.demand, 0) AS surplus,
      s.name::TEXT AS skill_name
    FROM esmdd.skills_demand_grid(coalesce(p_supply, 'UNEMPLOYED'), NULL) x
    JOIN core.skills s ON s.id = x.skill_id
    WHERE x.place_key <> 'unspecified'
      AND (coalesce(p_category, 'ALL') = 'ALL' OR coalesce(nullif(btrim(s.category), ''), 'Uncategorized') = p_category)
  ),
  -- Each skill's gaps across the province (a place with a surplus has no gap of its own)
  skill_gaps AS (
    SELECT g.skill_id, sum(g.gap)::INT AS total_gap FROM g GROUP BY g.skill_id
  ),
  gx AS (
    SELECT g.*, least(g.surplus, coalesce(sg.total_gap, 0)) AS usable
    FROM g LEFT JOIN skill_gaps sg ON sg.skill_id = g.skill_id
  ),
  -- Up to three places with jobseekers to spare, and three that are short. A town is never in both lists.
  spare_places AS (
    SELECT o.skill_id, jsonb_agg(jsonb_build_object('place', o.place, 'count', o.surplus) ORDER BY o.rn) AS places
    FROM (
      SELECT gx.skill_id, gx.place, gx.surplus, row_number() OVER (PARTITION BY gx.skill_id ORDER BY gx.surplus DESC, gx.place) AS rn
      FROM gx WHERE gx.surplus > 0
    ) o
    WHERE o.rn <= 3
    GROUP BY o.skill_id
  ),
  short_places AS (
    SELECT o.skill_id, jsonb_agg(jsonb_build_object('place', o.place, 'count', o.gap) ORDER BY o.rn) AS places
    FROM (
      SELECT gx.skill_id, gx.place, gx.gap, row_number() OVER (PARTITION BY gx.skill_id ORDER BY gx.gap DESC, gx.place) AS rn
      FROM gx WHERE gx.gap > 0
    ) o
    WHERE o.rn <= 3
    GROUP BY o.skill_id
  ),
  ranked_gaps AS (
    SELECT gx.*, row_number() OVER (PARTITION BY gx.place_key ORDER BY gx.gap DESC, gx.demand DESC, gx.skill_name) AS rn
    FROM gx WHERE gx.gap > 0
  ),
  gap_items AS (
    SELECT
      r.place_key,
      jsonb_agg(
        jsonb_build_object(
          'skill_id', r.skill_id,
          'skill_name', r.skill_name,
          'demand', r.demand,
          'supply', r.supply,
          'gap', r.gap,
          'places', coalesce(o.places, '[]'::JSONB)
        )
        ORDER BY r.rn
      ) AS items
    FROM ranked_gaps r
    LEFT JOIN spare_places o ON o.skill_id = r.skill_id
    WHERE r.rn <= 5
    GROUP BY r.place_key
  ),
  ranked_supply AS (
    SELECT gx.*, row_number() OVER (PARTITION BY gx.place_key ORDER BY gx.usable DESC, gx.surplus DESC, gx.skill_name) AS rn
    FROM gx WHERE gx.usable > 0
  ),
  supply_items AS (
    SELECT
      r.place_key,
      jsonb_agg(
        jsonb_build_object(
          'skill_id', r.skill_id,
          'skill_name', r.skill_name,
          'demand', r.demand,
          'supply', r.supply,
          'surplus', r.surplus,
          'places', coalesce(o.places, '[]'::JSONB)
        )
        ORDER BY r.rn
      ) AS items
    FROM ranked_supply r
    LEFT JOIN short_places o ON o.skill_id = r.skill_id
    WHERE r.rn <= 5
    GROUP BY r.place_key
  ),
  places AS (
    SELECT
      gx.place_key,
      min(gx.place) AS place,
      sum(gx.vacancies)::INT AS vacancies,
      sum(gx.demand)::INT AS demand,
      sum(gx.supply)::INT AS supply,
      sum(gx.gap)::INT AS gap,
      sum(gx.surplus)::INT AS surplus,
      sum(gx.usable)::INT AS can_supply,
      (count(*) FILTER (WHERE gx.demand > 0))::INT AS skills_in_demand,
      (count(*) FILTER (WHERE gx.gap > 0))::INT AS skills_with_gap
    FROM gx
    GROUP BY gx.place_key
  )
  SELECT
    p.place_key,
    p.place,
    p.vacancies,
    p.demand,
    p.supply,
    p.gap,
    p.surplus,
    p.can_supply,
    p.skills_in_demand,
    p.skills_with_gap,
    coalesce(gi.items, '[]'::JSONB),
    coalesce(si.items, '[]'::JSONB)
  FROM places p
  LEFT JOIN gap_items gi ON gi.place_key = p.place_key
  LEFT JOIN supply_items si ON si.place_key = p.place_key
  WHERE (SELECT esmdd.skills_training_is_staff())
  ORDER BY p.gap DESC, p.demand DESC, p.can_supply DESC, p.place;
$function$;

CREATE OR REPLACE FUNCTION esmdd.skills_demand_course_grid(p_supply text DEFAULT 'UNEMPLOYED'::text, p_course_key text DEFAULT NULL::text)
 RETURNS TABLE(course_key text, raw_course text, level text, place_key text, place text, vacancies integer, demand integer, supply integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
 SET work_mem TO '16MB'
AS $function$
  WITH today AS (
    SELECT (now() AT TIME ZONE 'Asia/Manila')::DATE AS d
  ),
  -- One row per jobseeker and course on their education record
  edu AS (
    SELECT
      k.ckey,
      btrim(e.value ->> 'course') AS raw_course,
      CASE e.value ->> 'level'
        WHEN 'Senior High School' THEN 'shs_strand'
        WHEN 'Technical-Vocational' THEN 'techvoc'
        WHEN 'College / Tertiary' THEN 'tertiary'
        WHEN 'Post-Graduate / Masteral' THEN 'graduate'
      END AS lvl,
      sp.municipality_key AS pkey,
      -- The same course named twice by one person counts once
      e.ord = 1 OR NOT EXISTS (
        SELECT 1 FROM jsonb_array_elements(a.educational_background) WITH ORDINALITY AS b (value, ord)
        WHERE b.ord < e.ord AND esmdd.normalize_match_key(b.value ->> 'course') = k.ckey
      ) AS is_first
    FROM applicants.applicants a
    JOIN applicants.sr_profiles sp ON sp.applicant_id = a.id AND sp.is_agusan
    CROSS JOIN LATERAL jsonb_array_elements(
      CASE WHEN jsonb_typeof(a.educational_background) = 'array' THEN a.educational_background ELSE '[]'::JSONB END
    ) WITH ORDINALITY AS e (value, ord)
    CROSS JOIN LATERAL (SELECT esmdd.normalize_match_key(e.value ->> 'course') AS ckey OFFSET 0) k
    -- The same blanks fit_requirement_text() leaves out, on the key already worked out
    WHERE k.ckey NOT IN ('none', 'n/a', 'na', 'not required')
      AND (p_course_key IS NULL OR k.ckey = p_course_key)
      AND (coalesce(p_supply, 'UNEMPLOYED') = 'ALL' OR lower(coalesce(a.employment_status, 'Unemployed')) LIKE '%unemployed%')
  ),
  -- The few spellings and levels of a course in a town, with how many wrote each
  spelled AS MATERIALIZED (
    SELECT ed.ckey, ed.pkey, ed.raw_course, ed.lvl, count(*) AS entries, count(*) FILTER (WHERE ed.is_first) AS people
    FROM edu ed
    GROUP BY ed.ckey, ed.pkey, ed.raw_course, ed.lvl
  ),
  supply AS (
    SELECT s.ckey, s.pkey,
           -- The most common spelling and level, the first in the alphabet on a tie
           (array_agg(s.raw_course ORDER BY s.course_n DESC, s.raw_course))[1] AS raw_course,
           (array_agg(s.lvl ORDER BY s.level_n DESC, s.lvl) FILTER (WHERE s.lvl IS NOT NULL))[1] AS lvl,
           sum(s.people)::INT AS n
    FROM (
      SELECT x.*,
             sum(x.entries) OVER (PARTITION BY x.ckey, x.pkey, x.raw_course) AS course_n,
             sum(x.entries) OVER (PARTITION BY x.ckey, x.pkey, x.lvl) AS level_n
      FROM spelled x
    ) s
    GROUP BY s.ckey, s.pkey
  ),
  -- One row per open vacancy and course it accepts (a course named twice on a vacancy counts once)
  vacancy_courses AS (
    SELECT DISTINCT ON (v.id, esmdd.normalize_match_key(c.name))
      v.id AS vacancy_id,
      esmdd.normalize_match_key(c.name) AS ckey,
      btrim(c.name) AS raw_course,
      greatest(coalesce(v.vacancy_count, 1), 1) AS slots,
      coalesce(nullif(applicants.sr_normalize_geo(e.city_municipality), ''), 'unspecified') AS pkey,
      e.city_municipality AS raw_place
    FROM esmdd.job_vacancies v
    JOIN employers.establishments e ON e.id = v.establishment_id
    LEFT JOIN employers.companies co ON co.id = e.company_id
    CROSS JOIN LATERAL unnest(array_prepend(v.course_shs_strand, coalesce(v.related_courses, '{}'))) AS c (name)
    CROSS JOIN today
    WHERE coalesce(v.status::TEXT, 'open') = 'open'
      AND (co.verification_status::TEXT = 'approved' OR (e.company_id IS NULL AND e.status::TEXT = 'Verified')
           OR EXISTS (SELECT 1 FROM esmdd.job_fair_vacancies jfv WHERE jfv.job_vacancy_id = v.id))
      AND (v.valid_until IS NULL OR v.valid_until::DATE >= today.d)
      AND esmdd.fit_requirement_text(c.name) IS NOT NULL
      AND (p_course_key IS NULL OR esmdd.normalize_match_key(c.name) = p_course_key)
    ORDER BY v.id, esmdd.normalize_match_key(c.name)
  ),
  demand AS (
    SELECT vc.ckey, vc.pkey, min(vc.raw_course) AS raw_course, min(vc.raw_place) AS raw_place,
           count(*)::INT AS vacancies, sum(vc.slots)::INT AS slots
    FROM vacancy_courses vc
    GROUP BY vc.ckey, vc.pkey
  ),
  -- Added up instead of joined: the planner can't tell how many rows these lists have, and a wrong guess makes
  -- it compare every pair
  cells AS (
    SELECT x.ckey, x.pkey, max(x.held_as) AS held_as, max(x.asked_as) AS asked_as, max(x.lvl) AS lvl, max(x.raw_place) AS raw_place,
           sum(x.vacancies)::INT AS vacancies, sum(x.slots)::INT AS slots, sum(x.n)::INT AS n
    FROM (
      SELECT s.ckey, s.pkey, s.raw_course AS held_as, NULL::TEXT AS asked_as, s.lvl, NULL::TEXT AS raw_place, 0 AS vacancies, 0 AS slots, s.n
      FROM supply s
      UNION ALL
      SELECT d.ckey, d.pkey, NULL, d.raw_course, NULL, d.raw_place, d.vacancies, d.slots, 0
      FROM demand d
    ) x
    GROUP BY x.ckey, x.pkey
  )
  SELECT
    k.ckey,
    coalesce(k.held_as, k.asked_as),
    k.lvl,
    k.pkey,
    esmdd.skills_demand_place_name(k.pkey, k.raw_place),
    k.vacancies,
    k.slots,
    k.n
  FROM cells k
  WHERE k.ckey IS NOT NULL
    AND (SELECT esmdd.skills_training_is_staff());
$function$;

CREATE OR REPLACE FUNCTION esmdd.skills_demand_course_rows(p_supply text DEFAULT 'UNEMPLOYED'::text, p_course_key text DEFAULT NULL::text)
 RETURNS TABLE(course_key text, course text, level text, applicants integer, places integer[], vacancies integer, demand_slots integer, gap integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH mu AS (
    SELECT applicants.sr_normalize_geo(t.name) AS pkey, t.ord
    FROM unnest(applicants.sr_agusan_municipalities()) WITH ORDINALITY AS t (name, ord)
  ),
  -- The course list's names, compared once per course and not once per course and row
  catalog AS MATERIALIZED (
    SELECT esmdd.normalize_match_key(c.name) AS course_key, c.name, c.level, c.sort_order, c.id FROM core.courses c
  ),
  grid AS MATERIALIZED (
    SELECT x.*, esmdd.skills_demand_in_province(x.place_key) AS inside
    FROM esmdd.skills_demand_course_grid(coalesce(p_supply, 'UNEMPLOYED'), p_course_key) x
  ),
  -- A town's own gap and spare jobseekers; a place outside the province has neither (no supply is counted there)
  g AS MATERIALIZED (
    SELECT
      gr.*,
      CASE WHEN gr.inside THEN greatest(gr.demand - gr.supply, 0) ELSE 0 END AS local_gap,
      CASE WHEN gr.inside THEN greatest(gr.supply - gr.demand, 0) ELSE 0 END AS local_spare
    FROM grid gr
  ),
  agg AS (
    SELECT
      g.course_key,
      mode() WITHIN GROUP (ORDER BY g.raw_course) AS raw_course,
      mode() WITHIN GROUP (ORDER BY g.level) AS lvl,
      sum(g.supply)::INT AS applicants,
      sum(g.vacancies)::INT AS vacancies,
      sum(g.demand)::INT AS slots,
      (
        coalesce(sum(g.local_gap) FILTER (WHERE g.demand > 0), 0)
        -- Outside employers' slots (LRA / SRA) the towns' spare jobseekers can't fill
        + greatest(coalesce(sum(g.demand) FILTER (WHERE NOT g.inside), 0) - coalesce(sum(g.local_spare), 0), 0)
      )::INT AS gap
    FROM g
    GROUP BY g.course_key
  )
  SELECT
    a.course_key,
    coalesce(lc.name, a.raw_course)::TEXT,
    coalesce(a.lvl, lc.level)::TEXT,
    a.applicants,
    ARRAY(
      SELECT coalesce(c.supply, 0)
      FROM mu
      LEFT JOIN g c ON c.course_key = a.course_key AND c.place_key = mu.pkey
      ORDER BY mu.ord
    ),
    a.vacancies,
    a.slots,
    a.gap
  FROM agg a
  LEFT JOIN LATERAL (
    SELECT cc.name, cc.level
    FROM catalog cc
    WHERE cc.course_key = a.course_key
    ORDER BY (cc.level = a.lvl) DESC NULLS LAST, cc.sort_order, cc.id
    LIMIT 1
  ) lc ON true;
$function$;

CREATE OR REPLACE FUNCTION esmdd.skills_demand_course_map(p_supply text DEFAULT 'UNEMPLOYED'::text, p_level text DEFAULT NULL::text)
 RETURNS TABLE(place_key text, place text, vacancies integer, demand integer, supply integer, gap integer, surplus integer, can_supply integer, items_in_demand integer, items_with_gap integer, held_count integer, top_gaps jsonb, top_supply jsonb, top_held jsonb)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH raw AS (
    SELECT x.* FROM esmdd.skills_demand_course_grid(coalesce(p_supply, 'UNEMPLOYED'), NULL) x
    WHERE x.place_key <> 'unspecified'
  ),
  catalog AS MATERIALIZED (
    SELECT esmdd.normalize_match_key(c.name) AS course_key, c.name, c.level, c.sort_order, c.id FROM core.courses c
  ),
  -- One name and level per course, as skills_demand_course_rows spells it
  course_info AS (
    SELECT
      r.course_key,
      coalesce(lc.name, r.raw_course)::TEXT AS name,
      coalesce(r.lvl, lc.level)::TEXT AS lvl,
      r.total_demand
    FROM (
      SELECT
        x.course_key,
        mode() WITHIN GROUP (ORDER BY x.raw_course) AS raw_course,
        mode() WITHIN GROUP (ORDER BY x.level) AS lvl,
        sum(x.demand) AS total_demand
      FROM raw x
      GROUP BY x.course_key
    ) r
    LEFT JOIN LATERAL (
      SELECT cc.name, cc.level
      FROM catalog cc
      WHERE cc.course_key = r.course_key
      ORDER BY (cc.level = r.lvl) DESC NULLS LAST, cc.sort_order, cc.id
      LIMIT 1
    ) lc ON true
  ),
  g AS (
    SELECT
      x.course_key,
      x.place_key,
      x.place,
      x.vacancies,
      x.demand,
      x.supply,
      greatest(x.demand - x.supply, 0) AS gap,
      greatest(x.supply - x.demand, 0) AS surplus,
      ci.name,
      ci.total_demand > 0 AS is_asked
    FROM raw x
    JOIN course_info ci ON ci.course_key = x.course_key
    WHERE coalesce(nullif(p_level, ''), 'ALL') = 'ALL'
       OR (p_level = 'OTHER' AND ci.lvl IS NULL)
       OR ci.lvl = p_level
  ),
  course_gaps AS (
    SELECT g.course_key, sum(g.gap)::INT AS total_gap FROM g GROUP BY g.course_key
  ),
  gx AS (
    SELECT g.*, least(g.surplus, coalesce(cg.total_gap, 0)) AS usable
    FROM g LEFT JOIN course_gaps cg ON cg.course_key = g.course_key
  ),
  -- Up to three places with jobseekers to spare, and three that are short. A town is never in both lists.
  spare_places AS (
    SELECT o.course_key, jsonb_agg(jsonb_build_object('place', o.place, 'count', o.surplus) ORDER BY o.rn) AS places
    FROM (
      SELECT gx.course_key, gx.place, gx.surplus, row_number() OVER (PARTITION BY gx.course_key ORDER BY gx.surplus DESC, gx.place) AS rn
      FROM gx WHERE gx.surplus > 0
    ) o
    WHERE o.rn <= 3
    GROUP BY o.course_key
  ),
  short_places AS (
    SELECT o.course_key, jsonb_agg(jsonb_build_object('place', o.place, 'count', o.gap) ORDER BY o.rn) AS places
    FROM (
      SELECT gx.course_key, gx.place, gx.gap, row_number() OVER (PARTITION BY gx.course_key ORDER BY gx.gap DESC, gx.place) AS rn
      FROM gx WHERE gx.gap > 0
    ) o
    WHERE o.rn <= 3
    GROUP BY o.course_key
  ),
  ranked_gaps AS (
    SELECT gx.*, row_number() OVER (PARTITION BY gx.place_key ORDER BY gx.gap DESC, gx.demand DESC, gx.name) AS rn
    FROM gx WHERE gx.gap > 0
  ),
  gap_items AS (
    SELECT
      r.place_key,
      jsonb_agg(
        jsonb_build_object(
          'key', r.course_key,
          'name', r.name,
          'demand', r.demand,
          'supply', r.supply,
          'gap', r.gap,
          'places', coalesce(o.places, '[]'::JSONB)
        )
        ORDER BY r.rn
      ) AS items
    FROM ranked_gaps r
    LEFT JOIN spare_places o ON o.course_key = r.course_key
    WHERE r.rn <= 5
    GROUP BY r.place_key
  ),
  ranked_supply AS (
    SELECT gx.*, row_number() OVER (PARTITION BY gx.place_key ORDER BY gx.usable DESC, gx.surplus DESC, gx.name) AS rn
    FROM gx WHERE gx.usable > 0
  ),
  supply_items AS (
    SELECT
      r.place_key,
      jsonb_agg(
        jsonb_build_object(
          'key', r.course_key,
          'name', r.name,
          'demand', r.demand,
          'supply', r.supply,
          'surplus', r.surplus,
          'places', coalesce(o.places, '[]'::JSONB)
        )
        ORDER BY r.rn
      ) AS items
    FROM ranked_supply r
    LEFT JOIN short_places o ON o.course_key = r.course_key
    WHERE r.rn <= 5
    GROUP BY r.place_key
  ),
  ranked_held AS (
    SELECT gx.*, row_number() OVER (PARTITION BY gx.place_key ORDER BY gx.supply DESC, gx.name) AS rn
    FROM gx WHERE gx.supply > 0
  ),
  held_items AS (
    SELECT r.place_key, jsonb_agg(jsonb_build_object('key', r.course_key, 'name', r.name, 'count', r.supply) ORDER BY r.rn) AS items
    FROM ranked_held r
    WHERE r.rn <= 5
    GROUP BY r.place_key
  ),
  places AS (
    SELECT
      gx.place_key,
      min(gx.place) AS place,
      sum(gx.vacancies)::INT AS vacancies,
      sum(gx.demand)::INT AS demand,
      coalesce(sum(gx.supply) FILTER (WHERE gx.is_asked), 0)::INT AS supply,
      sum(gx.gap)::INT AS gap,
      coalesce(sum(gx.surplus) FILTER (WHERE gx.is_asked), 0)::INT AS surplus,
      sum(gx.usable)::INT AS can_supply,
      (count(*) FILTER (WHERE gx.demand > 0))::INT AS items_in_demand,
      (count(*) FILTER (WHERE gx.gap > 0))::INT AS items_with_gap,
      (count(*) FILTER (WHERE gx.supply > 0))::INT AS held_count
    FROM gx
    GROUP BY gx.place_key
  )
  SELECT
    p.place_key,
    p.place,
    p.vacancies,
    p.demand,
    p.supply,
    p.gap,
    p.surplus,
    p.can_supply,
    p.items_in_demand,
    p.items_with_gap,
    p.held_count,
    coalesce(gi.items, '[]'::JSONB),
    coalesce(si.items, '[]'::JSONB),
    coalesce(hi.items, '[]'::JSONB)
  FROM places p
  LEFT JOIN gap_items gi ON gi.place_key = p.place_key
  LEFT JOIN supply_items si ON si.place_key = p.place_key
  LEFT JOIN held_items hi ON hi.place_key = p.place_key
  WHERE (SELECT esmdd.skills_training_is_staff())
  ORDER BY p.gap DESC, p.demand DESC, p.can_supply DESC, p.place;
$function$;

CREATE OR REPLACE FUNCTION esmdd.skills_training_recommendations(p_period text DEFAULT '6M'::text, p_supply text DEFAULT 'UNEMPLOYED'::text)
 RETURNS TABLE(skill_id integer, skill_name text, category text, vacancies integer, employers integer, demand integer, supply integer, gap integer, spare_elsewhere integer, coverable integer, in_training integer, need integer, action text, places jsonb, planned_trainings integer, last_trained date)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
 SET work_mem TO '16MB'
AS $function$
  WITH ctx AS (
    SELECT
      (now() AT TIME ZONE 'Asia/Manila')::DATE AS today,
      (SELECT esmdd.skills_training_is_staff()) AS is_staff,
      CASE WHEN (SELECT esmdd.skills_training_is_staff()) THEN NULL
           ELSE nullif(applicants.sr_normalize_geo(core.current_municipality()), '') END AS town,
      coalesce(p_supply, 'UNEMPLOYED') = 'ALL' AS all_supply
  ),
  allowed AS (
    SELECT c.*,
      CASE coalesce(p_period, '6M')
        WHEN 'YEAR' THEN date_trunc('year', c.today)::DATE
        WHEN '2Y' THEN (c.today - INTERVAL '2 years')::DATE
        ELSE (c.today - INTERVAL '6 months')::DATE
      END AS since
    FROM ctx c
    -- Provincial PESO / admin, or a Municipal PESO with a town on the account
    WHERE c.is_staff OR (core.has_role('municipal_peso') AND c.town IS NOT NULL)
  ),
  -- One row per vacancy and required skill posted in the period (two wordings of one skill count once)
  vacancy_skills AS (
    SELECT DISTINCT
      v.id AS vacancy_id,
      -- The employer: its company account, or the establishment when PESO encoded it without one
      coalesce(c.id, e.id) AS company_id,
      ks.skill_id AS sid,
      greatest(coalesce(v.vacancy_count, 1), 1) AS slots,
      coalesce(nullif(applicants.sr_normalize_geo(e.city_municipality), ''), 'unspecified') AS pkey,
      e.city_municipality AS raw_place
    FROM esmdd.job_vacancies v
    JOIN employers.establishments e ON e.id = v.establishment_id
    LEFT JOIN employers.companies c ON c.id = e.company_id
    JOIN esmdd.job_vacancy_skills ks ON ks.job_vacancy_id = v.id AND ks.is_required AND ks.skill_id IS NOT NULL
    CROSS JOIN allowed a
    WHERE (c.verification_status::TEXT = 'approved' OR (e.company_id IS NULL AND e.status::TEXT = 'Verified')
           OR EXISTS (SELECT 1 FROM esmdd.job_fair_vacancies jfv WHERE jfv.job_vacancy_id = v.id))
      AND coalesce(v.posting_date::DATE, v.created_at::DATE) >= a.since
  ),
  demand AS (
    SELECT vs.sid, vs.pkey, min(vs.raw_place) AS raw_place,
           count(*)::INT AS vacancies, sum(vs.slots)::INT AS slots,
           array_agg(DISTINCT vs.company_id) AS companies
    FROM vacancy_skills vs
    GROUP BY vs.sid, vs.pkey
  ),
  wanted AS (
    SELECT DISTINCT d.sid FROM demand d
  ),
  -- A skill recorded twice for a person (checklist and training) counts once
  held AS (
    SELECT DISTINCT i.skill_id AS sid, i.applicant_id
    FROM applicants.applicant_skill_index i
    WHERE i.skill_id IN (SELECT w.sid FROM wanted w)
  ),
  holders AS (
    SELECT h.sid, sp.municipality_key AS pkey, (count(*) FILTER (WHERE al.all_supply OR lower(coalesce(a.employment_status, 'Unemployed')) LIKE '%unemployed%'))::INT AS n
    FROM held h
    JOIN applicants.sr_profiles sp ON sp.applicant_id = h.applicant_id AND sp.is_agusan
    JOIN applicants.applicants a ON a.id = h.applicant_id
    CROSS JOIN allowed al
    GROUP BY h.sid, sp.municipality_key
    -- Filtered here and not in the joins, where the planner expects almost no one to be left and picks a slow plan
    HAVING count(*) FILTER (WHERE al.all_supply OR lower(coalesce(a.employment_status, 'Unemployed')) LIKE '%unemployed%') > 0
  ),
  trained AS (
    SELECT ts.skill_id AS sid, sp.municipality_key AS pkey, count(DISTINCT p.applicant_id)::INT AS n
    FROM esmdd.skills_training_skills ts
    JOIN esmdd.skills_training_participants p ON p.training_id = ts.training_id AND p.completion_status = 'Completed'
    JOIN applicants.sr_profiles sp ON sp.applicant_id = p.applicant_id AND sp.is_agusan
    CROSS JOIN allowed a
    WHERE ts.skill_id IN (SELECT w.sid FROM wanted w)
      AND (a.all_supply OR p.employment_status NOT IN ('Hired', 'Self-Employed'))
      AND NOT EXISTS (
        SELECT 1 FROM applicants.applicant_skill_index i
        WHERE i.applicant_id = p.applicant_id AND i.skill_id = ts.skill_id
      )
    GROUP BY ts.skill_id, sp.municipality_key
  ),
  -- Still enrolled in a training of the skill that hasn't ended: supply on the way
  enrolled AS (
    SELECT ts.skill_id AS sid, sp.municipality_key AS pkey, count(DISTINCT p.applicant_id)::INT AS n
    FROM esmdd.skills_training_skills ts
    JOIN esmdd.skills_trainings t ON t.id = ts.training_id
    JOIN esmdd.skills_training_participants p ON p.training_id = t.id AND p.completion_status = 'Enrolled'
    JOIN applicants.sr_profiles sp ON sp.applicant_id = p.applicant_id AND sp.is_agusan
    CROSS JOIN allowed a
    WHERE ts.skill_id IN (SELECT w.sid FROM wanted w)
      AND t.end_date >= a.today
    GROUP BY ts.skill_id, sp.municipality_key
  ),
  cells AS (
    SELECT d.sid, d.pkey FROM demand d
    UNION SELECT h.sid, h.pkey FROM holders h
    UNION SELECT t.sid, t.pkey FROM trained t
  ),
  grid AS (
    SELECT
      k.sid,
      k.pkey,
      esmdd.skills_demand_place_name(k.pkey, d.raw_place) AS place,
      coalesce(d.vacancies, 0) AS vacancies,
      coalesce(d.slots, 0) AS demand,
      d.companies,
      coalesce(h.n, 0) + coalesce(t.n, 0) AS supply,
      greatest(coalesce(d.slots, 0) - coalesce(h.n, 0) - coalesce(t.n, 0), 0) AS gap,
      greatest(coalesce(h.n, 0) + coalesce(t.n, 0) - coalesce(d.slots, 0), 0) AS surplus,
      coalesce(en.n, 0) AS enrolled,
      (a.town IS NULL OR k.pkey = a.town) AS in_scope
    FROM cells k
    CROSS JOIN allowed a
    LEFT JOIN demand d ON d.sid = k.sid AND d.pkey = k.pkey
    LEFT JOIN holders h ON h.sid = k.sid AND h.pkey = k.pkey
    LEFT JOIN trained t ON t.sid = k.sid AND t.pkey = k.pkey
    LEFT JOIN enrolled en ON en.sid = k.sid AND en.pkey = k.pkey
    WHERE k.pkey <> 'unspecified' OR d.slots IS NOT NULL
  ),
  employers_of AS (
    SELECT g.sid, count(DISTINCT c)::INT AS n
    FROM grid g CROSS JOIN LATERAL unnest(g.companies) AS c
    WHERE g.in_scope
    GROUP BY g.sid
  ),
  short_places AS (
    SELECT x.sid, jsonb_agg(jsonb_build_object('place', x.place, 'gap', x.gap) ORDER BY x.rn) AS places
    FROM (
      SELECT g.sid, g.place, g.gap, row_number() OVER (PARTITION BY g.sid ORDER BY g.gap DESC, g.place) AS rn
      FROM grid g WHERE g.in_scope AND g.gap > 0
    ) x
    WHERE x.rn <= 3
    GROUP BY x.sid
  ),
  per_skill AS (
    SELECT
      g.sid,
      coalesce(sum(g.vacancies) FILTER (WHERE g.in_scope), 0)::INT AS vacancies,
      coalesce(sum(g.demand) FILTER (WHERE g.in_scope), 0)::INT AS demand,
      coalesce(sum(g.supply) FILTER (WHERE g.in_scope), 0)::INT AS supply,
      coalesce(sum(g.gap) FILTER (WHERE g.in_scope), 0)::INT AS gap,
      -- Province: spare jobseekers in any town; a Municipal PESO: in the other towns
      coalesce(sum(g.surplus) FILTER (WHERE g.pkey <> 'unspecified' AND (g.in_scope = false OR (SELECT a.town FROM allowed a) IS NULL)), 0)::INT AS spare,
      coalesce(sum(g.enrolled) FILTER (WHERE g.in_scope), 0)::INT AS enrolled
    FROM grid g
    GROUP BY g.sid
  ),
  trainings AS (
    SELECT
      ts.skill_id AS sid,
      (count(*) FILTER (WHERE t.end_date >= a.today))::INT AS planned,
      max(t.end_date) FILTER (WHERE t.end_date < a.today) AS last_trained
    FROM esmdd.skills_training_skills ts
    JOIN esmdd.skills_trainings t ON t.id = ts.training_id
    CROSS JOIN allowed a
    WHERE ts.skill_id IN (SELECT w.sid FROM wanted w)
      -- A Municipal PESO counts the trainings held in its town or with no town set
      AND (a.town IS NULL OR t.municipality IS NULL OR applicants.sr_normalize_geo(t.municipality) = a.town)
    GROUP BY ts.skill_id
  ),
  scored AS (
    SELECT
      ps.*,
      least(ps.gap, ps.spare) AS coverable,
      least(greatest(ps.gap - least(ps.gap, ps.spare), 0), ps.enrolled) AS in_training,
      greatest(ps.gap - least(ps.gap, ps.spare) - ps.enrolled, 0) AS need
    FROM per_skill ps
    WHERE ps.demand > 0
  )
  SELECT
    s.sid,
    sk.name::TEXT,
    coalesce(nullif(btrim(sk.category), ''), 'Uncategorized')::TEXT,
    s.vacancies,
    coalesce(eo.n, 0),
    s.demand,
    s.supply,
    s.gap,
    s.spare,
    s.coverable,
    s.in_training,
    s.need,
    CASE
      WHEN s.need > 0 THEN 'TRAIN'
      WHEN s.gap = 0 THEN 'COVERED'
      WHEN s.coverable > 0 THEN 'REFER'
      ELSE 'IN_TRAINING'
    END,
    coalesce(sp.places, '[]'::JSONB),
    coalesce(tr.planned, 0),
    tr.last_trained
  FROM scored s
  JOIN core.skills sk ON sk.id = s.sid
  LEFT JOIN employers_of eo ON eo.sid = s.sid
  LEFT JOIN short_places sp ON sp.sid = s.sid
  LEFT JOIN trainings tr ON tr.sid = s.sid
  ORDER BY s.need DESC, s.gap DESC, coalesce(eo.n, 0) DESC, s.demand DESC, sk.name;
$function$;

-- ─── 5. Skills Repository ───
-- Skills are counted in one pass for all the places, then added up for the whole. Before, every town (or every
-- barangay of a town, twice) counted its own people again. place_key is '*' for all the places together.
-- Without a town it counts by town, 'in ' for the province's own and 'out ' for others; with one, by barangay.
-- Name, category and source are the most common ones, the first in the alphabet on a tie, as in sr_skill_counts.

CREATE OR REPLACE FUNCTION applicants.sr_skill_counts_by_place(p_town_key text DEFAULT NULL::text)
 RETURNS TABLE(place_key text, skill_name text, category text, source text, people integer)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
 SET work_mem TO '16MB'
AS $function$
  WITH counted AS MATERIALIZED (
    SELECT CASE WHEN p.is_agusan THEN 'in ' ELSE 'out ' END || p.municipality_key AS pkey,
           s.skill_key, s.skill_name, s.category, s.source, count(*) AS n
    FROM applicants.sr_profiles p
    JOIN applicants.sr_skills s ON s.applicant_id = p.applicant_id
    WHERE p_town_key IS NULL
    GROUP BY p.is_agusan, p.municipality_key, s.skill_key, s.skill_name, s.category, s.source
    UNION ALL
    SELECT 'brgy ' || p.barangay_key, s.skill_key, s.skill_name, s.category, s.source, count(*)
    FROM applicants.sr_profiles p
    JOIN applicants.sr_skills s ON s.applicant_id = p.applicant_id
    WHERE p.municipality_key = p_town_key
    GROUP BY p.barangay_key, s.skill_key, s.skill_name, s.category, s.source
  ),
  cells AS MATERIALIZED (
    SELECT c.pkey, c.skill_key, c.skill_name, c.category, c.source, c.n FROM counted c
    UNION ALL
    SELECT '*', c.skill_key, c.skill_name, c.category, c.source, sum(c.n)::BIGINT
    FROM counted c
    GROUP BY c.skill_key, c.skill_name, c.category, c.source
  ),
  totals AS (
    SELECT c.pkey, c.skill_key, sum(c.n)::INT AS people, count(*) AS variants,
           min(c.skill_name) AS skill_name, min(c.category) AS category, min(c.source) AS source
    FROM cells c
    GROUP BY c.pkey, c.skill_key
  ),
  -- Only a skill written in more than one way needs the most common of each
  varied AS (
    SELECT c.* FROM cells c JOIN totals t ON t.pkey = c.pkey AND t.skill_key = c.skill_key AND t.variants > 1
  ),
  names AS (
    SELECT DISTINCT ON (x.pkey, x.skill_key) x.pkey, x.skill_key, x.v
    FROM (SELECT c.pkey, c.skill_key, c.skill_name AS v, sum(c.n) AS n FROM varied c GROUP BY c.pkey, c.skill_key, c.skill_name) x
    ORDER BY x.pkey, x.skill_key, x.n DESC, x.v
  ),
  categories AS (
    SELECT DISTINCT ON (x.pkey, x.skill_key) x.pkey, x.skill_key, x.v
    FROM (SELECT c.pkey, c.skill_key, c.category AS v, sum(c.n) AS n FROM varied c GROUP BY c.pkey, c.skill_key, c.category) x
    ORDER BY x.pkey, x.skill_key, x.n DESC, x.v
  ),
  sources AS (
    SELECT DISTINCT ON (x.pkey, x.skill_key) x.pkey, x.skill_key, x.v
    FROM (SELECT c.pkey, c.skill_key, c.source AS v, sum(c.n) AS n FROM varied c GROUP BY c.pkey, c.skill_key, c.source) x
    ORDER BY x.pkey, x.skill_key, x.n DESC, x.v
  )
  SELECT t.pkey, coalesce(a.v, t.skill_name), coalesce(b.v, t.category), coalesce(c.v, t.source), t.people
  FROM totals t
  LEFT JOIN names a ON a.pkey = t.pkey AND a.skill_key = t.skill_key
  LEFT JOIN categories b ON b.pkey = t.pkey AND b.skill_key = t.skill_key
  LEFT JOIN sources c ON c.pkey = t.pkey AND c.skill_key = t.skill_key;
$function$;

REVOKE ALL ON FUNCTION applicants.sr_skill_counts_by_place(text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION applicants.skill_repository_summary()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_rows JSONB;
  v_stats JSONB;
  v_skills JSONB;
  v_by_place JSONB;
BEGIN
  PERFORM applicants.sr_assert_staff();

  SELECT jsonb_object_agg(x.place_key, x.skills) INTO v_by_place
  FROM (
    SELECT c.place_key,
           jsonb_agg(jsonb_build_object('name', c.skill_name, 'count', c.people, 'category', c.category, 'source', c.source)
                     ORDER BY c.people DESC, c.skill_name) AS skills
    FROM applicants.sr_skill_counts_by_place() c
    GROUP BY c.place_key
  ) x;

  WITH agusan AS (
    SELECT name, applicants.sr_normalize_geo(name) AS key FROM unnest(applicants.sr_agusan_municipalities()) AS name
  ),
  outside AS (
    SELECT p.municipality_key AS key,
           (array_agg(p.municipality ORDER BY p.sort_at DESC NULLS LAST, p.applicant_id))[1] AS name,
           (array_agg(p.province ORDER BY p.sort_at DESC NULLS LAST, p.applicant_id))[1] AS province
    FROM applicants.sr_profiles p
    WHERE NOT p.is_agusan AND p.municipality_key NOT IN ('', 'agusan del sur', 'unknown')
    GROUP BY p.municipality_key
  ),
  munis AS (
    SELECT a.key, a.name, 'Agusan del Sur'::TEXT AS province, true AS is_agusan FROM agusan a
    UNION ALL
    SELECT o.key, o.name, coalesce(o.province, 'Outside Agusan del Sur'), false FROM outside o
  ),
  muni_rows AS (
    SELECT m.*, ids.total, ids.lowland, ids.upland, ids.wetland, ids.distinct_barangays,
           (SELECT count(*)::INT FROM public.municipalities mu
              JOIN public.barangays b ON b.municipality_id = mu.id
            WHERE m.is_agusan AND applicants.sr_normalize_geo(mu.name) = m.key) AS db_barangays
    FROM munis m
    CROSS JOIN LATERAL (
      SELECT count(*)::INT AS total,
             count(*) FILTER (WHERE m.is_agusan AND p.lpii_tag = 'LOWLAND')::INT AS lowland,
             count(*) FILTER (WHERE m.is_agusan AND p.lpii_tag = 'UPLAND')::INT AS upland,
             count(*) FILTER (WHERE m.is_agusan AND p.lpii_tag = 'WETLAND')::INT AS wetland,
             count(DISTINCT p.barangay_key) FILTER (WHERE p.barangay <> 'Unknown')::INT AS distinct_barangays
      FROM applicants.sr_profiles p
      WHERE p.municipality_key = m.key AND p.is_agusan = m.is_agusan
    ) ids
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'name', r.name,
           'province', r.province,
           'isAgusanDelSur', r.is_agusan,
           'barangays', CASE WHEN r.is_agusan THEN r.db_barangays ELSE r.distinct_barangays END,
           'totalApplicants', r.total,
           'lowlandApplicants', r.lowland,
           'uplandApplicants', r.upland,
           'wetlandApplicants', r.wetland,
           'allSkills', coalesce(v_by_place -> (CASE WHEN r.is_agusan THEN 'in ' ELSE 'out ' END || r.key), '[]'::jsonb)
         ) ORDER BY NOT r.is_agusan, r.name), '[]'::jsonb)
  INTO v_rows
  FROM muni_rows r;

  SELECT jsonb_build_object(
    'totalApplicants', count(*)::INT,
    'agusanApplicants', count(*) FILTER (WHERE p.is_agusan)::INT,
    'outsideApplicants', count(*) FILTER (WHERE NOT p.is_agusan)::INT,
    'lowlandApplicants', count(*) FILTER (WHERE p.is_agusan AND p.lpii_tag = 'LOWLAND')::INT,
    'uplandApplicants', count(*) FILTER (WHERE p.is_agusan AND p.lpii_tag = 'UPLAND')::INT,
    'wetlandApplicants', count(*) FILTER (WHERE p.is_agusan AND p.lpii_tag = 'WETLAND')::INT,
    'totalUniqueSkills', (SELECT count(DISTINCT s.skill_key)::INT FROM applicants.sr_skills s)
  )
  INTO v_stats
  FROM applicants.sr_profiles p;

  v_skills := v_by_place -> '*';

  RETURN jsonb_build_object('stats', v_stats, 'municipalities', v_rows, 'skills', coalesce(v_skills, '[]'::jsonb));
END;
$function$;

CREATE OR REPLACE FUNCTION applicants.skill_repository_municipality(p_name text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_key TEXT := applicants.sr_normalize_geo(p_name);
  v_is_agusan BOOLEAN := EXISTS (
    SELECT 1 FROM unnest(applicants.sr_agusan_municipalities()) n WHERE applicants.sr_normalize_geo(n) = v_key
  );
  v_muni_id UUID;
  v_by_place JSONB;
  v_province TEXT;
  v_breakdown JSONB;
  v_barangays JSONB;
  v_counts RECORD;
BEGIN
  PERFORM applicants.sr_assert_place(p_name);

  SELECT mu.id INTO v_muni_id FROM public.municipalities mu
  WHERE applicants.sr_normalize_geo(mu.name) = v_key ORDER BY mu.name LIMIT 1;

  SELECT (array_agg(p.province ORDER BY p.sort_at DESC NULLS LAST, p.applicant_id))[1]
  INTO v_province
  FROM applicants.sr_profiles p WHERE p.municipality_key = v_key;

  SELECT count(*)::INT AS total,
         count(*) FILTER (WHERE v_is_agusan AND p.lpii_tag = 'LOWLAND')::INT AS lowland,
         count(*) FILTER (WHERE v_is_agusan AND p.lpii_tag = 'UPLAND')::INT AS upland,
         count(*) FILTER (WHERE v_is_agusan AND p.lpii_tag = 'WETLAND')::INT AS wetland
  INTO v_counts
  FROM applicants.sr_profiles p WHERE p.municipality_key = v_key;

  -- Per barangay, and '*' for the whole town: every skill, the names only, and the first three
  SELECT jsonb_object_agg(x.place_key, jsonb_build_object('all', x.skills, 'names', x.names, 'top', x.top)) INTO v_by_place
  FROM (
    SELECT c.place_key,
           jsonb_agg(jsonb_build_object('name', c.skill_name, 'count', c.people, 'category', c.category, 'source', c.source)
                     ORDER BY c.people DESC, c.skill_name) AS skills,
           jsonb_agg(c.skill_name ORDER BY c.people DESC, c.skill_name) AS names,
           jsonb_agg(jsonb_build_object('name', c.skill_name, 'count', c.people, 'category', c.category, 'source', c.source)
                     ORDER BY c.people DESC, c.skill_name) FILTER (WHERE c.rn <= 3) AS top
    FROM (
      SELECT s.*, row_number() OVER (PARTITION BY s.place_key ORDER BY s.people DESC, s.skill_name) AS rn
      FROM applicants.sr_skill_counts_by_place(v_key) s
    ) c
    GROUP BY c.place_key
  ) x;
  v_breakdown := coalesce(v_by_place -> '*' -> 'all', '[]'::jsonb);

  WITH known AS (
    SELECT applicants.sr_normalize_barangay(b.name) AS key, b.name, coalesce(b.lpii_tag, 'LOWLAND') AS lpii_tag
    FROM public.barangays b WHERE b.municipality_id = v_muni_id
  ),
  typed AS (
    SELECT p.barangay_key AS key,
           (array_agg(p.barangay ORDER BY p.sort_at DESC NULLS LAST, p.applicant_id))[1] AS name,
           CASE WHEN v_is_agusan THEN (array_agg(p.lpii_tag ORDER BY p.sort_at DESC NULLS LAST, p.applicant_id))[1] END AS lpii_tag
    FROM applicants.sr_profiles p
    WHERE p.municipality_key = v_key AND p.barangay_key NOT IN (SELECT key FROM known)
    GROUP BY p.barangay_key
  ),
  all_barangays AS (
    (SELECT DISTINCT ON (key) key, name, lpii_tag FROM known ORDER BY key, name)
    UNION ALL
    SELECT key, name, lpii_tag FROM typed
  ),
  barangay_rows AS (
    SELECT ab.name, ab.lpii_tag, coalesce(n.cnt, 0) AS cnt, v_by_place -> ('brgy ' || ab.key) AS skills
    FROM all_barangays ab
    LEFT JOIN (
      SELECT p.barangay_key, count(*)::INT AS cnt
      FROM applicants.sr_profiles p WHERE p.municipality_key = v_key
      GROUP BY p.barangay_key
    ) n ON n.barangay_key = ab.key
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'name', r.name,
           'lpiiTag', r.lpii_tag,
           'applicantsCount', r.cnt,
           'topSkills', coalesce(r.skills -> 'top', '[]'::jsonb),
           'allSkills', coalesce(r.skills -> 'names', '[]'::jsonb)
         ) ORDER BY r.cnt DESC, r.name), '[]'::jsonb)
  INTO v_barangays
  FROM barangay_rows r;

  RETURN jsonb_build_object(
    'municipality', p_name,
    'province', CASE WHEN v_is_agusan THEN 'Agusan del Sur' ELSE coalesce(v_province, 'Outside Agusan del Sur') END,
    'isAgusanDelSur', v_is_agusan,
    'totalApplicants', v_counts.total,
    'lowlandApplicants', v_counts.lowland,
    'uplandApplicants', v_counts.upland,
    'wetlandApplicants', v_counts.wetland,
    'uniqueSkillsCount', jsonb_array_length(v_breakdown),
    'skillsBreakdown', v_breakdown,
    'categories', (SELECT coalesce(jsonb_agg(DISTINCT e->>'category' ORDER BY e->>'category'), '[]'::jsonb)
                   FROM jsonb_array_elements(v_breakdown) e),
    'barangayRows', v_barangays
  );
END;
$function$;
