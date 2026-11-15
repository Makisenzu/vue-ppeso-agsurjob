-- ════════════════════════════════════════════════════════════════════════════
-- 126 · Skills Demand → Map: demand, gap and supply by municipality
-- ════════════════════════════════════════════════════════════════════════════
-- Provincial PESO wants a map like the Skill Repository's, but showing the skills demand: how much each
-- municipality needs, how much of it its own jobseekers can't cover (gap), and which municipalities have
-- jobseekers beyond their own demand who could cover another town's gap.
--
-- Built on esmdd.skills_demand_grid (122 / 123), so it counts exactly like the By Skill table:
--   demand      slots of the vacancies there that require a skill (open or closed)
--   supply      its jobseekers with the skill on record + training completers
--   gap         per skill, demand not covered by its own jobseekers, added up
--   surplus     per skill, its jobseekers beyond its own demand, added up
--   can_supply  per skill, the surplus that another municipality's gap could use: least(surplus, gaps elsewhere)
--   top_gaps    its 5 biggest gaps, each with up to 3 municipalities that have a surplus of that skill
--   top_supply  its 5 biggest surpluses that another municipality needs, each with up to 3 places needing it
-- p_category narrows to one skill category. Counts only: no personal data. Staff only. Safe to re-run.

BEGIN;

DROP FUNCTION IF EXISTS esmdd.skills_demand_map(TEXT, TEXT);

CREATE FUNCTION esmdd.skills_demand_map(p_supply TEXT DEFAULT 'UNEMPLOYED', p_category TEXT DEFAULT NULL)
RETURNS TABLE (
  place_key TEXT,
  place TEXT,
  vacancies INT,
  demand INT,
  supply INT,
  gap INT,
  surplus INT,
  can_supply INT,
  skills_in_demand INT,
  skills_with_gap INT,
  top_gaps JSONB,
  top_supply JSONB
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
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
          'places', coalesce((
            SELECT jsonb_agg(jsonb_build_object('place', o.place, 'count', o.surplus) ORDER BY o.surplus DESC, o.place)
            FROM (
              SELECT o2.place, o2.surplus FROM gx o2
              WHERE o2.skill_id = r.skill_id AND o2.place_key <> r.place_key AND o2.surplus > 0
              ORDER BY o2.surplus DESC, o2.place
              LIMIT 3
            ) o
          ), '[]'::JSONB)
        )
        ORDER BY r.rn
      ) AS items
    FROM ranked_gaps r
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
          'places', coalesce((
            SELECT jsonb_agg(jsonb_build_object('place', o.place, 'count', o.gap) ORDER BY o.gap DESC, o.place)
            FROM (
              SELECT o2.place, o2.gap FROM gx o2
              WHERE o2.skill_id = r.skill_id AND o2.place_key <> r.place_key AND o2.gap > 0
              ORDER BY o2.gap DESC, o2.place
              LIMIT 3
            ) o
          ), '[]'::JSONB)
        )
        ORDER BY r.rn
      ) AS items
    FROM ranked_supply r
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
$$;

REVOKE ALL ON FUNCTION esmdd.skills_demand_map(TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION esmdd.skills_demand_map(TEXT, TEXT) TO authenticated;

COMMIT;
