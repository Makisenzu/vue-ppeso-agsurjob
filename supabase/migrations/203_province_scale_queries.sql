-- 203: lists, scores and reports stay fast with a whole province of records. Results are unchanged. Safe to run again.

-- Barangay tag lookups (GIP applicant lists) read an index instead of every barangay for each applicant
CREATE INDEX IF NOT EXISTS idx_barangays_name_lookup ON public.barangays (lower(btrim(name)), id DESC);

-- The town list and its keys, worked out once here instead of cleaning 14 names for every cell of a report
CREATE OR REPLACE FUNCTION applicants.sr_agusan_municipality_keys()
 RETURNS text[]
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
 SET search_path TO ''
AS $function$
  SELECT ARRAY['bayugan', 'bunawan', 'esperanza', 'la paz', 'loreto', 'prosperidad', 'rosario',
               'san francisco', 'san luis', 'santa josefa', 'sibagat', 'talacogon', 'trento', 'veruela'];
$function$;

DO $$
BEGIN
  IF applicants.sr_agusan_municipality_keys() IS DISTINCT FROM
     (SELECT array_agg(applicants.sr_normalize_geo(t.n) ORDER BY t.o) FROM unnest(applicants.sr_agusan_municipalities()) WITH ORDINALITY AS t (n, o)) THEN
    RAISE EXCEPTION 'sr_agusan_municipality_keys() no longer matches sr_agusan_municipalities()';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION esmdd.skills_demand_place_name(p_key text, p_fallback text)
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  SELECT coalesce(
    (applicants.sr_agusan_municipalities())[array_position(applicants.sr_agusan_municipality_keys(), p_key)],
    nullif(btrim(coalesce(p_fallback, '')), ''),
    'Unspecified'
  );
$function$;

