-- 205: the four queries that used most of the database's time in the load test (match score, vacancies for the
-- town, applicants of a job, Municipal PESO dashboard) do less work. Results are unchanged. Safe to run again.

-- ─── Small text helpers ───
-- They run hundreds of times per request, and a helper with its own search_path setting is planned again on each
-- call. Written as RETURN they are bound to their functions when created, so they need no search_path setting
-- and are merged into the query that calls them.

CREATE OR REPLACE FUNCTION esmdd.normalize_match_key(p_value text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
RETURN nullif(lower(regexp_replace(btrim(coalesce(p_value, '')), '\s+', ' ', 'g')), '');

CREATE OR REPLACE FUNCTION core.normalize_place(p_value text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
RETURN nullif(trim(
    regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(
      regexp_replace(lower(trim(coalesce(p_value, ''))), '\s+', ' ', 'g'),
      '^city of\s+', ''),
      '^municipality of\s+', ''),
      '^municipality\s+', ''),
      '^city\s+', ''),
      '\s+city$', '')
  ), '');

CREATE OR REPLACE FUNCTION applicants.sr_normalize_geo(p_value text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
RETURN trim(
    regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(
      lower(trim(coalesce(p_value, ''))),
      '^city of\s+', '', 'i'),
      '^municipality of\s+', '', 'i'),
      '^municipality\s+', '', 'i'),
      '^city\s+', '', 'i'),
      '\s+city$', '', 'i')
  );

CREATE OR REPLACE FUNCTION applicants.applicant_municipality(p_address jsonb)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
RETURN COALESCE(
    NULLIF(p_address ->> 'city_municipality', ''),
    NULLIF(p_address ->> 'municipality', ''),
    NULLIF(p_address ->> 'city', ''),
    NULLIF(p_address ->> 'geographic', ''),
    'Agusan del Sur'
  );

CREATE OR REPLACE FUNCTION esmdd.match_jsonb_array(p_value jsonb)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
RETURN CASE jsonb_typeof(p_value)
    WHEN 'array' THEN p_value
    WHEN 'object' THEN jsonb_build_array(p_value)
    ELSE '[]'::JSONB
  END;

