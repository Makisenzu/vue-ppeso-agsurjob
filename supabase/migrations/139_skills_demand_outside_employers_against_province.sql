-- ════════════════════════════════════════════════════════════════════════════
-- 139 · Skills Demand: outside employers' demand is measured against the whole province
-- ════════════════════════════════════════════════════════════════════════════
-- An employer outside the province (e.g. an LRA in Makati City, 2 positions, 100 slots) hires Agusan del Sur
-- jobseekers. Its vacancies were counted under its own town, where no supply is counted, so the town showed
-- as short of every skill they require ("Makati City · Short 100").
--
-- Now:
--   · a place outside the province has no gap of its own and is not listed among the towns that need a skill;
--   · its slots still count as demand, and are measured against the province: the jobseekers the towns can
--     spare after their own demand. A skill's gap =
--       Σ the towns' own gaps + max(outside slots − Σ the towns' spare jobseekers, 0)
--     e.g. Computer Literate: Makati 100 + Prosperidad 1 slots, 20 jobseekers (19 spare) → gap 81;
--   · a picked outside vacancy compares its slots with the whole province's jobseekers.
-- A vacancy with no town set ('unspecified') keeps its own gap. The towns: applicants.sr_agusan_municipalities().
-- The maps (126, 127) and Recommended Trainings (130) already count an outside gap against the towns' spare
-- jobseekers, so they are unchanged.
--
-- Re-created with the rule, otherwise unchanged (same signatures, so the grants stay):
--   esmdd.skills_demand_rows             (122)  By Skill rows and totals (skills_demand_search / _summary)
--   esmdd.skills_demand_places           (122)  a skill by municipality
--   esmdd.skills_demand_course_rows      (119)  By Course rows and totals
--   esmdd.skills_demand_course_places    (119)  a course by municipality
--   esmdd.skills_demand_vacancy_skills   (120)  a picked vacancy's skills: an outside vacancy against the province's supply
-- Counts only: no personal data. Safe to re-run.

BEGIN;

-- ─── skills_demand_in_province ──────────────────────────────────────────────
-- A place_key (applicants.sr_normalize_geo) in Agusan del Sur, or 'unspecified' (no town set)
CREATE OR REPLACE FUNCTION esmdd.skills_demand_in_province(p_place_key TEXT)
RETURNS BOOLEAN
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = ''
AS $$
  SELECT p_place_key = 'unspecified'
      OR p_place_key IN (SELECT applicants.sr_normalize_geo(m) FROM unnest(applicants.sr_agusan_municipalities()) AS m);
