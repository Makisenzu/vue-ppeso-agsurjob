-- =============================================================================
-- Migration: 131_skill_repository_skill_source.sql
-- Purpose:   The municipality Skills Inventory splits skills by where they came from:
--              acquired     self-declared skills, no certificate (applicant_skills, other_skills,
--                           other_skills_specified)
--              training     earned through a vocational training (skills acquired, course title)
--              eligibility  eligibilities and licenses
--
--            1. applicants.sr_skills gets a `source` column.
--            2. sr_refresh (110 §3) fills it. A skill found in more than one source is kept once under the
--               strongest proof: eligibility, then training, then acquired. Spelling and order still come
--               from the row that is kept. A training's skills acquired are split on , ; and new lines
--               (110 kept them as one skill).
--            3. sr_skill_counts (110 §5) returns `source` with each skill, so skill_repository_municipality's
--               skillsBreakdown carries it with no change to that RPC.
--            4. Backfill: every applicant is refreshed once.
--
-- Access: unchanged (index tables have no grants; only the SECURITY DEFINER RPCs read them).
-- Notified events: none. Depends on 110 and 125. Safe to re-run.
-- =============================================================================

-- ─── 1. Column ───────────────────────────────────────────────────────────────

ALTER TABLE applicants.sr_skills
  ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'acquired';

ALTER TABLE applicants.sr_skills DROP CONSTRAINT IF EXISTS sr_skills_source_check;
ALTER TABLE applicants.sr_skills
  ADD CONSTRAINT sr_skills_source_check CHECK (source IN ('acquired', 'training', 'eligibility'));


-- ─── 2. Refresh (110 §3 with the source) ─────────────────────────────────────

