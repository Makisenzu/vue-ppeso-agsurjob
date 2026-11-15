-- ════════════════════════════════════════════════════════════════════════════
-- 128 · Skills Training → Recommended Trainings
-- ════════════════════════════════════════════════════════════════════════════
-- Provincial and Municipal PESO want the system to say which trainings to conduct, from what employers ask
-- for: e.g. many vacancies need carpentry and too few jobseekers have it → run a carpentry training.
--
-- One row per skill employers required in the period (skills only, from esmdd.job_vacancy_skills):
--   demand / vacancies / employers   slots, postings and companies (approved, posted in the period, open or
--                                    closed, as 123 counts demand)
--   supply            jobseekers with the skill on record + training completers who don't have it on record
--                     yet (as skills_demand_grid), unemployed only unless p_supply = 'ALL'
--   gap               per municipality, demand its own jobseekers can't cover, added up
--   spare_elsewhere   jobseekers beyond their own town's demand, in towns without a gap
--   coverable         least(gap, spare_elsewhere): the part of the gap a referral could fill instead
--   in_training       participants still enrolled in a training of the skill that hasn't ended
--   need              gap − coverable − in_training, never below 0: the trainees still missing
--   action            TRAIN (need > 0) · REFER (gap, but other towns' jobseekers cover it) ·
--                     IN_TRAINING (gap, and current trainees cover it) · COVERED (no gap)
--   places            the 3 municipalities with the biggest gap ({place, gap})
--   planned_trainings trainings of the skill that haven't ended; last_trained the last one that has
-- p_period: '6M' (last 6 months), 'YEAR' (this calendar year) or '2Y' (last 2 years).
--
-- Scope: Provincial PESO / admin see the province. A Municipal PESO sees its own town only (demand, supply,
-- gap and trainees of its town; spare_elsewhere is the other towns). Counts only: no personal data.
-- Depends on 118 (trainings), 123 (demand rule), 125 (core.current_municipality). Safe to re-run.

BEGIN;

DROP FUNCTION IF EXISTS esmdd.skills_training_recommendations(TEXT, TEXT);

CREATE FUNCTION esmdd.skills_training_recommendations(p_period TEXT DEFAULT '6M', p_supply TEXT DEFAULT 'UNEMPLOYED')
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
      c.id AS company_id,
      ks.skill_id AS sid,
      greatest(coalesce(v.vacancy_count, 1), 1) AS slots,
      coalesce(nullif(applicants.sr_normalize_geo(e.city_municipality), ''), 'unspecified') AS pkey,
      e.city_municipality AS raw_place
    FROM esmdd.job_vacancies v
    JOIN employers.establishments e ON e.id = v.establishment_id
    JOIN employers.companies c ON c.id = e.company_id
    JOIN esmdd.job_vacancy_skills ks ON ks.job_vacancy_id = v.id AND ks.is_required AND ks.skill_id IS NOT NULL
    CROSS JOIN allowed a
    WHERE c.verification_status::TEXT = 'approved'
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

COMMIT;
