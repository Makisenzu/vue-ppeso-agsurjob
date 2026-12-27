-- =============================================================================
-- Migration: 191_job_preference_lists_and_work_skills.sql
-- Purpose:   1. Dropdown lists for the NSRP form, so everyone picks the same names (same idea as
--               core.eligibilities, 094):
--                 core.occupations  preferred occupations       (seed 006)
--                 core.languages    language / dialect          (seed 007)
--                 core.countries    preferred overseas location (seed 008)
--               Stored values stay plain text on applicants.applicants, so "Others" (typed) and older
--               values still work. Local locations come from PSGC, not from a table.
--            2. Skills gained in a job: each entry of applicants.work_experiences may hold
--               `skills_acquired` (comma-separated, like a training's). They count in the vacancy match
--               (applicant_skill_index, source 'work') and the Skill Repository (source 'acquired':
--               no certificate).
--            3. The vacancy match knows a language by any of its names: "Nihongo / Japanese" answers a
--               vacancy asking for "Japanese".
--
-- RLS: everyone (signed-out too, for the registration links) reads active rows of the lists; admin
--      manages them. No personal data. Skill index access is unchanged.
-- Notified events: none. Depends on 094, 100, 102, 110 and 131. Safe to re-run.
-- Then run seeds 006, 007 and 008.
-- =============================================================================

BEGIN;

-- ─── 1. Lists ────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS core.occupations (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name TEXT NOT NULL,
  -- Other names people search by, separated with ;
  aliases TEXT,
  -- Line of work, shown as the group in the picker
  field TEXT,
  -- "Others" asks the user to type the value
  requires_specify BOOLEAN NOT NULL DEFAULT false,
  sort_order SMALLINT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT occupations_name_not_blank CHECK (btrim(name) <> '')
);

CREATE UNIQUE INDEX IF NOT EXISTS occupations_name_key ON core.occupations (lower(name));
CREATE INDEX IF NOT EXISTS idx_occupations_active ON core.occupations (sort_order, name) WHERE is_active;

DROP TRIGGER IF EXISTS trg_occupations_updated_at ON core.occupations;
CREATE TRIGGER trg_occupations_updated_at
BEFORE UPDATE ON core.occupations
FOR EACH ROW EXECUTE FUNCTION core.reference_list_touch_updated_at();

ALTER TABLE core.occupations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS public_select_active ON core.occupations;
CREATE POLICY public_select_active ON core.occupations
  FOR SELECT TO anon, authenticated
  USING (is_active);

DROP POLICY IF EXISTS admin_all ON core.occupations;
CREATE POLICY admin_all ON core.occupations
  FOR ALL TO authenticated
  USING ((SELECT core.has_role('admin')))
  WITH CHECK ((SELECT core.has_role('admin')));

GRANT SELECT ON core.occupations TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON core.occupations TO authenticated;
GRANT ALL ON core.occupations TO service_role;

CREATE TABLE IF NOT EXISTS core.languages (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name TEXT NOT NULL,
  -- Other names people search by, separated with ;
  aliases TEXT,
  -- 'Philippine language', 'Foreign language' or 'Sign language', shown in the picker
  kind TEXT,
  -- "Others" asks the user to type the value
  requires_specify BOOLEAN NOT NULL DEFAULT false,
  sort_order SMALLINT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT languages_name_not_blank CHECK (btrim(name) <> '')
);

CREATE UNIQUE INDEX IF NOT EXISTS languages_name_key ON core.languages (lower(name));
CREATE INDEX IF NOT EXISTS idx_languages_active ON core.languages (sort_order, name) WHERE is_active;

DROP TRIGGER IF EXISTS trg_languages_updated_at ON core.languages;
CREATE TRIGGER trg_languages_updated_at
BEFORE UPDATE ON core.languages
FOR EACH ROW EXECUTE FUNCTION core.reference_list_touch_updated_at();

ALTER TABLE core.languages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS public_select_active ON core.languages;
CREATE POLICY public_select_active ON core.languages
  FOR SELECT TO anon, authenticated
  USING (is_active);

DROP POLICY IF EXISTS admin_all ON core.languages;
CREATE POLICY admin_all ON core.languages
  FOR ALL TO authenticated
  USING ((SELECT core.has_role('admin')))
  WITH CHECK ((SELECT core.has_role('admin')));

GRANT SELECT ON core.languages TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON core.languages TO authenticated;
GRANT ALL ON core.languages TO service_role;

CREATE TABLE IF NOT EXISTS core.countries (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name TEXT NOT NULL,
  -- Other names people search by, separated with ;
  aliases TEXT,
  -- "Others" asks the user to type the value
  requires_specify BOOLEAN NOT NULL DEFAULT false,
  sort_order SMALLINT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT countries_name_not_blank CHECK (btrim(name) <> '')
);

CREATE UNIQUE INDEX IF NOT EXISTS countries_name_key ON core.countries (lower(name));
CREATE INDEX IF NOT EXISTS idx_countries_active ON core.countries (sort_order, name) WHERE is_active;

DROP TRIGGER IF EXISTS trg_countries_updated_at ON core.countries;
CREATE TRIGGER trg_countries_updated_at
BEFORE UPDATE ON core.countries
FOR EACH ROW EXECUTE FUNCTION core.reference_list_touch_updated_at();

ALTER TABLE core.countries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS public_select_active ON core.countries;
CREATE POLICY public_select_active ON core.countries
  FOR SELECT TO anon, authenticated
  USING (is_active);

DROP POLICY IF EXISTS admin_all ON core.countries;
CREATE POLICY admin_all ON core.countries
  FOR ALL TO authenticated
  USING ((SELECT core.has_role('admin')))
  WITH CHECK ((SELECT core.has_role('admin')));

GRANT SELECT ON core.countries TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON core.countries TO authenticated;
GRANT ALL ON core.countries TO service_role;


-- ─── 2. Work experience skills in the vacancy match (100 §2) ─────────────────

ALTER TABLE applicants.applicant_skill_index DROP CONSTRAINT IF EXISTS applicant_skill_index_source_check;
ALTER TABLE applicants.applicant_skill_index
  ADD CONSTRAINT applicant_skill_index_source_check
  CHECK (source IN ('nsrp_checklist', 'nsrp_specified', 'training', 'work', 'profile'));

CREATE OR REPLACE FUNCTION applicants.applicant_skill_sources(p_applicant applicants.applicants)
RETURNS TABLE (skill_key TEXT, skill_text TEXT, source TEXT)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT DISTINCT ON (s.k, s.src) s.k, s.txt, s.src
  FROM (
    SELECT core.normalize_skill_key(x) AS k, regexp_replace(btrim(x), '\s+', ' ', 'g') AS txt, 'nsrp_checklist' AS src
    FROM unnest(coalesce(p_applicant.other_skills, '{}')) AS x
    UNION ALL
    SELECT core.normalize_skill_key(x), regexp_replace(btrim(x), '\s+', ' ', 'g'), 'nsrp_specified'
    FROM regexp_split_to_table(coalesce(p_applicant.other_skills_specified, ''), '[,;\n]') AS x
    UNION ALL
    SELECT core.normalize_skill_key(x), regexp_replace(btrim(x), '\s+', ' ', 'g'), 'training'
    FROM jsonb_array_elements(esmdd.match_jsonb_array(p_applicant.vocational_trainings::JSONB)) AS t
    CROSS JOIN LATERAL regexp_split_to_table(coalesce(t ->> 'skills_acquired', ''), '[,;\n]') AS x
    UNION ALL
    SELECT core.normalize_skill_key(x), regexp_replace(btrim(x), '\s+', ' ', 'g'), 'work'
    FROM jsonb_array_elements(esmdd.match_jsonb_array(p_applicant.work_experiences::JSONB)) AS w
    CROSS JOIN LATERAL regexp_split_to_table(coalesce(w ->> 'skills_acquired', ''), '[,;\n]') AS x
    UNION ALL
    SELECT core.normalize_skill_key(sk.skill_name), regexp_replace(btrim(sk.skill_name), '\s+', ' ', 'g'), 'profile'
    FROM applicants.applicant_skills sk
    WHERE p_applicant.profile_id IS NOT NULL AND sk.profile_id = p_applicant.profile_id
  ) s
  WHERE s.k IS NOT NULL
    AND char_length(s.k) BETWEEN 2 AND 80
    AND s.k NOT IN ('others', 'other', 'none', 'n/a', 'na')
  ORDER BY s.k, s.src, s.txt;
$$;

REVOKE ALL ON FUNCTION applicants.applicant_skill_sources(applicants.applicants) FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_applicants_skill_index ON applicants.applicants;
CREATE TRIGGER trg_applicants_skill_index
AFTER INSERT OR UPDATE OF other_skills, other_skills_specified, vocational_trainings, work_experiences, profile_id
ON applicants.applicants
FOR EACH ROW EXECUTE FUNCTION applicants.sync_applicant_skill_index();


-- ─── 3. Work experience skills in the Skill Repository (131 §2) ──────────────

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
      -- 3b. work experience: skills gained on the job (no certificate, so 'acquired')
      SELECT a.id, applicants.sr_clean_skill(x.v), NULL, (3500000 + t.n * 1000 + x.k)::INT
      FROM applicants.applicants a,
           jsonb_array_elements(CASE WHEN jsonb_typeof(a.work_experiences) = 'array' THEN a.work_experiences ELSE '[]'::jsonb END)
             WITH ORDINALITY AS t(e, n),
           regexp_split_to_table(coalesce(t.e->>'skills_acquired', ''), '[,;\n]') WITH ORDINALITY AS x(v, k)
      WHERE (p_ids IS NULL OR a.id = ANY (p_ids)) AND jsonb_typeof(t.e) = 'object'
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

DROP TRIGGER IF EXISTS trigger_sr_applicant_change ON applicants.applicants;
CREATE TRIGGER trigger_sr_applicant_change
AFTER INSERT OR UPDATE OF address, other_skills, other_skills_specified, vocational_trainings, work_experiences,
  eligibilities, profile_id, created_at
ON applicants.applicants
FOR EACH ROW EXECUTE FUNCTION applicants.sr_on_applicant_change();


-- ─── 4. Languages match by any of their names ────────────────────────────────

/** Every name of a language: as written, each side of a "/", and the names of its core.languages row */
CREATE OR REPLACE FUNCTION esmdd.language_match_keys(p_language TEXT)
RETURNS TEXT[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH typed AS (
    SELECT esmdd.normalize_match_key(p_language) AS key
    UNION
    SELECT esmdd.normalize_match_key(x) FROM regexp_split_to_table(coalesce(p_language, ''), '/') AS x
  ), listed AS (
    SELECT array_agg(esmdd.normalize_match_key(x)) || esmdd.normalize_match_key(l.name) AS keys
    FROM core.languages l
    CROSS JOIN LATERAL regexp_split_to_table(concat_ws(';', l.name, l.aliases), '[/;]') AS x
    WHERE NOT l.requires_specify
    GROUP BY l.id, l.name
  )
  SELECT coalesce(array_agg(DISTINCT k), '{}')
  FROM (
    SELECT key AS k FROM typed
    UNION ALL
    SELECT unnest(keys) FROM listed WHERE keys && (SELECT array_agg(key) FROM typed WHERE key IS NOT NULL)
  ) s
  WHERE k IS NOT NULL;
$$;

REVOKE ALL ON FUNCTION esmdd.language_match_keys(TEXT) FROM PUBLIC, anon, authenticated;

-- job_vacancy_fit_for (102) is long and only its language lines change, so they are replaced in place
DO $patch$
DECLARE
  v_def TEXT := pg_get_functiondef('esmdd.job_vacancy_fit_for(jsonb, applicants.applicants)'::regprocedure);
  v_new TEXT;
BEGIN
  IF v_def LIKE '%esmdd.language_match_keys(%' THEN RETURN; END IF;
  v_new := replace(v_def, 'array_agg(DISTINCT esmdd.normalize_match_key(l ->> ''language''))', 'array_agg(DISTINCT k.key)');
  v_new := replace(v_new, 'FROM jsonb_array_elements(v_langs) AS l',
    'FROM jsonb_array_elements(v_langs) AS l' || E'\n    CROSS JOIN LATERAL unnest(esmdd.language_match_keys(l ->> ''language'')) AS k(key)');
  IF v_new NOT LIKE '%array_agg(DISTINCT k.key)%' OR v_new NOT LIKE '%esmdd.language_match_keys(%' THEN
    RAISE EXCEPTION 'job_vacancy_fit_for is not the version of migration 102';
  END IF;
  EXECUTE v_new;
END;
$patch$;

COMMIT;
