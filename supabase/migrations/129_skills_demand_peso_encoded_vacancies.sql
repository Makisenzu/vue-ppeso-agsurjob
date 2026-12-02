-- ════════════════════════════════════════════════════════════════════════════
-- 129 · Skills Demand: count the vacancies of PESO-encoded agencies (LRA / SRA job orders)
-- ════════════════════════════════════════════════════════════════════════════
-- Skills Demand only counted vacancies of an employers.companies row with verification_status 'approved'
-- (INNER JOIN). The job orders of a Recruitment Activity live in esmdd.job_vacancies under the agency's
-- establishment, which PESO encodes (Form 2) with no company account (company_id NULL until the agency signs
-- up and claims it, migration 074). The join dropped every one of them, so LRA / SRA vacancies never showed.
--
-- New rule for a vacancy's employer, everywhere Skills Demand reads vacancies:
--   a company account is linked → the company is approved (unchanged)
--   no company account          → the establishment (Form 2) is Verified (PESO encoded or reviewed it)
--
-- Re-created with the same signatures and return types (bodies unchanged otherwise):
--   esmdd.skills_demand_grid               (123)  By Skill table, totals, a skill's places, the map
--   esmdd.skills_demand_vacancies          (121)  vacancies behind one skill
--   esmdd.skills_demand_vacancy_options    (121)  By Vacancy picker
--   esmdd.skills_demand_course_grid        (119)  By Course table, the course map
--   esmdd.skills_training_recommendations  (128)  Recommended Trainings (employers = companies, or the
--                                                 establishment when there is no company account)
-- Counts only: no personal data. Safe to re-run.

BEGIN;