CREATE OR REPLACE FUNCTION esmdd.skills_demand_in_province(p_place_key text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
 SET search_path TO ''
AS $function$
  SELECT p_place_key = 'unspecified'
      OR p_place_key = ANY (applicants.sr_agusan_municipality_keys());
$function$;

-- The report rows are built once, then read several times
CREATE OR REPLACE FUNCTION esmdd.skills_demand_rows(p_municipality text DEFAULT NULL::text, p_supply text DEFAULT 'UNEMPLOYED'::text, p_skill_id integer DEFAULT NULL::integer)
 RETURNS TABLE(skill_id integer, skill_name text, category text, vacancies integer, demand_slots integer, supply integer, trained integer, gap integer, places text[], closed_vacancies integer, closed_slots integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH m AS (
    SELECT nullif(applicants.sr_normalize_geo(CASE WHEN coalesce(p_municipality, 'ALL') = 'ALL' THEN '' ELSE p_municipality END), '') AS q
  ),
  grid AS MATERIALIZED (
    SELECT x.*, esmdd.skills_demand_in_province(x.place_key) AS inside
    FROM esmdd.skills_demand_grid(coalesce(p_supply, 'UNEMPLOYED'), p_skill_id) x
  ),
  -- A town's own gap and spare jobseekers; a place outside the province has neither (no supply is counted there)
  g AS MATERIALIZED (
    SELECT
      gr.*,
      CASE WHEN gr.inside THEN greatest(gr.demand - gr.supply - gr.trained, 0) ELSE 0 END AS local_gap,
      CASE WHEN gr.inside THEN greatest(gr.supply + gr.trained - gr.demand, 0) ELSE 0 END AS local_spare
    FROM grid gr
  )
  SELECT
    g.skill_id,
    s.name::TEXT,
    coalesce(nullif(btrim(s.category), ''), 'Uncategorized')::TEXT,
    coalesce((sum(g.vacancies) FILTER (WHERE m.q IS NULL OR g.place_key = m.q))::INT, 0),
    coalesce((sum(g.demand) FILTER (WHERE m.q IS NULL OR g.place_key = m.q))::INT, 0),
    sum(g.supply)::INT,
    sum(g.trained)::INT,
    (
      coalesce(sum(g.local_gap) FILTER (WHERE g.demand > 0 AND (m.q IS NULL OR g.place_key = m.q)), 0)
      -- Province-wide: outside employers' slots (LRA / SRA) the towns' spare jobseekers can't fill
      + CASE WHEN m.q IS NULL
          THEN greatest(coalesce(sum(g.demand) FILTER (WHERE NOT g.inside), 0) - coalesce(sum(g.local_spare), 0), 0)
          ELSE 0
        END
    )::INT,
    coalesce(
      array_agg(g.place ORDER BY g.local_gap DESC, g.demand DESC, g.place)
        FILTER (WHERE g.demand > 0 AND g.inside AND (m.q IS NULL OR g.place_key = m.q)),
      '{}'::TEXT[]
    ),
    coalesce((sum(g.closed_vacancies) FILTER (WHERE m.q IS NULL OR g.place_key = m.q))::INT, 0),
    coalesce((sum(g.closed_demand) FILTER (WHERE m.q IS NULL OR g.place_key = m.q))::INT, 0)
  FROM g
  CROSS JOIN m
  JOIN core.skills s ON s.id = g.skill_id
  GROUP BY g.skill_id, s.name, s.category, m.q
  HAVING coalesce(sum(g.demand + g.closed_demand) FILTER (WHERE m.q IS NULL OR g.place_key = m.q), 0) > 0;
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
    FROM core.courses cc
    WHERE esmdd.normalize_match_key(cc.name) = a.course_key
    ORDER BY (cc.level = a.lvl) DESC NULLS LAST, cc.sort_order, cc.id
    LIMIT 1
  ) lc ON true;
$function$;

CREATE OR REPLACE FUNCTION esmdd.skills_demand_course_grid(p_supply text DEFAULT 'UNEMPLOYED'::text, p_course_key text DEFAULT NULL::text)
 RETURNS TABLE(course_key text, raw_course text, level text, place_key text, place text, vacancies integer, demand integer, supply integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH today AS (
    SELECT (now() AT TIME ZONE 'Asia/Manila')::DATE AS d
  ),
  -- One row per jobseeker and course on their education record
  edu AS (
    SELECT
      a.id AS applicant_id,
      k.ckey,
      btrim(e.value ->> 'course') AS raw_course,
      CASE e.value ->> 'level'
        WHEN 'Senior High School' THEN 'shs_strand'
        WHEN 'Technical-Vocational' THEN 'techvoc'
        WHEN 'College / Tertiary' THEN 'tertiary'
        WHEN 'Post-Graduate / Masteral' THEN 'graduate'
      END AS lvl,
      sp.municipality_key AS pkey
    FROM applicants.applicants a
    JOIN applicants.sr_profiles sp ON sp.applicant_id = a.id AND sp.is_agusan
    CROSS JOIN LATERAL jsonb_array_elements(
      CASE WHEN jsonb_typeof(a.educational_background) = 'array' THEN a.educational_background ELSE '[]'::JSONB END
    ) AS e (value)
    CROSS JOIN LATERAL (SELECT esmdd.normalize_match_key(e.value ->> 'course') AS ckey OFFSET 0) k
    -- The same blanks fit_requirement_text() leaves out, on the key already worked out
    WHERE k.ckey NOT IN ('none', 'n/a', 'na', 'not required')
      AND (p_course_key IS NULL OR k.ckey = p_course_key)
      AND (coalesce(p_supply, 'UNEMPLOYED') = 'ALL' OR lower(coalesce(a.employment_status, 'Unemployed')) LIKE '%unemployed%')
  ),
  supply AS (
    SELECT
      ed.ckey,
      ed.pkey,
      mode() WITHIN GROUP (ORDER BY ed.raw_course) AS raw_course,
      mode() WITHIN GROUP (ORDER BY ed.lvl) AS lvl,
      count(DISTINCT ed.applicant_id)::INT AS n
    FROM edu ed
    GROUP BY ed.ckey, ed.pkey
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
  cells AS (
    SELECT s.ckey, s.pkey FROM supply s
    UNION SELECT d.ckey, d.pkey FROM demand d
  )
  SELECT
    k.ckey,
    coalesce(s.raw_course, d.raw_course),
    s.lvl,
    k.pkey,
    esmdd.skills_demand_place_name(k.pkey, d.raw_place),
    coalesce(d.vacancies, 0),
    coalesce(d.slots, 0),
    coalesce(s.n, 0)
  FROM cells k
  LEFT JOIN supply s ON s.ckey = k.ckey AND s.pkey = k.pkey
  LEFT JOIN demand d ON d.ckey = k.ckey AND d.pkey = k.pkey
  WHERE k.ckey IS NOT NULL
    AND (SELECT esmdd.skills_training_is_staff());
$function$;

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
  WHERE core.normalize_place(e.city_municipality) = v_place;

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

-- What a vacancy accepts (every wording of its eligibility, license and languages) is worked out once per vacancy, so
-- scoring a jobseeker no longer reads the whole eligibility and language lists. The scores stay the same.
CREATE OR REPLACE FUNCTION esmdd.eligibility_accept_keys(p_keys text[])
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT coalesce(jsonb_agg(DISTINCT s.k) FILTER (WHERE s.k IS NOT NULL), '[]'::JSONB)
  FROM (
    SELECT unnest(p_keys) AS k
    UNION ALL
    SELECT unnest(l.keys)
    FROM (
      SELECT ARRAY[esmdd.normalize_match_key(e.name), esmdd.normalize_match_key(e.abbreviation)] AS keys
      FROM core.eligibilities e
    ) l
    WHERE l.keys && p_keys
  ) s;
$function$;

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
      GROUP BY g.id, g.name
    ) l
    WHERE p_key = ANY (l.keys)
  ) s;
$function$;

REVOKE EXECUTE ON FUNCTION esmdd.eligibility_accept_keys(text[]), esmdd.language_accept_keys(text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION esmdd.job_vacancy_fit_requirements(p_job_vacancy_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v esmdd.job_vacancies%ROWTYPE;
  v_eligibility TEXT;
  v_license TEXT;
BEGIN
  SELECT * INTO v FROM esmdd.job_vacancies WHERE id = p_job_vacancy_id;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  v_eligibility := esmdd.fit_requirement_text(v.eligibility);
  v_license := esmdd.fit_requirement_text(v.license);

  RETURN jsonb_build_object(
    'education_level', esmdd.fit_requirement_text(v.educational_level),
    'courses', (
      SELECT coalesce(jsonb_agg(DISTINCT esmdd.fit_requirement_text(c)), '[]'::JSONB)
      FROM unnest(array_prepend(v.course_shs_strand, coalesce(v.related_courses, '{}'))) AS c
      WHERE esmdd.fit_requirement_text(c) IS NOT NULL
    ),
    'skills_required', (
      SELECT coalesce(jsonb_agg(jsonb_build_object('name', s.skill_name, 'key', s.skill_key, 'id', s.skill_id) ORDER BY s.skill_name), '[]'::JSONB)
      FROM esmdd.job_vacancy_skills s
      WHERE s.job_vacancy_id = v.id AND s.is_required
    ),
    'skills_optional', (
      SELECT coalesce(jsonb_agg(jsonb_build_object('name', s.skill_name, 'key', s.skill_key, 'id', s.skill_id) ORDER BY s.skill_name), '[]'::JSONB)
      FROM esmdd.job_vacancy_skills s
      WHERE s.job_vacancy_id = v.id AND NOT s.is_required
    ),
    'experience_months', CASE WHEN coalesce(v.work_experience_months, 0) > 0 THEN v.work_experience_months END,
    'eligibility', CASE WHEN v_eligibility IS NOT NULL THEN jsonb_build_object(
      'name', v_eligibility,
      'keys', to_jsonb(esmdd.eligibility_match_keys(v_eligibility)),
      'accept', esmdd.eligibility_accept_keys(esmdd.eligibility_match_keys(v_eligibility)),
      'listed', EXISTS (
        SELECT 1 FROM core.eligibilities e
        WHERE esmdd.normalize_match_key(v_eligibility)
          IN (esmdd.normalize_match_key(e.name), esmdd.normalize_match_key(e.abbreviation))
      )
    ) END,
    'license', CASE WHEN v_license IS NOT NULL THEN jsonb_build_object(
      'name', v_license,
      'keys', to_jsonb(esmdd.eligibility_match_keys(v_license)),
      'accept', esmdd.eligibility_accept_keys(esmdd.eligibility_match_keys(v_license)),
      'listed', EXISTS (
        SELECT 1 FROM core.eligibilities e
        WHERE esmdd.normalize_match_key(v_license)
          IN (esmdd.normalize_match_key(e.name), esmdd.normalize_match_key(e.abbreviation))
      )
    ) END,
    'training_hours', CASE WHEN coalesce(v.training_hours, 0) > 0 THEN v.training_hours END,
    'languages', (
      SELECT coalesce(jsonb_agg(DISTINCT jsonb_build_object(
        'name', btrim(l),
        'key', esmdd.normalize_match_key(l),
        'accept', esmdd.language_accept_keys(esmdd.normalize_match_key(l))
      )), '[]'::JSONB)
      FROM unnest(coalesce(v.language_dialect_spoken, '{}')) AS l
      WHERE esmdd.fit_requirement_text(l) IS NOT NULL
    )
  );
END;
$function$;

CREATE OR REPLACE FUNCTION esmdd.job_vacancy_fit_for(p_req jsonb, p_applicant applicants.applicants)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  w_skills_required CONSTANT INT := 30;
  w_education       CONSTANT INT := 15;
  w_course          CONSTANT INT := 15;
  w_experience      CONSTANT INT := 15;
  w_eligibility     CONSTANT INT := 10;
  w_license         CONSTANT INT := 10;
  w_training        CONSTANT INT := 5;
  w_skills_optional CONSTANT INT := 5;
  w_language        CONSTANT INT := 5;

  v_edu       JSONB := esmdd.match_jsonb_array(p_applicant.educational_background::JSONB);
  v_trainings JSONB := esmdd.match_jsonb_array(p_applicant.vocational_trainings::JSONB);
  v_work      JSONB := esmdd.match_jsonb_array(p_applicant.work_experiences::JSONB);
  v_elig      JSONB := esmdd.match_jsonb_array(p_applicant.eligibilities::JSONB);
  v_langs     JSONB := esmdd.match_jsonb_array(p_applicant.language_proficiencies::JSONB);

  v_skill_keys TEXT[];
  v_skill_ids  INTEGER[];
  v_elig_keys  TEXT[];
  v_lang_keys  TEXT[];
  v_rank       SMALLINT;
  v_rank_label TEXT;
  v_req_rank   SMALLINT;
  v_courses    JSONB;

  v_criteria JSONB := '[]'::JSONB;
  v_required JSONB;
  v_matched  JSONB;
  v_missing  JSONB;
  v_ratio    NUMERIC;
  v_status   TEXT;
  v_reason   TEXT;
  v_text     TEXT;
  v_num      NUMERIC;
  v_count    INT;
  v_req_num  NUMERIC;

  v_total   NUMERIC;
  v_earned  NUMERIC;
  v_scored  INT;
  v_met     INT;
  v_unknown INT;
  v_score   INT;
BEGIN
  IF p_req IS NULL OR p_applicant.id IS NULL THEN
    RETURN NULL;
  END IF;

  -- The applicant's skills: profile skills, NSRP other skills, and skills from trainings (084 header)
  SELECT coalesce(array_agg(DISTINCT s.k) FILTER (WHERE s.k IS NOT NULL), '{}')
  INTO v_skill_keys
  FROM (
    SELECT esmdd.normalize_match_key(sk.skill_name) AS k
    FROM applicants.applicant_skills sk
    WHERE p_applicant.profile_id IS NOT NULL AND sk.profile_id = p_applicant.profile_id
    UNION ALL
    SELECT esmdd.normalize_match_key(x) FROM unnest(coalesce(p_applicant.other_skills, '{}')) AS x
    UNION ALL
    SELECT esmdd.normalize_match_key(x)
    FROM regexp_split_to_table(coalesce(p_applicant.other_skills_specified, ''), '[,;\n]') AS x
    UNION ALL
    SELECT esmdd.normalize_match_key(x)
    FROM jsonb_array_elements(v_trainings) AS t
    CROSS JOIN LATERAL regexp_split_to_table(coalesce(t ->> 'skills_acquired', ''), '[,;\n]') AS x
  ) s;

  -- Skills the applicant's record maps to on the skill list (100)
  SELECT coalesce(array_agg(DISTINCT i.skill_id) FILTER (WHERE i.skill_id IS NOT NULL), '{}')
  INTO v_skill_ids
  FROM applicants.applicant_skill_index i
  WHERE i.applicant_id = p_applicant.id;

  -- Highest education entry
  SELECT r.rnk, r.label
  INTO v_rank, v_rank_label
  FROM (
    SELECT esmdd.applicant_education_rank(e ->> 'level', e ->> 'year_graduated') AS rnk, btrim(e ->> 'level') AS label
    FROM jsonb_array_elements(v_edu) AS e
  ) r
  ORDER BY r.rnk DESC NULLS LAST
  LIMIT 1;

  -- ── Must-have skills ──
  IF jsonb_array_length(coalesce(p_req -> 'skills_required', '[]'::JSONB)) > 0 THEN
    SELECT
      jsonb_agg(s ->> 'name'),
      coalesce(jsonb_agg(s ->> 'name') FILTER (WHERE esmdd.fit_skill_matches(s, v_skill_ids, v_skill_keys)), '[]'::JSONB),
      coalesce(jsonb_agg(s ->> 'name') FILTER (WHERE NOT esmdd.fit_skill_matches(s, v_skill_ids, v_skill_keys)), '[]'::JSONB),
      (count(*) FILTER (WHERE esmdd.fit_skill_matches(s, v_skill_ids, v_skill_keys)))::NUMERIC / count(*)
    INTO v_required, v_matched, v_missing, v_ratio
    FROM jsonb_array_elements(p_req -> 'skills_required') AS s;

    v_criteria := v_criteria || jsonb_build_array(jsonb_build_object(
      'key', 'skills_required', 'weight', w_skills_required,
      'status', esmdd.fit_ratio_status(v_ratio), 'ratio', round(v_ratio, 2),
      'required', v_required, 'matched', v_matched, 'missing', v_missing
    ));
  END IF;

  -- ── Education level ──
  IF p_req ->> 'education_level' IS NOT NULL THEN
    v_req_rank := esmdd.vacancy_education_rank(p_req ->> 'education_level');
    v_reason := NULL;
    IF v_req_rank IS NULL THEN
      v_status := 'unknown';
      v_reason := 'level_not_comparable';
    ELSIF v_rank IS NULL THEN
      v_status := 'unmet';
      v_reason := 'no_education_on_profile';
    ELSIF v_rank >= v_req_rank THEN
      v_status := 'met';
    ELSE
      v_status := 'unmet';
    END IF;

    v_criteria := v_criteria || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
      'key', 'education', 'weight', w_education,
      'status', v_status, 'ratio', CASE WHEN v_status = 'met' THEN 1 ELSE 0 END,
      'required', p_req ->> 'education_level', 'applicant', v_rank_label, 'reason', v_reason
    )));
  END IF;

  -- ── Course / strand ──
  IF jsonb_array_length(coalesce(p_req -> 'courses', '[]'::JSONB)) > 0 THEN
    SELECT coalesce(jsonb_agg(DISTINCT btrim(e ->> 'course')) FILTER (WHERE nullif(btrim(e ->> 'course'), '') IS NOT NULL), '[]'::JSONB)
    INTO v_courses
    FROM jsonb_array_elements(v_edu) AS e;

    v_text := NULL;
    v_reason := NULL;
    SELECT c #>> '{}'
    INTO v_text
    FROM jsonb_array_elements(p_req -> 'courses') AS c
    WHERE esmdd.normalize_match_key(c #>> '{}') IN (
      SELECT esmdd.normalize_match_key(x #>> '{}') FROM jsonb_array_elements(v_courses) AS x
    )
    LIMIT 1;

    IF v_text IS NOT NULL THEN
      v_status := 'met';
    ELSIF EXISTS (
      SELECT 1 FROM jsonb_array_elements_text(p_req -> 'courses') AS c
      WHERE esmdd.normalize_match_key(c) = 'any bachelor''s degree'
    ) AND coalesce(v_rank, 0) >= 6 THEN
      v_status := 'met';
      v_reason := 'any_bachelors_degree';
    ELSIF EXISTS (
      SELECT 1 FROM jsonb_array_elements_text(p_req -> 'courses') AS c
      WHERE esmdd.normalize_match_key(c) LIKE '%relevant to the job%'
    ) THEN
      v_status := 'unknown';
      v_reason := 'relevance_needs_review';
    ELSE
      v_status := 'unmet';
    END IF;

    v_criteria := v_criteria || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
      'key', 'course', 'weight', w_course,
      'status', v_status, 'ratio', CASE WHEN v_status = 'met' THEN 1 ELSE 0 END,
      'required', p_req -> 'courses', 'applicant', v_courses, 'matched', v_text, 'reason', v_reason
    )));
  END IF;

  -- ── Work experience ──
  v_req_num := (p_req ->> 'experience_months')::NUMERIC;
  IF v_req_num > 0 THEN
    SELECT coalesce(sum(substring(w ->> 'number_of_months' FROM '^\s*(\d{1,4})')::INT), 0)
    INTO v_num
    FROM jsonb_array_elements(v_work) AS w;

    v_ratio := least(v_num / v_req_num, 1);
    v_status := CASE WHEN v_ratio >= 1 THEN 'met' WHEN v_ratio >= 0.5 THEN 'partial' ELSE 'unmet' END;

    v_criteria := v_criteria || jsonb_build_array(jsonb_build_object(
      'key', 'experience', 'weight', w_experience,
      'status', v_status, 'ratio', CASE WHEN v_status = 'unmet' THEN 0 ELSE round(v_ratio, 2) END,
      'required_months', v_req_num::INT, 'applicant_months', v_num::INT
    ));
  END IF;

  -- ── Eligibility and license (NSRP keeps both under eligibilities) ──
  IF jsonb_typeof(p_req -> 'eligibility') = 'object' OR jsonb_typeof(p_req -> 'license') = 'object' THEN
    SELECT coalesce(array_agg(DISTINCT k.key) FILTER (WHERE k.key IS NOT NULL), '{}')
    INTO v_elig_keys
    FROM jsonb_array_elements(v_elig) AS e
    CROSS JOIN LATERAL (SELECT esmdd.normalize_match_key(e ->> 'eligibility_title') AS key) k;
  END IF;

  IF jsonb_typeof(p_req -> 'eligibility') = 'object' THEN
    v_reason := NULL;
    IF (p_req -> 'eligibility' -> 'accept') ?| v_elig_keys THEN
      v_status := 'met';
    ELSIF (p_req -> 'eligibility' ->> 'listed')::BOOLEAN THEN
      v_status := 'unmet';
    ELSE
      v_status := 'unknown';
      v_reason := 'unlisted_eligibility_needs_review';
    END IF;

    v_criteria := v_criteria || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
      'key', 'eligibility', 'weight', w_eligibility,
      'status', v_status, 'ratio', CASE WHEN v_status = 'met' THEN 1 ELSE 0 END,
      'required', p_req -> 'eligibility' ->> 'name', 'reason', v_reason
    )));
  END IF;

  IF jsonb_typeof(p_req -> 'license') = 'object' THEN
    v_reason := NULL;
    IF (p_req -> 'license' -> 'accept') ?| v_elig_keys THEN
      v_status := 'met';
    ELSIF (p_req -> 'license' ->> 'listed')::BOOLEAN THEN
      v_status := 'unmet';
    ELSE
      v_status := 'unknown';
      v_reason := 'unlisted_license_needs_review';
    END IF;

    v_criteria := v_criteria || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
      'key', 'license', 'weight', w_license,
      'status', v_status, 'ratio', CASE WHEN v_status = 'met' THEN 1 ELSE 0 END,
      'required', p_req -> 'license' ->> 'name', 'reason', v_reason
    )));
  END IF;

  -- ── Training hours: esmdd.training_duration_hours (102); a duration it can't read is unknown ──
  v_req_num := (p_req ->> 'training_hours')::NUMERIC;
  IF v_req_num > 0 THEN
    SELECT coalesce(sum(h.hours), 0), count(*) FILTER (WHERE h.hours IS NULL)
    INTO v_num, v_count
    FROM (
      SELECT esmdd.training_duration_hours(t ->> 'duration') AS hours
      FROM jsonb_array_elements(v_trainings) AS t
    ) h;

    v_reason := NULL;
    v_ratio := least(v_num / v_req_num, 1);
    IF v_ratio >= 1 THEN
      v_status := 'met';
    ELSIF v_count > 0 THEN
      v_status := 'unknown';
      v_reason := 'duration_not_in_hours';
    ELSE
      v_status := esmdd.fit_ratio_status(v_ratio);
    END IF;

    v_criteria := v_criteria || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
      'key', 'training', 'weight', w_training,
      'status', v_status, 'ratio', CASE WHEN v_status IN ('met', 'partial') THEN round(v_ratio, 2) ELSE 0 END,
      'required_hours', v_req_num::INT, 'applicant_hours', v_num, 'reason', v_reason
    )));
  END IF;

  -- ── Nice-to-have skills (scored, never counted as a requirement) ──
  IF jsonb_array_length(coalesce(p_req -> 'skills_optional', '[]'::JSONB)) > 0 THEN
    SELECT
      jsonb_agg(s ->> 'name'),
      coalesce(jsonb_agg(s ->> 'name') FILTER (WHERE esmdd.fit_skill_matches(s, v_skill_ids, v_skill_keys)), '[]'::JSONB),
      coalesce(jsonb_agg(s ->> 'name') FILTER (WHERE NOT esmdd.fit_skill_matches(s, v_skill_ids, v_skill_keys)), '[]'::JSONB),
      (count(*) FILTER (WHERE esmdd.fit_skill_matches(s, v_skill_ids, v_skill_keys)))::NUMERIC / count(*)
    INTO v_required, v_matched, v_missing, v_ratio
    FROM jsonb_array_elements(p_req -> 'skills_optional') AS s;

    v_criteria := v_criteria || jsonb_build_array(jsonb_build_object(
      'key', 'skills_optional', 'weight', w_skills_optional,
      'status', esmdd.fit_ratio_status(v_ratio), 'ratio', round(v_ratio, 2),
      'required', v_required, 'matched', v_matched, 'missing', v_missing
    ));
  END IF;

  -- ── Languages the applicant speaks or understands ──
  IF jsonb_array_length(coalesce(p_req -> 'languages', '[]'::JSONB)) > 0 THEN
    SELECT coalesce(array_agg(DISTINCT k.key) FILTER (WHERE k.key IS NOT NULL), '{}')
    INTO v_lang_keys
    FROM jsonb_array_elements(v_langs) AS l
    CROSS JOIN LATERAL (
      SELECT esmdd.normalize_match_key(l ->> 'language') AS key
      UNION ALL
      SELECT esmdd.normalize_match_key(x) FROM regexp_split_to_table(coalesce(l ->> 'language', ''), '/') AS x
    ) k
    WHERE lower(coalesce(l ->> 'speak', '')) IN ('true', 't')
       OR lower(coalesce(l ->> 'understand', '')) IN ('true', 't');

    SELECT
      jsonb_agg(s ->> 'name'),
      coalesce(jsonb_agg(s ->> 'name') FILTER (WHERE (s -> 'accept') ?| v_lang_keys), '[]'::JSONB),
      coalesce(jsonb_agg(s ->> 'name') FILTER (WHERE NOT ((s -> 'accept') ?| v_lang_keys)), '[]'::JSONB),
      (count(*) FILTER (WHERE (s -> 'accept') ?| v_lang_keys))::NUMERIC / count(*)
    INTO v_required, v_matched, v_missing, v_ratio
    FROM jsonb_array_elements(p_req -> 'languages') AS s;

    v_criteria := v_criteria || jsonb_build_array(jsonb_build_object(
      'key', 'language', 'weight', w_language,
      'status', esmdd.fit_ratio_status(v_ratio), 'ratio', round(v_ratio, 2),
      'required', v_required, 'matched', v_matched, 'missing', v_missing
    ));
  END IF;

  -- ── Score ──
  SELECT
    coalesce(sum((c ->> 'weight')::NUMERIC), 0),
    coalesce(sum((c ->> 'weight')::NUMERIC * CASE c ->> 'status'
      WHEN 'met' THEN 1
      WHEN 'partial' THEN coalesce((c ->> 'ratio')::NUMERIC, 0)
      ELSE 0
    END), 0),
    count(*) FILTER (WHERE c ->> 'key' <> 'skills_optional'),
    count(*) FILTER (WHERE c ->> 'key' <> 'skills_optional' AND c ->> 'status' = 'met'),
    count(*) FILTER (WHERE c ->> 'status' = 'unknown')
  INTO v_total, v_earned, v_scored, v_met, v_unknown
  FROM jsonb_array_elements(v_criteria) AS c;

  v_score := CASE WHEN v_total > 0 THEN round(v_earned / v_total * 100)::INT END;

  RETURN jsonb_build_object(
    'score', v_score,
    'band', CASE
      WHEN v_score IS NULL THEN NULL
      WHEN v_score >= 80 THEN 'strong'
      WHEN v_score >= 50 THEN 'partial'
      ELSE 'low'
    END,
    'met_count', v_met,
    'required_count', v_scored,
    'unknown_count', v_unknown,
    'criteria', v_criteria
  );
