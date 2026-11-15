-- ════════════════════════════════════════════════════════════════════════════
-- 127 · Skills Demand → Map: By Course
-- ════════════════════════════════════════════════════════════════════════════
-- The Skills Demand map (126) counts skills. Provincial PESO also wants it by course: the courses each
-- municipality's jobseekers have, against the vacancies asking for them, and which municipalities have
-- graduates to spare for another's gap.
--
-- Built on esmdd.skills_demand_course_grid (119), so it counts exactly like the By Course table:
--   demand      slots of open vacancies there that name a course
--   supply      its jobseekers with a course some vacancy asks for (one person counts once per course)
--   gap         per course, demand not covered by its own jobseekers, added up
--   surplus     per course, its jobseekers beyond its own demand, added up
--   can_supply  per course, the surplus another municipality's gap could use: least(surplus, gaps elsewhere)
--   top_gaps    its 5 biggest gaps, each with up to 3 municipalities that have a surplus of that course
--   top_supply  its 5 biggest usable surpluses, each with up to 3 places short of it
--   top_held    the 5 courses most of its jobseekers have, asked for or not
--   held_count  how many different courses its jobseekers have
-- Items carry key / name (the course key and spelling, as the course page uses). p_level: 'ALL', a
-- core.courses level, or 'OTHER' (no level), as the By Course filter. Counts only. Staff only. Safe to re-run.

BEGIN;

DROP FUNCTION IF EXISTS esmdd.skills_demand_course_map(TEXT, TEXT);

CREATE FUNCTION esmdd.skills_demand_course_map(p_supply TEXT DEFAULT 'UNEMPLOYED', p_level TEXT DEFAULT NULL)
RETURNS TABLE (
  place_key TEXT,
  place TEXT,
  vacancies INT,
  demand INT,
  supply INT,
  gap INT,
  surplus INT,
  can_supply INT,
  items_in_demand INT,
  items_with_gap INT,
  held_count INT,
  top_gaps JSONB,
  top_supply JSONB,
  top_held JSONB
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH raw AS (
    SELECT x.* FROM esmdd.skills_demand_course_grid(coalesce(p_supply, 'UNEMPLOYED'), NULL) x
    WHERE x.place_key <> 'unspecified'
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
      FROM core.courses cc
      WHERE esmdd.normalize_match_key(cc.name) = r.course_key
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
          'places', coalesce((
            SELECT jsonb_agg(jsonb_build_object('place', o.place, 'count', o.surplus) ORDER BY o.surplus DESC, o.place)
            FROM (
              SELECT o2.place, o2.surplus FROM gx o2
              WHERE o2.course_key = r.course_key AND o2.place_key <> r.place_key AND o2.surplus > 0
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
          'places', coalesce((
            SELECT jsonb_agg(jsonb_build_object('place', o.place, 'count', o.gap) ORDER BY o.gap DESC, o.place)
            FROM (
              SELECT o2.place, o2.gap FROM gx o2
              WHERE o2.course_key = r.course_key AND o2.place_key <> r.place_key AND o2.gap > 0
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
$$;

REVOKE ALL ON FUNCTION esmdd.skills_demand_course_map(TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION esmdd.skills_demand_course_map(TEXT, TEXT) TO authenticated;

COMMIT;