CREATE OR REPLACE FUNCTION applicants.sr_refresh(p_ids UUID[] DEFAULT NULL)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  DELETE FROM applicants.sr_profiles WHERE p_ids IS NULL OR applicant_id = ANY (p_ids);
  DELETE FROM applicants.sr_skills WHERE p_ids IS NULL OR applicant_id = ANY (p_ids);

  -- Location: city_municipality → municipality → city → geographic, matched to the canonical names
  INSERT INTO applicants.sr_profiles
    (applicant_id, municipality, municipality_key, barangay, barangay_key, province, is_agusan, lpii_tag, sort_at)
  SELECT
    a.id,
    m.municipality,
    applicants.sr_normalize_geo(m.municipality),
    g.barangay,
    applicants.sr_normalize_barangay(g.barangay),
    coalesce(nullif(g.province_raw, ''), CASE WHEN m.is_agusan THEN 'Agusan del Sur' ELSE 'Outside Agusan del Sur' END),
    m.is_agusan,
    CASE WHEN m.is_agusan THEN applicants.sr_barangay_tag(
      g.barangay,
      (SELECT mu.id FROM public.municipalities mu
       WHERE applicants.sr_normalize_geo(mu.name) = applicants.sr_normalize_geo(m.municipality)
       ORDER BY mu.name LIMIT 1)
    ) END,
    a.created_at
  FROM applicants.applicants a
  CROSS JOIN LATERAL (
    SELECT
      CASE WHEN jsonb_typeof(a.address) = 'object' THEN a.address ELSE '{}'::jsonb END AS addr
  ) j
  CROSS JOIN LATERAL (
    SELECT
      coalesce(nullif(j.addr->>'city_municipality', ''), nullif(j.addr->>'municipality', ''),
               nullif(j.addr->>'city', ''), nullif(j.addr->>'geographic', ''), '') AS raw_muni,
      coalesce(nullif(j.addr->>'barangay', ''), nullif(j.addr->>'brgy', ''), 'Unknown') AS barangay,
      j.addr->>'province' AS province_raw
  ) g
  CROSS JOIN LATERAL (
    SELECT
      coalesce(c.name, nullif(g.raw_muni, ''), 'Unknown') AS municipality,
      c.name IS NOT NULL AS is_agusan
    FROM (SELECT 1) one
    LEFT JOIN LATERAL (
      SELECT name FROM unnest(applicants.sr_agusan_municipalities()) AS name
      WHERE applicants.sr_normalize_geo(name) = applicants.sr_normalize_geo(g.raw_muni)
      LIMIT 1
    ) c ON true
  ) m
  WHERE p_ids IS NULL OR a.id = ANY (p_ids);

  -- Skills from every source; a skill in several sources is kept once, under the strongest proof
  -- (eligibility, then training, then acquired), then in source order like before.
  INSERT INTO applicants.sr_skills (applicant_id, skill_key, skill_name, category, ord, source)
  SELECT DISTINCT ON (s.applicant_id, s.skill_key)
    s.applicant_id, s.skill_key, s.skill_name, s.category, s.ord, s.source
  FROM (
    SELECT r.applicant_id, lower(trim(r.cleaned)) AS skill_key, r.cleaned AS skill_name,
           coalesce(nullif(r.category, ''), applicants.sr_categorize_skill(r.cleaned)) AS category, r.ord,
           CASE WHEN r.ord >= 5000000 THEN 'eligibility' WHEN r.ord >= 4000000 THEN 'training' ELSE 'acquired' END AS source,
           CASE WHEN r.ord >= 5000000 THEN 1 WHEN r.ord >= 4000000 THEN 2 ELSE 3 END AS source_rank
    FROM (
      -- 1. applicant_skills
      SELECT a.id AS applicant_id, applicants.sr_clean_skill(sk.skill_name) AS cleaned, sk.skill_category AS category,
             (1000000 + row_number() OVER (PARTITION BY a.id ORDER BY sk.id))::INT AS ord
      FROM applicants.applicants a
      JOIN applicants.applicant_skills sk ON sk.profile_id = a.profile_id
      WHERE (p_ids IS NULL OR a.id = ANY (p_ids)) AND a.profile_id IS NOT NULL
      UNION ALL
      -- 2. other_skills
      SELECT a.id, applicants.sr_clean_skill(o.v), NULL, (2000000 + o.n)::INT
      FROM applicants.applicants a, unnest(a.other_skills) WITH ORDINALITY AS o(v, n)
      WHERE p_ids IS NULL OR a.id = ANY (p_ids)
      UNION ALL
      -- 3. other_skills_specified, split on , ; and new lines
      SELECT a.id, applicants.sr_clean_skill(o.v), NULL, (3000000 + o.n)::INT
      FROM applicants.applicants a, regexp_split_to_table(a.other_skills_specified, '[,;\n]') WITH ORDINALITY AS o(v, n)
      WHERE (p_ids IS NULL OR a.id = ANY (p_ids)) AND a.other_skills_specified IS NOT NULL
      UNION ALL
      -- 4. vocational trainings: skills acquired (split on , ; and new lines), then the course title
      SELECT a.id, applicants.sr_clean_skill(x.v), NULL, (4000000 + t.n * 1000 + x.k)::INT
      FROM applicants.applicants a,
           jsonb_array_elements(CASE WHEN jsonb_typeof(a.vocational_trainings) = 'array' THEN a.vocational_trainings ELSE '[]'::jsonb END)
             WITH ORDINALITY AS t(e, n),
           LATERAL (
             SELECT sp.k::INT AS k, sp.v
             FROM regexp_split_to_table(coalesce(t.e->>'skills_acquired', ''), '[,;\n]') WITH ORDINALITY AS sp(v, k)
             UNION ALL
             SELECT 999, t.e->>'course_training_title'
           ) AS x
      WHERE (p_ids IS NULL OR a.id = ANY (p_ids)) AND x.v IS NOT NULL AND jsonb_typeof(t.e) = 'object'
      UNION ALL
      -- 5. eligibilities and licenses
      SELECT a.id, applicants.sr_clean_skill(x.v), 'Certifications & Eligibilities', (5000000 + t.n * 2 + x.k)::INT
      FROM applicants.applicants a,
           jsonb_array_elements(CASE WHEN jsonb_typeof(a.eligibilities) = 'array' THEN a.eligibilities ELSE '[]'::jsonb END)
             WITH ORDINALITY AS t(e, n),
           LATERAL (VALUES (0, t.e->>'eligibility_title'), (1, t.e->>'license_title')) AS x(k, v)
      WHERE (p_ids IS NULL OR a.id = ANY (p_ids)) AND x.v IS NOT NULL AND jsonb_typeof(t.e) = 'object'
    ) r
    WHERE r.cleaned <> ''
  ) s
  ORDER BY s.applicant_id, s.skill_key, s.source_rank, s.ord;
END;
$$;
REVOKE ALL ON FUNCTION applicants.sr_refresh(UUID[]) FROM PUBLIC, anon, authenticated;


-- ─── 3. Skill counts with the source (110 §5) ────────────────────────────────
-- The most common source among the applicants who have the skill

CREATE OR REPLACE FUNCTION applicants.sr_skill_counts(p_applicant_ids UUID[], p_limit INT DEFAULT NULL)
RETURNS JSONB LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object('name', c.name, 'count', c.cnt, 'category', c.category, 'source', c.source)
                            ORDER BY c.cnt DESC, c.name), '[]'::jsonb)
  FROM (
    SELECT mode() WITHIN GROUP (ORDER BY s.skill_name) AS name,
           mode() WITHIN GROUP (ORDER BY s.category) AS category,
           mode() WITHIN GROUP (ORDER BY s.source) AS source,
           count(*)::INT AS cnt
    FROM applicants.sr_skills s
    WHERE s.applicant_id = ANY (p_applicant_ids)
    GROUP BY s.skill_key
    ORDER BY count(*) DESC, mode() WITHIN GROUP (ORDER BY s.skill_name)
    LIMIT p_limit
  ) c;
$$;
REVOKE ALL ON FUNCTION applicants.sr_skill_counts(UUID[], INT) FROM PUBLIC, anon, authenticated;


-- ─── 4. Backfill ─────────────────────────────────────────────────────────────

SELECT applicants.sr_refresh();