CREATE OR REPLACE FUNCTION esmdd.fit_requirement_text(p_value text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
RETURN CASE
    WHEN esmdd.normalize_match_key(p_value) IS NULL THEN NULL
    WHEN esmdd.normalize_match_key(p_value) IN ('none', 'n/a', 'na', 'not required') THEN NULL
    ELSE btrim(p_value)
  END;

CREATE OR REPLACE FUNCTION esmdd.fit_skill_matches(p_skill jsonb, p_ids integer[], p_keys text[])
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
RETURN coalesce((p_skill ->> 'id')::INTEGER = ANY (p_ids), false)
      OR coalesce((p_skill ->> 'key') = ANY (p_keys), false);

CREATE OR REPLACE FUNCTION esmdd.fit_ratio_status(p_ratio numeric)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
RETURN CASE WHEN p_ratio >= 1 THEN 'met' WHEN p_ratio > 0 THEN 'partial' ELSE 'unmet' END;

CREATE OR REPLACE FUNCTION esmdd.vacancy_education_rank(p_level text)
 RETURNS smallint
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
RETURN CASE esmdd.normalize_match_key(p_level)
    WHEN 'elementary graduate' THEN 1
    WHEN 'high school graduate' THEN 2
    WHEN 'senior high school graduate' THEN 3
    WHEN 'technical-vocational / tesda graduate' THEN 4
    WHEN 'college level' THEN 5
    WHEN 'college graduate' THEN 6
    WHEN 'post-graduate / masteral' THEN 7
    WHEN 'doctorate' THEN 8
  END::SMALLINT;

-- Same rules, planned once per connection
CREATE OR REPLACE FUNCTION esmdd.applicant_education_rank(p_level text, p_year_graduated text)
 RETURNS smallint
 LANGUAGE plpgsql
 IMMUTABLE PARALLEL SAFE
 SET search_path TO ''
AS $function$
DECLARE
  lvl TEXT := esmdd.normalize_match_key(p_level);
  graduated BOOLEAN := nullif(btrim(coalesce(p_year_graduated, '')), '') IS NOT NULL OR lvl ~ '(^|[^a-z])graduate';
BEGIN
  RETURN CASE
    WHEN lvl IS NULL THEN NULL
    WHEN lvl LIKE '%doctor%' THEN 8
    WHEN lvl LIKE '%post%grad%' OR lvl LIKE '%master%' THEN 7
    WHEN lvl LIKE '%college%' OR lvl LIKE '%tertiary%' THEN CASE WHEN graduated THEN 6 ELSE 5 END
    WHEN lvl LIKE '%vocational%' OR lvl LIKE '%tesda%' THEN CASE WHEN graduated THEN 4 ELSE 3 END
    WHEN lvl LIKE '%senior high%' THEN CASE WHEN graduated THEN 3 ELSE 2 END
    WHEN lvl LIKE '%secondary%' OR lvl LIKE '%high school%' THEN CASE WHEN graduated THEN 2 ELSE 1 END
    WHEN lvl LIKE '%elementary%' OR lvl LIKE '%primary%' THEN CASE WHEN graduated THEN 1 ELSE 0 END
    END::SMALLINT;
END;
$function$;

CREATE OR REPLACE FUNCTION esmdd.training_duration_hours(p_duration text)
 RETURNS numeric
 LANGUAGE plpgsql
 IMMUTABLE PARALLEL SAFE
 SET search_path TO ''
AS $function$
DECLARE
  txt TEXT := lower(coalesce(p_duration, ''));
  unit_match TEXT[] := regexp_match(txt, '(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|days?|weeks?|wks?|months?|mos?)\y');
  bare_match TEXT[];
BEGIN
  IF unit_match IS NOT NULL THEN
    RETURN unit_match[1]::NUMERIC * CASE left(unit_match[2], 1)
      WHEN 'd' THEN 8
      WHEN 'w' THEN 40
      WHEN 'm' THEN 160
      ELSE 1
    END;
  END IF;
  bare_match := regexp_match(txt, '^\s*(\d+(?:\.\d+)?)\s*$');
  RETURN bare_match[1]::NUMERIC;
END;
$function$;

-- ─── Match score: a job's requirements ───
-- Only a language whose text contains the key can match it, so the others are not split into their names
CREATE OR REPLACE FUNCTION esmdd.language_accept_keys(p_key text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT coalesce(jsonb_agg(DISTINCT s.k) FILTER (WHERE s.k IS NOT NULL), '[]'::JSONB)
  FROM (
    SELECT p_key AS k
    UNION ALL
    SELECT unnest(l.keys)
    FROM (
      SELECT array_agg(esmdd.normalize_match_key(x)) || esmdd.normalize_match_key(g.name) AS keys
      FROM core.languages g
      CROSS JOIN LATERAL regexp_split_to_table(concat_ws(';', g.name, g.aliases), '[/;]') AS x
      WHERE NOT g.requires_specify
        AND strpos(esmdd.normalize_match_key(concat_ws(';', g.name, g.aliases)), p_key) > 0
      GROUP BY g.id, g.name
    ) l
    WHERE p_key = ANY (l.keys)
  ) s;
$function$;

-- ─── Vacancies for the town ───
CREATE OR REPLACE FUNCTION esmdd.municipal_vacancy_supply(p_supply text DEFAULT 'UNEMPLOYED'::text)
 RETURNS TABLE(row_id text, source text, vacancy_id uuid, job_fair_id uuid, job_fair_title text, job_fair_date date, job_fair_town text, activity_id uuid, activity_type text, activity_date date, activity_town text, position_title text, employer_name text, place text, slots integer, valid_until date, is_open boolean, is_my_town boolean, required_skills text[], linked_skills integer, ready integer, partial integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH ctx AS (
    SELECT
      nullif(applicants.sr_normalize_geo(core.current_municipality()), '') AS town,
      (now() AT TIME ZONE 'Asia/Manila')::DATE AS today
    WHERE core.has_role('municipal_peso')
  ),
  company_rows AS (
    SELECT
      'company:' || v.id::TEXT AS row_id,
      'company'::TEXT AS source,
      v.id AS vacancy_id,
      NULL::UUID AS job_fair_id,
      NULL::TEXT AS job_fair_title,
      NULL::DATE AS job_fair_date,
      NULL::TEXT AS job_fair_town,
      NULL::UUID AS activity_id,
      NULL::TEXT AS activity_type,
      NULL::DATE AS activity_date,
      NULL::TEXT AS activity_town,
      v.position_title::TEXT AS position_title,
      coalesce(nullif(btrim(c.company_name), ''), e.business_name)::TEXT AS employer_name,
      coalesce(nullif(btrim(e.city_municipality), ''), 'Unspecified')::TEXT AS place,
      greatest(coalesce(v.vacancy_count, 1), 1)::INT AS slots,
      v.valid_until::DATE AS valid_until,
      (coalesce(v.status::TEXT, 'open') = 'open' AND (v.valid_until IS NULL OR v.valid_until::DATE >= x.today)) AS is_open,
      coalesce(applicants.sr_normalize_geo(e.city_municipality) = x.town, false) AS is_my_town
    FROM esmdd.job_vacancies v
    JOIN employers.establishments e ON e.id = v.establishment_id
    LEFT JOIN employers.companies c ON c.id = e.company_id
    CROSS JOIN ctx x
    WHERE x.town IS NOT NULL
      -- A company opening is one a registered company posted itself: an approved company account
      AND c.verification_status::TEXT = 'approved'
      -- A recruitment activity's job order lives in job_vacancies too (041), even after the agency claims
      -- its establishment (074): it is listed as the activity's vacancy (activity_rows), not as a company opening
      AND NOT EXISTS (SELECT 1 FROM esmdd.recruitment_activity_vacancies rav WHERE rav.job_vacancy_id = v.id)
  ),
  job_fair_rows AS (
    SELECT
      'job_fair:' || jfv.id::TEXT AS row_id,
      'job_fair'::TEXT AS source,
      v.id AS vacancy_id,
      f.id AS job_fair_id,
      f.title::TEXT AS job_fair_title,
      f.start_date::DATE AS job_fair_date,
      nullif(btrim(f.municipality), '')::TEXT AS job_fair_town,
      NULL::UUID AS activity_id,
      NULL::TEXT AS activity_type,
      NULL::DATE AS activity_date,
      NULL::TEXT AS activity_town,
      v.position_title::TEXT AS position_title,
      coalesce(nullif(btrim(c.company_name), ''), e.business_name)::TEXT AS employer_name,
      coalesce(nullif(btrim(e.city_municipality), ''), 'Unspecified')::TEXT AS place,
      greatest(coalesce(jfv.vacancy_count, v.vacancy_count, 1), 1)::INT AS slots,
      f.end_date::DATE AS valid_until,
      (coalesce(jfv.status::TEXT, 'open') = 'open' AND f.end_date::DATE >= x.today) AS is_open,
      coalesce(applicants.sr_normalize_geo(f.municipality) = x.town, false) AS is_my_town
    FROM esmdd.job_fair_vacancies jfv
    JOIN esmdd.job_fairs f ON f.id = jfv.job_fair_id
    JOIN esmdd.job_vacancies v ON v.id = jfv.job_vacancy_id
    JOIN employers.establishments e ON e.id = v.establishment_id
    LEFT JOIN employers.companies c ON c.id = e.company_id
    CROSS JOIN ctx x
    WHERE x.town IS NOT NULL
  ),
  activity_rows AS (
    SELECT
      'recruitment_activity:' || rav.id::TEXT AS row_id,
      'recruitment_activity'::TEXT AS source,
      v.id AS vacancy_id,
      NULL::UUID AS job_fair_id,
      NULL::TEXT AS job_fair_title,
      NULL::DATE AS job_fair_date,
      NULL::TEXT AS job_fair_town,
      a.id AS activity_id,
      a.type::TEXT AS activity_type,
      a.start_date::DATE AS activity_date,
      nullif(btrim(a.office_municipality), '')::TEXT AS activity_town,
      v.position_title::TEXT AS position_title,
      coalesce(nullif(btrim(c.company_name), ''), e.business_name)::TEXT AS employer_name,
      coalesce(nullif(btrim(a.city_municipality), ''), nullif(btrim(e.city_municipality), ''), 'Unspecified')::TEXT AS place,
      greatest(coalesce(rav.vacancy_count, v.vacancy_count, 1), 1)::INT AS slots,
      a.end_date::DATE AS valid_until,
      (coalesce(rav.status::TEXT, 'open') = 'open' AND (a.end_date IS NULL OR a.end_date::DATE >= x.today)) AS is_open,
      coalesce(applicants.sr_normalize_geo(a.office_municipality) = x.town, false) AS is_my_town
    FROM esmdd.recruitment_activity_vacancies rav
    JOIN esmdd.recruitment_activities a ON a.id = rav.activity_id
    JOIN esmdd.job_vacancies v ON v.id = rav.job_vacancy_id
    JOIN employers.establishments e ON e.id = v.establishment_id
    LEFT JOIN employers.companies c ON c.id = e.company_id
    CROSS JOIN ctx x
    WHERE x.town IS NOT NULL
  ),
  vrows AS (
    SELECT * FROM company_rows
    UNION ALL
    SELECT * FROM job_fair_rows
    UNION ALL
    SELECT * FROM activity_rows
  ),
  req AS (
    SELECT DISTINCT ks.job_vacancy_id AS vacancy_id, ks.skill_id
    FROM esmdd.job_vacancy_skills ks
    WHERE ks.is_required AND ks.skill_id IS NOT NULL
      AND ks.job_vacancy_id IN (SELECT r.vacancy_id FROM vrows r)
  ),
  need AS (
    SELECT q.vacancy_id, count(*)::INT AS n FROM req q GROUP BY q.vacancy_id
  ),
  -- The town's jobseekers and the wanted skills each one has. The skill is checked in the FILTER, so the query
  -- starts from the town's people and not from everyone in the province with one of the skills.
  people AS (
    SELECT i.applicant_id,
           array_agg(DISTINCT i.skill_id ORDER BY i.skill_id)
             FILTER (WHERE i.skill_id = ANY (ARRAY(SELECT DISTINCT q.skill_id FROM req q))) AS skills
    FROM applicants.applicant_skill_index i
    JOIN applicants.sr_profiles sp ON sp.applicant_id = i.applicant_id
    JOIN applicants.applicants a ON a.id = i.applicant_id
    CROSS JOIN ctx x
    WHERE (sp.municipality_key = x.town)
      AND (coalesce(p_supply, 'UNEMPLOYED') = 'ALL' OR lower(coalesce(a.employment_status, 'Unemployed')) LIKE '%unemployed%')
    GROUP BY i.applicant_id
  ),
  -- Jobseekers with the same skills are compared with the vacancies once, together
  skill_sets AS (
    SELECT row_number() OVER () AS set_no, p.skills, count(*)::INT AS people
    FROM people p
    WHERE p.skills IS NOT NULL
    GROUP BY p.skills
  ),
  set_skills AS MATERIALIZED (
    SELECT s.set_no, s.people, k.skill_id
    FROM skill_sets s
    CROSS JOIN LATERAL unnest(s.skills) AS k (skill_id)
  ),
  -- Joined to the table, not to req: the database can't tell how long req is, and compared every skill with
  -- every vacancy's
  hits AS (
    SELECT ks.job_vacancy_id AS vacancy_id, s.set_no, s.people, count(DISTINCT ks.skill_id)::INT AS n
    FROM set_skills s
    JOIN esmdd.job_vacancy_skills ks ON ks.skill_id = s.skill_id AND ks.is_required
    GROUP BY ks.job_vacancy_id, s.set_no, s.people
  ),
  supply AS (
    SELECT
      h.vacancy_id,
      (sum(h.people) FILTER (WHERE h.n >= nd.n))::INT AS ready,
      (sum(h.people) FILTER (WHERE h.n < nd.n))::INT AS partial
    FROM hits h
    JOIN need nd ON nd.vacancy_id = h.vacancy_id
    GROUP BY h.vacancy_id
  ),
  names AS (
    SELECT ks.job_vacancy_id AS vacancy_id,
           array_agg(DISTINCT btrim(ks.skill_name) ORDER BY btrim(ks.skill_name)) AS skills
    FROM esmdd.job_vacancy_skills ks
    WHERE ks.is_required AND nullif(btrim(ks.skill_name), '') IS NOT NULL
      AND ks.job_vacancy_id IN (SELECT r.vacancy_id FROM vrows r)
    GROUP BY ks.job_vacancy_id
  )
  SELECT
    r.row_id,
    r.source,
    r.vacancy_id,
    r.job_fair_id,
    r.job_fair_title,
    r.job_fair_date,
    r.job_fair_town,
    r.activity_id,
    r.activity_type,
    r.activity_date,
    r.activity_town,
    r.position_title,
    r.employer_name,
    r.place,
    r.slots,
    r.valid_until,
    r.is_open,
    r.is_my_town,
    coalesce(nm.skills, ARRAY[]::TEXT[]),
    coalesce(nd.n, 0),
    CASE WHEN nd.n IS NULL THEN NULL ELSE coalesce(s.ready, 0) END,
    CASE WHEN nd.n IS NULL THEN NULL ELSE coalesce(s.partial, 0) END
  FROM vrows r
  LEFT JOIN need nd ON nd.vacancy_id = r.vacancy_id
  LEFT JOIN supply s ON s.vacancy_id = r.vacancy_id
  LEFT JOIN names nm ON nm.vacancy_id = r.vacancy_id
  ORDER BY r.is_open DESC, r.is_my_town DESC, coalesce(r.job_fair_date, r.activity_date) DESC NULLS LAST, r.slots DESC,
           r.position_title, r.row_id
  LIMIT 2000;
$function$;

-- ─── Municipal PESO dashboard ───
-- The jobseeker counts read this index instead of every full record of the town. It starts with the same column
-- as idx_applicants_municipality_key, which it replaces.
CREATE INDEX IF NOT EXISTS idx_applicants_town_counts ON applicants.applicants (municipality_key)
  INCLUDE (created_at, employment_status, has_disability, is_4ps_beneficiary);
DROP INDEX IF EXISTS applicants.idx_applicants_municipality_key;

CREATE OR REPLACE FUNCTION esmdd.municipal_peso_dashboard()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_place TEXT := core.current_municipality();
  v_name TEXT := core.current_municipality_name();
  v_jobseekers JSONB;
  v_vacancies JSONB;
  v_companies JSONB;
  v_endorsements JSONB;
  v_skills JSONB;
  v_ids UUID[];
BEGIN
  IF NOT core.has_role('municipal_peso') THEN
    RAISE EXCEPTION 'Only Municipal PESO accounts have a municipal dashboard.' USING ERRCODE = '42501';
  END IF;
  IF v_place IS NULL THEN
    RETURN jsonb_build_object('municipality', NULL);
  END IF;

  SELECT jsonb_build_object(
    'total', count(*),
    'thisMonth', count(*) FILTER (WHERE a.created_at >= date_trunc('month', now())),
    'unemployed', count(*) FILTER (WHERE lower(coalesce(a.employment_status, 'unemployed')) LIKE '%unemployed%'),
    'employed', count(*) FILTER (WHERE lower(coalesce(a.employment_status, '')) LIKE '%employed%'
                                   AND lower(coalesce(a.employment_status, '')) NOT LIKE '%unemployed%'),
    'pwd', count(*) FILTER (WHERE coalesce(a.has_disability, false)),
    'fourPs', count(*) FILTER (WHERE coalesce(a.is_4ps_beneficiary, false))
  )
  INTO v_jobseekers
  FROM applicants.applicants a
  WHERE a.municipality_key = v_place;

  SELECT jsonb_build_object(
    'open', count(*) FILTER (WHERE v.status = 'open' AND (v.valid_until IS NULL OR v.valid_until >= current_date)),
    'slots', coalesce(sum(v.vacancy_count) FILTER (WHERE v.status = 'open' AND (v.valid_until IS NULL OR v.valid_until >= current_date)), 0),
    'total', count(*)
  )
  INTO v_vacancies
  FROM esmdd.job_vacancies v
  JOIN employers.establishments e ON e.id = v.establishment_id
  WHERE e.town_key = v_place;

  SELECT jsonb_build_object(
    -- Same status as the Companies page: a company with an account goes by its verification
    'verified', count(*) FILTER (WHERE CASE WHEN e.company_id IS NULL THEN e.status = 'Verified'
                                            ELSE c.verification_status::TEXT = 'approved' END),
    'pending', count(*) FILTER (WHERE CASE WHEN e.company_id IS NULL THEN e.status = 'Pending'
                                           ELSE coalesce(c.verification_status::TEXT, 'pending') = 'pending' END),
    'total', count(*)
  )
  INTO v_companies
  FROM employers.establishments e
  LEFT JOIN employers.companies c ON c.id = e.company_id
  WHERE e.id IN (SELECT employers.my_office_establishment_ids());

  SELECT jsonb_build_object(
    'pending', count(*) FILTER (WHERE x.status = 'pending'),
    'accepted', count(*) FILTER (WHERE x.status = 'accepted'),
    'returned', count(*) FILTER (WHERE x.status = 'returned')
  )
  INTO v_endorsements
  FROM esmdd.peso_endorsements x
  WHERE x.kind = 'applicant' AND core.normalize_place(x.to_municipality) = v_place;

  -- The town's most common skills (skill repository index, 110)
  SELECT coalesce(array_agg(p.applicant_id), ARRAY[]::UUID[]) INTO v_ids
  FROM applicants.sr_profiles p
  WHERE p.municipality_key = applicants.sr_normalize_geo(v_name);
  v_skills := applicants.sr_skill_counts(v_ids, 5);

  RETURN jsonb_build_object(
    'municipality', v_name,
    'jobseekers', v_jobseekers,
    'vacancies', v_vacancies,
    'companies', v_companies,
    'endorsements', v_endorsements,
    'topSkills', coalesce(v_skills, '[]'::jsonb)
  );
END;
$function$;