END;
$function$;

-- Each jobseeker is scored once, not once per column shown
CREATE OR REPLACE FUNCTION esmdd.municipal_vacancy_candidates(p_vacancy_id uuid, p_supply text DEFAULT 'UNEMPLOYED'::text, p_limit integer DEFAULT 200)
 RETURNS TABLE(applicant_id uuid, full_name text, sex text, date_of_birth date, contact_number text, barangay text, employment_status text, score integer, band text, met_count integer, required_count integer, unknown_count integer, fit jsonb)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_req JSONB;
  v_skill_ids INT[];
BEGIN
  IF NOT core.has_role('municipal_peso') OR core.current_municipality() IS NULL THEN
    RETURN;
  END IF;

  v_req := esmdd.job_vacancy_fit_requirements(p_vacancy_id);
  IF v_req IS NULL THEN
    RETURN;
  END IF;

  SELECT array_agg(DISTINCT ks.skill_id) INTO v_skill_ids
  FROM esmdd.job_vacancy_skills ks
  WHERE ks.job_vacancy_id = p_vacancy_id AND ks.is_required AND ks.skill_id IS NOT NULL;

  RETURN QUERY
  WITH pool AS (
    SELECT a.id
    FROM applicants.applicants a
    WHERE (a.municipality_key = ( SELECT core.current_municipality() ))
      AND (coalesce(p_supply, 'UNEMPLOYED') = 'ALL' OR lower(coalesce(a.employment_status, 'Unemployed')) LIKE '%unemployed%')
      AND (
        v_skill_ids IS NULL
        OR EXISTS (
          SELECT 1 FROM applicants.applicant_skill_index i
          WHERE i.applicant_id = a.id AND i.skill_id = ANY (v_skill_ids)
        )
      )
  ),
  scored AS MATERIALIZED (
    SELECT a.id, a.surname, a.first_name, a.middle_name, a.suffix, a.sex, a.date_of_birth, a.contact_numbers,
           a.address, a.employment_status,
           esmdd.job_vacancy_fit_for(v_req, a) AS f
    FROM pool p
    JOIN applicants.applicants a ON a.id = p.id
  )
  SELECT
    s.id,
    esmdd.skills_training_person_name(s.surname, s.first_name, s.middle_name, s.suffix)::TEXT,
    nullif(btrim(coalesce(s.sex, '')), '')::TEXT,
    s.date_of_birth::DATE,
    nullif(array_to_string(s.contact_numbers, ', '), '')::TEXT,
    nullif(btrim(coalesce(s.address ->> 'barangay', s.address ->> 'brgy', '')), '')::TEXT,
    nullif(btrim(coalesce(s.employment_status, '')), '')::TEXT,
    (s.f ->> 'score')::INT,
    (s.f ->> 'band')::TEXT,
    coalesce((s.f ->> 'met_count')::INT, 0),
    coalesce((s.f ->> 'required_count')::INT, 0),
    coalesce((s.f ->> 'unknown_count')::INT, 0),
    s.f
  FROM scored s
  WHERE (s.f ->> 'score')::INT > 0
  ORDER BY (s.f ->> 'score')::INT DESC, coalesce((s.f ->> 'met_count')::INT, 0) DESC, s.surname, s.first_name, s.id
  LIMIT greatest(coalesce(p_limit, 200), 1);