-- ─── skills_demand_grid (123) ───────────────────────────────────────────────
CREATE OR REPLACE FUNCTION esmdd.skills_demand_grid(p_supply TEXT DEFAULT 'UNEMPLOYED', p_skill_id INT DEFAULT NULL)
RETURNS TABLE (
  skill_id INT,
  place_key TEXT,
  place TEXT,
  vacancies INT,
  demand INT,
  supply INT,
  trained INT,
  closed_vacancies INT,
  closed_demand INT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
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
    WHERE (c.verification_status::TEXT = 'approved' OR (e.company_id IS NULL AND e.status::TEXT = 'Verified'))
      AND (v.posting_date IS NULL OR v.posting_date::DATE <= today.d)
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
  holders AS (
    SELECT i.skill_id AS sid, sp.municipality_key AS pkey, count(DISTINCT i.applicant_id)::INT AS n
    FROM applicants.applicant_skill_index i
    JOIN applicants.sr_profiles sp ON sp.applicant_id = i.applicant_id AND sp.is_agusan
    JOIN applicants.applicants a ON a.id = i.applicant_id
    WHERE i.skill_id IN (SELECT w.sid FROM wanted w)
      AND (coalesce(p_supply, 'UNEMPLOYED') = 'ALL' OR lower(coalesce(a.employment_status, 'Unemployed')) LIKE '%unemployed%')
    GROUP BY i.skill_id, sp.municipality_key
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
$$;
REVOKE ALL ON FUNCTION esmdd.skills_demand_grid(TEXT, INT) FROM PUBLIC, anon, authenticated;


-- ─── skills_demand_vacancies (121) ──────────────────────────────────────────
CREATE OR REPLACE FUNCTION esmdd.skills_demand_vacancies(p_skill_id INT, p_municipality TEXT DEFAULT NULL)
RETURNS TABLE (
  vacancy_id UUID,
  position_title TEXT,
  employer_name TEXT,
  place TEXT,
  slots INT,
  valid_until DATE,
  is_open BOOLEAN
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH m AS (
    SELECT
      nullif(applicants.sr_normalize_geo(CASE WHEN coalesce(p_municipality, 'ALL') = 'ALL' THEN '' ELSE p_municipality END), '') AS q,
      (now() AT TIME ZONE 'Asia/Manila')::DATE AS today
  ),
  v AS (
    SELECT
      v.id,
      v.position_title::TEXT AS position_title,
      coalesce(nullif(btrim(c.company_name), ''), e.business_name)::TEXT AS employer_name,
      coalesce(nullif(btrim(e.city_municipality), ''), 'Unspecified')::TEXT AS place,
      greatest(coalesce(v.vacancy_count, 1), 1)::INT AS slots,
      v.valid_until::DATE AS valid_until,
      (coalesce(v.status::TEXT, 'open') = 'open' AND (v.valid_until IS NULL OR v.valid_until::DATE >= m.today)) AS is_open
    FROM esmdd.job_vacancies v
    JOIN employers.establishments e ON e.id = v.establishment_id
    LEFT JOIN employers.companies c ON c.id = e.company_id
    CROSS JOIN m
    WHERE (SELECT esmdd.skills_training_is_staff())
      AND (c.verification_status::TEXT = 'approved' OR (e.company_id IS NULL AND e.status::TEXT = 'Verified'))
      AND (v.posting_date IS NULL OR v.posting_date::DATE <= m.today)
      AND (m.q IS NULL OR applicants.sr_normalize_geo(e.city_municipality) = m.q)
      AND EXISTS (
        SELECT 1 FROM esmdd.job_vacancy_skills ks
        WHERE ks.job_vacancy_id = v.id AND ks.is_required AND ks.skill_id = p_skill_id
      )
  )
  SELECT v.id, v.position_title, v.employer_name, v.place, v.slots, v.valid_until, v.is_open
  FROM v
  ORDER BY v.is_open DESC, v.slots DESC, v.position_title, v.id
  LIMIT 100;
$$;


-- ─── skills_demand_vacancy_options (121) ────────────────────────────────────
CREATE OR REPLACE FUNCTION esmdd.skills_demand_vacancy_options(p_municipality TEXT DEFAULT NULL)
RETURNS TABLE (
  vacancy_id UUID,
  position_title TEXT,
  employer_name TEXT,
  place TEXT,
  slots INT,
  valid_until DATE,
  skills INT,
  is_open BOOLEAN
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH m AS (
    SELECT
      nullif(applicants.sr_normalize_geo(CASE WHEN coalesce(p_municipality, 'ALL') = 'ALL' THEN '' ELSE p_municipality END), '') AS q,
      (now() AT TIME ZONE 'Asia/Manila')::DATE AS today
  ),
  v AS (
    SELECT
      v.id,
      v.position_title::TEXT AS position_title,
      coalesce(nullif(btrim(c.company_name), ''), e.business_name)::TEXT AS employer_name,
      coalesce(nullif(btrim(e.city_municipality), ''), 'Unspecified')::TEXT AS place,
      greatest(coalesce(v.vacancy_count, 1), 1)::INT AS slots,
      v.valid_until::DATE AS valid_until,
      k.n AS skills,
      (coalesce(v.status::TEXT, 'open') = 'open' AND (v.valid_until IS NULL OR v.valid_until::DATE >= m.today)) AS is_open
    FROM esmdd.job_vacancies v
    JOIN employers.establishments e ON e.id = v.establishment_id
    LEFT JOIN employers.companies c ON c.id = e.company_id
    CROSS JOIN m
    CROSS JOIN LATERAL (
      SELECT count(DISTINCT ks.skill_id)::INT AS n
      FROM esmdd.job_vacancy_skills ks
      WHERE ks.job_vacancy_id = v.id AND ks.is_required AND ks.skill_id IS NOT NULL
    ) k
    WHERE (SELECT esmdd.skills_training_is_staff())
      AND k.n > 0
      AND (c.verification_status::TEXT = 'approved' OR (e.company_id IS NULL AND e.status::TEXT = 'Verified'))
      AND (v.posting_date IS NULL OR v.posting_date::DATE <= m.today)
      AND (m.q IS NULL OR applicants.sr_normalize_geo(e.city_municipality) = m.q)
  )
  SELECT v.id, v.position_title, v.employer_name, v.place, v.slots, v.valid_until, v.skills, v.is_open
  FROM v
  ORDER BY v.is_open DESC, v.slots DESC, v.position_title, v.id
  LIMIT 500;
$$;

REVOKE ALL ON FUNCTION esmdd.skills_demand_vacancies(INT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION esmdd.skills_demand_vacancy_options(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION esmdd.skills_demand_vacancies(INT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION esmdd.skills_demand_vacancy_options(TEXT) TO authenticated;


-- ─── skills_demand_course_grid (119) ────────────────────────────────────────
CREATE OR REPLACE FUNCTION esmdd.skills_demand_course_grid(p_supply TEXT DEFAULT 'UNEMPLOYED', p_course_key TEXT DEFAULT NULL)
RETURNS TABLE (
  course_key TEXT,
  raw_course TEXT,
  level TEXT,
  place_key TEXT,
  place TEXT,
  vacancies INT,
  demand INT,
  supply INT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH today AS (
    SELECT (now() AT TIME ZONE 'Asia/Manila')::DATE AS d
  ),
  -- One row per jobseeker and course on their education record
  edu AS (
    SELECT
      a.id AS applicant_id,
      esmdd.normalize_match_key(e.value ->> 'course') AS ckey,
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
    WHERE esmdd.fit_requirement_text(e.value ->> 'course') IS NOT NULL
      AND (p_course_key IS NULL OR esmdd.normalize_match_key(e.value ->> 'course') = p_course_key)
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
      AND (co.verification_status::TEXT = 'approved' OR (e.company_id IS NULL AND e.status::TEXT = 'Verified'))
      AND (v.posting_date IS NULL OR v.posting_date::DATE <= today.d)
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
$$;
REVOKE ALL ON FUNCTION esmdd.skills_demand_course_grid(TEXT, TEXT) FROM PUBLIC, anon, authenticated;


-- ─── skills_training_recommendations (128) ──────────────────────────────────
CREATE OR REPLACE FUNCTION esmdd.skills_training_recommendations(p_period TEXT DEFAULT '6M', p_supply TEXT DEFAULT 'UNEMPLOYED')
RETURNS TABLE (
  skill_id INT,
  skill_name TEXT,
  category TEXT,
  vacancies INT,
  employers INT,
  demand INT,
  supply INT,
  gap INT,
  spare_elsewhere INT,
  coverable INT,
  in_training INT,
  need INT,
  action TEXT,
  places JSONB,
  planned_trainings INT,
  last_trained DATE
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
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
    WHERE (c.verification_status::TEXT = 'approved' OR (e.company_id IS NULL AND e.status::TEXT = 'Verified'))
      AND coalesce(v.posting_date::DATE, v.created_at::DATE) BETWEEN a.since AND a.today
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
  holders AS (
    SELECT i.skill_id AS sid, sp.municipality_key AS pkey, count(DISTINCT i.applicant_id)::INT AS n
    FROM applicants.applicant_skill_index i
    JOIN applicants.sr_profiles sp ON sp.applicant_id = i.applicant_id AND sp.is_agusan
    JOIN applicants.applicants ap ON ap.id = i.applicant_id
    CROSS JOIN allowed a
    WHERE i.skill_id IN (SELECT w.sid FROM wanted w)
      AND (a.all_supply OR lower(coalesce(ap.employment_status, 'Unemployed')) LIKE '%unemployed%')
    GROUP BY i.skill_id, sp.municipality_key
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
  per_skill AS (
    SELECT
      g.sid,
      coalesce(sum(g.vacancies) FILTER (WHERE g.in_scope), 0)::INT AS vacancies,
      (SELECT count(DISTINCT c) FROM grid g2, unnest(g2.companies) c WHERE g2.sid = g.sid AND g2.in_scope)::INT AS employers,
      coalesce(sum(g.demand) FILTER (WHERE g.in_scope), 0)::INT AS demand,
      coalesce(sum(g.supply) FILTER (WHERE g.in_scope), 0)::INT AS supply,
      coalesce(sum(g.gap) FILTER (WHERE g.in_scope), 0)::INT AS gap,
      -- Province: spare jobseekers in any town; a Municipal PESO: in the other towns
      coalesce(sum(g.surplus) FILTER (WHERE g.pkey <> 'unspecified' AND (g.in_scope = false OR (SELECT a.town FROM allowed a) IS NULL)), 0)::INT AS spare,
      coalesce(sum(g.enrolled) FILTER (WHERE g.in_scope), 0)::INT AS enrolled,
      coalesce(
        (SELECT jsonb_agg(jsonb_build_object('place', x.place, 'gap', x.gap) ORDER BY x.gap DESC, x.place)
         FROM (SELECT g3.place, g3.gap FROM grid g3 WHERE g3.sid = g.sid AND g3.in_scope AND g3.gap > 0
               ORDER BY g3.gap DESC, g3.place LIMIT 3) x),
        '[]'::JSONB
      ) AS places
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
    s.employers,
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
    s.places,
    coalesce(tr.planned, 0),
    tr.last_trained
  FROM scored s
  JOIN core.skills sk ON sk.id = s.sid
  LEFT JOIN trainings tr ON tr.sid = s.sid
  ORDER BY s.need DESC, s.gap DESC, s.employers DESC, s.demand DESC, sk.name;
$$;

REVOKE ALL ON FUNCTION esmdd.skills_training_recommendations(TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION esmdd.skills_training_recommendations(TEXT, TEXT) TO authenticated;

-- Job orders edited before this migration saved their openings / status on the activity only:
-- copy them onto the shared job so Skills Demand counts what the activity shows
UPDATE esmdd.job_vacancies v
SET vacancy_count = rv.vacancy_count,
    status = rv.status::TEXT,
    updated_at = now()
FROM esmdd.recruitment_activity_vacancies rv
WHERE rv.job_vacancy_id = v.id
  AND (v.vacancy_count IS DISTINCT FROM rv.vacancy_count OR v.status::TEXT IS DISTINCT FROM rv.status::TEXT);

COMMIT;