$$;
REVOKE ALL ON FUNCTION esmdd.skills_demand_in_province(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION esmdd.skills_demand_in_province(TEXT) TO authenticated;


-- ─── skills_demand_rows (122) ───────────────────────────────────────────
CREATE OR REPLACE FUNCTION esmdd.skills_demand_rows(
  p_municipality TEXT DEFAULT NULL,
  p_supply TEXT DEFAULT 'UNEMPLOYED',
  p_skill_id INT DEFAULT NULL
)
RETURNS TABLE (
  skill_id INT,
  skill_name TEXT,
  category TEXT,
  vacancies INT,
  demand_slots INT,
  supply INT,
  trained INT,
  gap INT,
  places TEXT[],
  closed_vacancies INT,
  closed_slots INT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH m AS (
    SELECT nullif(applicants.sr_normalize_geo(CASE WHEN coalesce(p_municipality, 'ALL') = 'ALL' THEN '' ELSE p_municipality END), '') AS q
  ),
  grid AS (
    SELECT x.*, esmdd.skills_demand_in_province(x.place_key) AS inside
    FROM esmdd.skills_demand_grid(coalesce(p_supply, 'UNEMPLOYED'), p_skill_id) x
  ),
  -- A town's own gap and spare jobseekers; a place outside the province has neither (no supply is counted there)
  g AS (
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
$$;


-- ─── skills_demand_places (122) ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION esmdd.skills_demand_places(p_skill_id INT, p_supply TEXT DEFAULT 'UNEMPLOYED')
RETURNS TABLE (
  place_key TEXT,
  place TEXT,
  vacancies INT,
  demand INT,
  supply INT,
  trained INT,
  gap INT,
  surplus INT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    g.place_key,
    g.place,
    g.vacancies,
    g.demand,
    g.supply,
    g.trained,
    CASE WHEN esmdd.skills_demand_in_province(g.place_key) THEN greatest(g.demand - g.supply - g.trained, 0) ELSE 0 END,
    greatest(g.supply + g.trained - g.demand, 0)
  FROM esmdd.skills_demand_grid(coalesce(p_supply, 'UNEMPLOYED'), p_skill_id) g
  WHERE g.demand > 0 OR g.supply > 0 OR g.trained > 0
  ORDER BY CASE WHEN esmdd.skills_demand_in_province(g.place_key) THEN greatest(g.demand - g.supply - g.trained, 0) ELSE 0 END DESC, g.demand DESC,
           greatest(g.supply + g.trained - g.demand, 0) DESC, g.place;
$$;


-- ─── skills_demand_course_rows (119) ────────────────────────────────────
CREATE OR REPLACE FUNCTION esmdd.skills_demand_course_rows(p_supply TEXT DEFAULT 'UNEMPLOYED', p_course_key TEXT DEFAULT NULL)
RETURNS TABLE (
  course_key TEXT,
  course TEXT,
  level TEXT,
  applicants INT,
  places INT[],
  vacancies INT,
  demand_slots INT,
  gap INT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH mu AS (
    SELECT applicants.sr_normalize_geo(t.name) AS pkey, t.ord
    FROM unnest(applicants.sr_agusan_municipalities()) WITH ORDINALITY AS t (name, ord)
  ),
  grid AS (
    SELECT x.*, esmdd.skills_demand_in_province(x.place_key) AS inside
    FROM esmdd.skills_demand_course_grid(coalesce(p_supply, 'UNEMPLOYED'), p_course_key) x
  ),
  -- A town's own gap and spare jobseekers; a place outside the province has neither (no supply is counted there)
  g AS (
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
$$;


-- ─── skills_demand_course_places (119) ──────────────────────────────────
CREATE OR REPLACE FUNCTION esmdd.skills_demand_course_places(p_course_key TEXT, p_supply TEXT DEFAULT 'UNEMPLOYED')
RETURNS TABLE (
  place_key TEXT,
  place TEXT,
  vacancies INT,
  demand INT,
  supply INT,
  gap INT,
  surplus INT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    g.place_key,
    g.place,
    g.vacancies,
    g.demand,
    g.supply,
    CASE WHEN esmdd.skills_demand_in_province(g.place_key) THEN greatest(g.demand - g.supply, 0) ELSE 0 END,
    greatest(g.supply - g.demand, 0)
  FROM esmdd.skills_demand_course_grid(coalesce(p_supply, 'UNEMPLOYED'), p_course_key) g
  WHERE p_course_key IS NOT NULL
  ORDER BY CASE WHEN esmdd.skills_demand_in_province(g.place_key) THEN greatest(g.demand - g.supply, 0) ELSE 0 END DESC, g.demand DESC, greatest(g.supply - g.demand, 0) DESC, g.place;
$$;


-- ─── skills_demand_vacancy_skills (120) ─────────────────────────────────
CREATE OR REPLACE FUNCTION esmdd.skills_demand_vacancy_skills(p_vacancy_id UUID, p_supply TEXT DEFAULT 'UNEMPLOYED')
RETURNS TABLE (
  skill_id INT,
  skill_name TEXT,
  category TEXT,
  demand INT,
  supply INT,
  trained INT,
  surplus INT,
  gap INT,
  province_supply INT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH vac AS (
    SELECT
      greatest(coalesce(v.vacancy_count, 1), 1)::INT AS slots,
      coalesce(nullif(applicants.sr_normalize_geo(e.city_municipality), ''), 'unspecified') AS pkey
    FROM esmdd.job_vacancies v
    JOIN employers.establishments e ON e.id = v.establishment_id
    WHERE v.id = p_vacancy_id
  ),
  sk AS (
    SELECT DISTINCT ks.skill_id AS sid
    FROM esmdd.job_vacancy_skills ks
    WHERE ks.job_vacancy_id = p_vacancy_id AND ks.is_required AND ks.skill_id IS NOT NULL
  ),
  holders AS (
    SELECT
      i.skill_id AS sid,
      count(DISTINCT i.applicant_id) FILTER (WHERE sp.municipality_key = (SELECT vac.pkey FROM vac))::INT AS here,
      count(DISTINCT i.applicant_id)::INT AS province
    FROM applicants.applicant_skill_index i
    JOIN applicants.sr_profiles sp ON sp.applicant_id = i.applicant_id AND sp.is_agusan
    JOIN applicants.applicants a ON a.id = i.applicant_id
    WHERE i.skill_id IN (SELECT sk.sid FROM sk)
      AND (coalesce(p_supply, 'UNEMPLOYED') = 'ALL' OR lower(coalesce(a.employment_status, 'Unemployed')) LIKE '%unemployed%')
    GROUP BY i.skill_id
  ),
  trained AS (
    SELECT
      ts.skill_id AS sid,
      count(DISTINCT p.applicant_id) FILTER (WHERE sp.municipality_key = (SELECT vac.pkey FROM vac))::INT AS here,
      count(DISTINCT p.applicant_id)::INT AS province
    FROM esmdd.skills_training_skills ts
    JOIN esmdd.skills_training_participants p ON p.training_id = ts.training_id AND p.completion_status = 'Completed'
    JOIN applicants.sr_profiles sp ON sp.applicant_id = p.applicant_id AND sp.is_agusan
    WHERE ts.skill_id IN (SELECT sk.sid FROM sk)
      AND (coalesce(p_supply, 'UNEMPLOYED') = 'ALL' OR p.employment_status NOT IN ('Hired', 'Self-Employed'))
      AND NOT EXISTS (
        SELECT 1 FROM applicants.applicant_skill_index i
        WHERE i.applicant_id = p.applicant_id AND i.skill_id = ts.skill_id
      )
    GROUP BY ts.skill_id
  ),
  r AS (
    SELECT
      sk.sid,
      vac.slots AS demand,
      -- Outside the province (an LRA / SRA employer): the whole province's jobseekers
      CASE WHEN esmdd.skills_demand_in_province(vac.pkey) THEN coalesce(h.here, 0) ELSE coalesce(h.province, 0) END AS supply,
      CASE WHEN esmdd.skills_demand_in_province(vac.pkey) THEN coalesce(t.here, 0) ELSE coalesce(t.province, 0) END AS trained,
      coalesce(h.province, 0) + coalesce(t.province, 0) AS province_supply
    FROM sk
    CROSS JOIN vac
    LEFT JOIN holders h ON h.sid = sk.sid
    LEFT JOIN trained t ON t.sid = sk.sid
  )
  SELECT
    r.sid,
    s.name::TEXT,
    coalesce(nullif(btrim(s.category), ''), 'Uncategorized')::TEXT,
    r.demand,
    r.supply,
    r.trained,
    greatest(r.supply + r.trained - r.demand, 0),
    greatest(r.demand - r.supply - r.trained, 0),
    r.province_supply
  FROM r
  JOIN core.skills s ON s.id = r.sid
  WHERE (SELECT esmdd.skills_training_is_staff())
  ORDER BY greatest(r.demand - r.supply - r.trained, 0) DESC, greatest(r.supply + r.trained - r.demand, 0) DESC, s.name;
$$;


COMMIT;