END;
$function$;

-- Newest first scores only the page shown; sorting or filtering by fit scores each applicant once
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
BEGIN
  IF NOT esmdd.can_review_job_vacancy(p_job_vacancy_id) THEN
    RAISE EXCEPTION 'You can only view the applicants of your own job postings' USING ERRCODE = '42501';
  END IF;

  v_req := esmdd.job_vacancy_fit_requirements(p_job_vacancy_id);

  RETURN QUERY
  WITH matched AS (
    SELECT ja.id AS application_id, a AS person, ja.created_at AS applied_at, sl.application_id IS NOT NULL AS shortlisted,
           CASE WHEN v_sort_fit OR v_band IS NOT NULL THEN esmdd.job_vacancy_fit_for(v_req, a) END AS fit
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
    -- Keeps the score from being worked out again for every column that reads it
    OFFSET 0
  ),
  page AS (
    SELECT m.*, count(*) OVER () AS total
    FROM matched m
    WHERE v_band IS NULL OR m.fit ->> 'band' = v_band
    ORDER BY CASE WHEN v_sort_fit THEN (m.fit ->> 'score')::INT END DESC NULLS LAST, m.applied_at DESC, m.application_id
    LIMIT least(greatest(coalesce(p_limit, 10), 1), 50)
    OFFSET greatest(coalesce(p_offset, 0), 0)
  )
  SELECT
    ja.id,
    btrim(concat_ws(' ', (pg.person).first_name, (pg.person).middle_name, (pg.person).surname, (pg.person).suffix)),
    nullif(applicants.applicant_municipality((pg.person).address), 'N/A')::TEXT,
    -- Latest profile picture, as the applicant's own avatar shows it (092)
    (
      SELECT pm.path
      FROM core.profile_media pm
      WHERE pm.profile_id = (pg.person).profile_id
      ORDER BY pm.created_at DESC, pm.id
      LIMIT 1
    ),
    -- Latest education entry's course, else its level (092)
    CASE jsonb_typeof((pg.person).educational_background::jsonb)
      WHEN 'array' THEN coalesce(
        nullif(btrim((pg.person).educational_background::jsonb -> -1 ->> 'course'), ''),
        nullif(btrim((pg.person).educational_background::jsonb -> -1 ->> 'level'), '')
      )
      WHEN 'object' THEN nullif(btrim((pg.person).educational_background::jsonb ->> 'course'), '')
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
  LEFT JOIN esmdd.job_vacancy_stages st ON st.id = ja.stage_id
  CROSS JOIN LATERAL (SELECT coalesce(pg.fit, esmdd.job_vacancy_fit_for(v_req, pg.person)) AS fit OFFSET 0) f
  ORDER BY CASE WHEN v_sort_fit THEN (f.fit ->> 'score')::INT END DESC NULLS LAST, pg.applied_at DESC, pg.application_id;
END;
$function$;

-- One page of the jobseeker registry: only that page's records are read in full (search_applicant_registry prepared all
-- of them first). Same filters as search_applicant_registry; RLS applies.
CREATE OR REPLACE FUNCTION applicants.applicant_registry_page(
  p_search text DEFAULT NULL::text, p_gender text DEFAULT 'ALL'::text, p_employment_status text DEFAULT 'ALL'::text,
  p_program text DEFAULT 'ALL'::text, p_municipality text DEFAULT 'ALL'::text, p_entered_by text DEFAULT 'ALL'::text,
  p_limit integer DEFAULT 10, p_offset integer DEFAULT 0
)
 RETURNS TABLE(applicant applicants.applicants, total_count bigint)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
DECLARE
  v_q TEXT := NULLIF(btrim(COALESCE(p_search, '')), '');
  v_limit INT := least(greatest(coalesce(p_limit, 10), 1), 1000);
  v_offset INT := greatest(coalesce(p_offset, 0), 0);
BEGIN
  IF v_q IS NULL THEN
    RETURN QUERY
      WITH matched AS (
        SELECT a.id, a.created_at
        FROM applicants.applicants a
        WHERE true
          AND (
            COALESCE(p_gender, 'ALL') = 'ALL'
            OR (p_gender = 'Male' AND lower(COALESCE(a.sex, '')) LIKE 'm%')
            OR (p_gender = 'Female' AND (lower(COALESCE(a.sex, '')) LIKE 'f%' OR lower(COALESCE(a.sex, '')) = 'woman'))
          )
          AND (
            COALESCE(p_employment_status, 'ALL') = 'ALL'
            OR (p_employment_status = 'Employed'
                AND lower(COALESCE(a.employment_status, 'Unemployed')) LIKE '%employed%'
                AND lower(COALESCE(a.employment_status, 'Unemployed')) NOT LIKE '%unemployed%')
            OR (p_employment_status = 'Unemployed' AND lower(COALESCE(a.employment_status, 'Unemployed')) LIKE '%unemployed%')
            OR (p_employment_status = 'Self-Employed'
                AND (lower(COALESCE(a.employment_status, 'Unemployed')) LIKE '%self%' OR lower(COALESCE(a.employment_type, '')) LIKE '%self%'))
          )
          AND (
            COALESCE(p_program, 'ALL') = 'ALL'
            OR (p_program = 'NONE' AND COALESCE(cardinality(a.referred_programs), 0) = 0)
            OR (p_program <> 'NONE' AND upper(COALESCE(array_to_string(a.referred_programs, ' '), '')) LIKE '%' || upper(p_program) || '%')
          )
          AND (
            COALESCE(p_municipality, 'ALL') = 'ALL'
            OR lower(applicants.applicant_municipality(a.address)) = lower(p_municipality)
          )
          AND (
            COALESCE(p_entered_by, 'ALL') = 'ALL'
            OR (a.entered_by = p_entered_by AND (p_entered_by <> 'municipal_peso' OR ( SELECT core.current_municipality() ) IS NULL
                 OR a.entered_by_office = ( SELECT core.current_municipality() )))
          )
      ),
      page AS (
        SELECT m.id, m.created_at FROM matched m
        ORDER BY m.created_at DESC, m.id
        LIMIT v_limit OFFSET v_offset
      )
      SELECT a, (SELECT count(*) FROM matched)
      FROM page p JOIN applicants.applicants a ON a.id = p.id
      ORDER BY p.created_at DESC, p.id;
  ELSE
    -- A plain predicate on the indexed column (no "term IS NULL OR ..."), so the trigram index is used
    RETURN QUERY
      WITH matched AS (
        SELECT a.id, a.created_at
        FROM applicants.applicants a
        WHERE a.search_text ILIKE '%' || v_q || '%'
          AND (
            COALESCE(p_gender, 'ALL') = 'ALL'
            OR (p_gender = 'Male' AND lower(COALESCE(a.sex, '')) LIKE 'm%')
            OR (p_gender = 'Female' AND (lower(COALESCE(a.sex, '')) LIKE 'f%' OR lower(COALESCE(a.sex, '')) = 'woman'))
          )
          AND (
            COALESCE(p_employment_status, 'ALL') = 'ALL'
            OR (p_employment_status = 'Employed'
                AND lower(COALESCE(a.employment_status, 'Unemployed')) LIKE '%employed%'
                AND lower(COALESCE(a.employment_status, 'Unemployed')) NOT LIKE '%unemployed%')
            OR (p_employment_status = 'Unemployed' AND lower(COALESCE(a.employment_status, 'Unemployed')) LIKE '%unemployed%')
            OR (p_employment_status = 'Self-Employed'
                AND (lower(COALESCE(a.employment_status, 'Unemployed')) LIKE '%self%' OR lower(COALESCE(a.employment_type, '')) LIKE '%self%'))
          )
          AND (
            COALESCE(p_program, 'ALL') = 'ALL'
            OR (p_program = 'NONE' AND COALESCE(cardinality(a.referred_programs), 0) = 0)
            OR (p_program <> 'NONE' AND upper(COALESCE(array_to_string(a.referred_programs, ' '), '')) LIKE '%' || upper(p_program) || '%')
          )
          AND (
            COALESCE(p_municipality, 'ALL') = 'ALL'
            OR lower(applicants.applicant_municipality(a.address)) = lower(p_municipality)
          )
          AND (
            COALESCE(p_entered_by, 'ALL') = 'ALL'
            OR (a.entered_by = p_entered_by AND (p_entered_by <> 'municipal_peso' OR ( SELECT core.current_municipality() ) IS NULL
                 OR a.entered_by_office = ( SELECT core.current_municipality() )))
          )
      ),
      page AS (
        SELECT m.id, m.created_at FROM matched m
        ORDER BY m.created_at DESC, m.id
        LIMIT v_limit OFFSET v_offset
      )
      SELECT a, (SELECT count(*) FROM matched)
      FROM page p JOIN applicants.applicants a ON a.id = p.id
      ORDER BY p.created_at DESC, p.id;
  END IF;
END;
$function$;

REVOKE EXECUTE ON FUNCTION applicants.applicant_registry_page(text, text, text, text, text, text, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION applicants.applicant_registry_page(text, text, text, text, text, text, integer, integer) TO authenticated;
