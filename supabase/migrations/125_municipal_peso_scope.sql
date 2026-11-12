-- ════════════════════════════════════════════════════════════════════════════
-- 125 · Municipal PESO: a town-scoped version of Provincial PESO, with endorsements
-- ════════════════════════════════════════════════════════════════════════════
-- A Municipal PESO account belongs to one town: core.profiles.geographic, set by admin when the account is
-- made (Authorized Accounts → City / Municipality). Until now the role read the whole province's registry
-- and could update any jobseeker. From here on it works on its own town only, and hands anything that needs
-- the province (program slots, company verification) to Provincial PESO as an endorsement.
--
--   1. Town helpers           core.normalize_place, core.current_municipality, applicants.in_my_municipality
--   2. NSRP registry          read / encode / update jobseekers whose address is in the town (no delete)
--   3. Skill repository       the town's own page and applicants (the province summary stays PPESO)
--   4. Companies, vacancies   encode Form 2 for companies in the town (they go Pending for PPESO to verify)
--                             and manage those companies' vacancies (re-creates the missing migration 040)
--   5. Endorsements           esmdd.peso_endorsements: MPESO endorses a jobseeker to a program or a company
--                             for verification; PPESO accepts or returns it with a remark. Walk-ins encoded
--                             by MPESO with referred programs are endorsed automatically.
--   6. Dashboard              esmdd.municipal_peso_dashboard(): the town's numbers in one call
--
-- Access Matrix (rows in the signed-in Municipal PESO's town only):
--   Resource                     | provincial_peso / admin | municipal_peso                  | dole
--   -----------------------------|-------------------------|---------------------------------|------
--   applicants.applicants        | full CRUD               | read, insert, update (own town) | read
--   applicant_experiences/skills | full CRUD               | read (own town)                 | read
--   employers.establishments     | full CRUD               | read all; insert/update own town| read
--   esmdd.job_vacancies          | full CRUD               | insert/update/delete own town   | read
--   esmdd.peso_endorsements      | full CRUD               | read, insert; edit/withdraw     | none
--                                |                         | while pending (own town)        |
--
-- Towns are matched by name through core.normalize_place ("City of Bayugan" = "Bayugan City" = "bayugan"),
-- so addresses must come from the PSGC pickers. A Municipal PESO account without a town sees nothing.
-- Notified events: a new endorsement (every Provincial PESO account), its review (the endorser).
-- Depends on 034 (core.has_role), 035 (applicant_municipality), 053 (system.notify), 110 (skill repository).
-- Safe to re-run. Then run `npm run types:gen`.

BEGIN;

-- ─── 1. Town helpers ────────────────────────────────────────────────────────

-- "City of Bayugan" / "Bayugan City" / " bayugan " → "bayugan"
CREATE OR REPLACE FUNCTION core.normalize_place(p_value TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = ''
AS $$
  SELECT nullif(trim(
    regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(
      regexp_replace(lower(trim(coalesce(p_value, ''))), '\s+', ' ', 'g'),
      '^city of\s+', ''),
      '^municipality of\s+', ''),
      '^municipality\s+', ''),
      '^city\s+', ''),
      '\s+city$', '')
  ), '');
$$;

-- The signed-in Municipal PESO's town (normalized); NULL for every other role or a town-less account
CREATE OR REPLACE FUNCTION core.current_municipality()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT core.normalize_place(p.geographic)
  FROM core.profiles p
  WHERE p.id = auth.uid()
    AND p.role::TEXT = 'municipal_peso';
$$;

-- The town as the admin typed it ("Prosperidad"), for labels and endorsement rows
CREATE OR REPLACE FUNCTION core.current_municipality_name()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT nullif(trim(p.geographic), '')
  FROM core.profiles p
  WHERE p.id = auth.uid()
    AND p.role::TEXT = 'municipal_peso';
$$;

-- Is this NSRP address in the signed-in Municipal PESO's town?
CREATE OR REPLACE FUNCTION applicants.in_my_municipality(p_address JSONB)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT core.normalize_place(applicants.applicant_municipality(p_address)) = core.current_municipality();
$$;

-- Is the jobseeker with this account (profile_id) in the town? For sub-records keyed by profile_id.
CREATE OR REPLACE FUNCTION applicants.profile_in_my_municipality(p_profile_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM applicants.applicants a
    WHERE a.profile_id = p_profile_id
      AND applicants.in_my_municipality(a.address)
  );
$$;

REVOKE ALL ON FUNCTION core.normalize_place(TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION core.current_municipality() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION core.current_municipality_name() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION applicants.in_my_municipality(JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION applicants.profile_in_my_municipality(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.normalize_place(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION core.current_municipality() TO authenticated;
GRANT EXECUTE ON FUNCTION core.current_municipality_name() TO authenticated;
GRANT EXECUTE ON FUNCTION applicants.in_my_municipality(JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION applicants.profile_in_my_municipality(UUID) TO authenticated;


-- ─── 2. NSRP registry: own town only ────────────────────────────────────────
-- Replaces 034's oversight_select (municipal_peso + dole, whole province) and municipal_peso_update (any row).
-- search_applicant_registry / applicant_registry_stats are SECURITY INVOKER, so Entry of Applicants and its
-- stat cards follow these rows automatically.

DROP POLICY IF EXISTS oversight_select ON applicants.applicants;
DROP POLICY IF EXISTS municipal_peso_update ON applicants.applicants;
DROP POLICY IF EXISTS dole_select ON applicants.applicants;
DROP POLICY IF EXISTS municipal_peso_select ON applicants.applicants;
DROP POLICY IF EXISTS municipal_peso_insert ON applicants.applicants;

CREATE POLICY dole_select ON applicants.applicants
FOR SELECT TO authenticated
USING ((SELECT core.has_role('dole')));

CREATE POLICY municipal_peso_select ON applicants.applicants
FOR SELECT TO authenticated
USING ((SELECT core.has_role('municipal_peso')) AND applicants.in_my_municipality(address));

-- Walk-ins: the address must be in the town (an applicant who moves away is updated by Provincial PESO)
CREATE POLICY municipal_peso_insert ON applicants.applicants
FOR INSERT TO authenticated
WITH CHECK ((SELECT core.has_role('municipal_peso')) AND applicants.in_my_municipality(address));

CREATE POLICY municipal_peso_update ON applicants.applicants
FOR UPDATE TO authenticated
USING ((SELECT core.has_role('municipal_peso')) AND applicants.in_my_municipality(address))
WITH CHECK ((SELECT core.has_role('municipal_peso')) AND applicants.in_my_municipality(address));

-- Profile sub-records: same split
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['applicants.applicant_experiences', 'applicants.applicant_skills'] LOOP
    IF to_regclass(t) IS NULL THEN
      RAISE NOTICE 'Skipping %: table not found.', t;
      CONTINUE;
    END IF;
    EXECUTE format('DROP POLICY IF EXISTS oversight_select ON %s', t);
    EXECUTE format('DROP POLICY IF EXISTS dole_select ON %s', t);
    EXECUTE format('DROP POLICY IF EXISTS municipal_peso_select ON %s', t);
    EXECUTE format(
      'CREATE POLICY dole_select ON %s FOR SELECT TO authenticated USING ((SELECT core.has_role(''dole'')))', t);
    EXECUTE format(
      'CREATE POLICY municipal_peso_select ON %s FOR SELECT TO authenticated '
      'USING ((SELECT core.has_role(''municipal_peso'')) AND applicants.profile_in_my_municipality(profile_id))', t);
  END LOOP;
END;
$$;

DROP POLICY IF EXISTS oversight_select ON applicants.applicant_skill_media;
DROP POLICY IF EXISTS dole_select ON applicants.applicant_skill_media;
DROP POLICY IF EXISTS municipal_peso_select ON applicants.applicant_skill_media;
CREATE POLICY dole_select ON applicants.applicant_skill_media
FOR SELECT TO authenticated
USING ((SELECT core.has_role('dole')));
CREATE POLICY municipal_peso_select ON applicants.applicant_skill_media
FOR SELECT TO authenticated
USING (
  (SELECT core.has_role('municipal_peso'))
  AND EXISTS (
    SELECT 1 FROM applicants.applicant_skills s
    WHERE s.id = applicant_skill_media.applicant_skill_id
      AND applicants.profile_in_my_municipality(s.profile_id)
  )
);

-- Duplicate check before encoding: the registry is scoped, so a jobseeker registered in another town would
-- be invisible and encoded twice. This answers only "is there one, and in which town" (no other details).
CREATE OR REPLACE FUNCTION applicants.find_registered_elsewhere(
  p_first_name TEXT,
  p_surname TEXT,
  p_date_of_birth DATE DEFAULT NULL
)
RETURNS TABLE (municipality TEXT)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT DISTINCT applicants.applicant_municipality(a.address)
  FROM applicants.applicants a
  WHERE core.has_role('municipal_peso', 'provincial_peso', 'admin')
    AND nullif(btrim(p_first_name), '') IS NOT NULL
    AND nullif(btrim(p_surname), '') IS NOT NULL
    AND lower(btrim(a.first_name)) = lower(btrim(p_first_name))
    AND lower(btrim(a.surname)) = lower(btrim(p_surname))
    AND (p_date_of_birth IS NULL OR a.date_of_birth = p_date_of_birth)
    AND NOT coalesce(applicants.in_my_municipality(a.address), false)
  LIMIT 5;
$$;
REVOKE ALL ON FUNCTION applicants.find_registered_elsewhere(TEXT, TEXT, DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION applicants.find_registered_elsewhere(TEXT, TEXT, DATE) TO authenticated;


-- ─── 3. Skill repository: the town's own page ───────────────────────────────
-- 110's RPCs check sr_assert_staff() (Provincial PESO / admin). The province summary keeps that check;
-- the one-municipality RPCs now also let a Municipal PESO in, for its own town only.

CREATE OR REPLACE FUNCTION applicants.sr_assert_place(p_name TEXT)
RETURNS VOID LANGUAGE plpgsql STABLE SET search_path = '' AS $$
BEGIN
  IF core.has_role('provincial_peso', 'admin') THEN
    RETURN;
  END IF;
  IF core.has_role('municipal_peso')
     AND core.current_municipality() IS NOT NULL
     AND applicants.sr_normalize_geo(p_name) = applicants.sr_normalize_geo(core.current_municipality()) THEN
    RETURN;
  END IF;
  RAISE EXCEPTION 'You can only view the skill repository of your own municipality.' USING ERRCODE = '42501';
END;
$$;
REVOKE ALL ON FUNCTION applicants.sr_assert_place(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION applicants.sr_assert_place(TEXT) TO authenticated;

-- 110 §5, unchanged except the access check
CREATE OR REPLACE FUNCTION applicants.skill_repository_municipality(p_name TEXT)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_key TEXT := applicants.sr_normalize_geo(p_name);
  v_is_agusan BOOLEAN := EXISTS (
    SELECT 1 FROM unnest(applicants.sr_agusan_municipalities()) n WHERE applicants.sr_normalize_geo(n) = v_key
  );
  v_muni_id UUID;
  v_ids UUID[];
  v_province TEXT;
  v_breakdown JSONB;
  v_barangays JSONB;
  v_counts RECORD;
BEGIN
  PERFORM applicants.sr_assert_place(p_name);

  SELECT mu.id INTO v_muni_id FROM public.municipalities mu
  WHERE applicants.sr_normalize_geo(mu.name) = v_key ORDER BY mu.name LIMIT 1;

  SELECT coalesce(array_agg(p.applicant_id ORDER BY p.sort_at DESC NULLS LAST, p.applicant_id), ARRAY[]::UUID[]),
         (array_agg(p.province ORDER BY p.sort_at DESC NULLS LAST, p.applicant_id))[1]
  INTO v_ids, v_province
  FROM applicants.sr_profiles p WHERE p.municipality_key = v_key;

  SELECT count(*)::INT AS total,
         count(*) FILTER (WHERE v_is_agusan AND p.lpii_tag = 'LOWLAND')::INT AS lowland,
         count(*) FILTER (WHERE v_is_agusan AND p.lpii_tag = 'UPLAND')::INT AS upland,
         count(*) FILTER (WHERE v_is_agusan AND p.lpii_tag = 'WETLAND')::INT AS wetland
  INTO v_counts
  FROM applicants.sr_profiles p WHERE p.municipality_key = v_key;

  v_breakdown := applicants.sr_skill_counts(v_ids);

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
    SELECT ab.name, ab.lpii_tag, ids.ids, cardinality(ids.ids) AS cnt
    FROM all_barangays ab
    CROSS JOIN LATERAL (
      SELECT coalesce(array_agg(p.applicant_id), ARRAY[]::UUID[]) AS ids
      FROM applicants.sr_profiles p WHERE p.municipality_key = v_key AND p.barangay_key = ab.key
    ) ids
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'name', r.name,
           'lpiiTag', r.lpii_tag,
           'applicantsCount', r.cnt,
           'topSkills', applicants.sr_skill_counts(r.ids, 3),
           'allSkills', (SELECT coalesce(jsonb_agg(e->'name'), '[]'::jsonb) FROM jsonb_array_elements(applicants.sr_skill_counts(r.ids)) e)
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
$$;

-- 110 §5, unchanged except the access check
CREATE OR REPLACE FUNCTION applicants.skill_repository_applicants(
  p_municipality TEXT,
  p_search TEXT DEFAULT NULL,
  p_skill TEXT DEFAULT NULL,
  p_lpii TEXT DEFAULT NULL,
  p_limit INT DEFAULT 25,
  p_offset INT DEFAULT 0
)
RETURNS TABLE (
  id UUID,
  profile_id UUID,
  first_name TEXT,
  middle_name TEXT,
  surname TEXT,
  suffix TEXT,
  municipality TEXT,
  barangay TEXT,
  province TEXT,
  lpii_tag TEXT,
  skills JSONB,
  contact_number TEXT,
  email TEXT,
  employment_status TEXT,
  highest_education TEXT,
  total_count BIGINT
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
#variable_conflict use_column
DECLARE
  v_key TEXT := applicants.sr_normalize_geo(p_municipality);
  v_q TEXT := nullif(lower(trim(coalesce(p_search, ''))), '');
  v_skill TEXT := nullif(lower(trim(coalesce(p_skill, ''))), '');
  v_lpii TEXT := nullif(nullif(upper(trim(coalesce(p_lpii, ''))), ''), 'ALL');
BEGIN
  PERFORM applicants.sr_assert_place(p_municipality);

  RETURN QUERY
  WITH matched AS (
    SELECT p.*, a.first_name AS a_first, a.middle_name AS a_middle, a.surname AS a_surname, a.suffix AS a_suffix,
           a.profile_id AS a_profile, a.contact_numbers, a.email AS a_email, a.employment_status AS a_status,
           a.educational_background
    FROM applicants.sr_profiles p
    JOIN applicants.applicants a ON a.id = p.applicant_id
    WHERE p.municipality_key = v_key
      AND (v_lpii IS NULL OR p.lpii_tag::TEXT = v_lpii)
      AND (v_skill IS NULL OR EXISTS (SELECT 1 FROM applicants.sr_skills s WHERE s.applicant_id = p.applicant_id AND s.skill_key = v_skill))
      AND (
        v_q IS NULL
        OR lower(concat_ws(' ', a.first_name, a.middle_name, a.surname, a.suffix)) LIKE '%' || v_q || '%'
        OR lower(p.barangay) LIKE '%' || v_q || '%'
        OR EXISTS (SELECT 1 FROM applicants.sr_skills s WHERE s.applicant_id = p.applicant_id AND s.skill_key LIKE '%' || v_q || '%')
      )
  )
  SELECT m.applicant_id, m.a_profile, m.a_first::TEXT, m.a_middle::TEXT, m.a_surname::TEXT, m.a_suffix::TEXT,
         m.municipality, m.barangay, m.province, m.lpii_tag::TEXT,
         (SELECT coalesce(jsonb_agg(jsonb_build_object('name', s.skill_name, 'category', s.category) ORDER BY s.ord), '[]'::jsonb)
          FROM applicants.sr_skills s WHERE s.applicant_id = m.applicant_id),
         m.contact_numbers[1]::TEXT,
         m.a_email::TEXT,
         m.a_status::TEXT,
         CASE WHEN jsonb_typeof(m.educational_background) = 'array'
              THEN coalesce(nullif(m.educational_background->0->>'course', ''), nullif(m.educational_background->0->>'level', '')) END,
         count(*) OVER ()
  FROM matched m
  ORDER BY m.sort_at DESC NULLS LAST, m.applicant_id
  LIMIT greatest(least(coalesce(p_limit, 25), 200), 1)
  OFFSET greatest(coalesce(p_offset, 0), 0);
END;
$$;


-- ─── 4. Companies and vacancies in the town (re-creates migration 040) ──────
-- 074 counted Municipal PESO as staff in employers.guard_establishment_review, so a Form 2 it typed in started
-- Verified. Now it starts Pending and is endorsed to Provincial PESO for verification (§5); edits keep the
-- review fields as they are. Companies and Provincial PESO behave exactly as in 074.

CREATE OR REPLACE FUNCTION employers.guard_establishment_review()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  -- No auth.uid(): migration / SQL editor / service role, which are trusted
  v_is_staff BOOLEAN := auth.uid() IS NULL OR core.has_role('provincial_peso', 'admin');
  v_is_municipal BOOLEAN := core.has_role('municipal_peso');
BEGIN
  NEW.updated_at := now();

  -- Municipal PESO encodes and edits; Provincial PESO verifies
  IF NOT v_is_staff AND v_is_municipal THEN
    IF TG_OP = 'INSERT' THEN
      NEW.source := 'peso_encoded';
      NEW.created_by := auth.uid();
      NEW.status := 'Pending';
      NEW.remarks := NULL;
      NEW.reviewed_by := NULL;
      NEW.reviewed_at := NULL;
    ELSE
      NEW.company_id := OLD.company_id;
      NEW.source := OLD.source;
      NEW.created_by := OLD.created_by;
      NEW.status := OLD.status;
      NEW.remarks := OLD.remarks;
      NEW.reviewed_by := OLD.reviewed_by;
      NEW.reviewed_at := OLD.reviewed_at;
    END IF;
    RETURN NEW;
  END IF;

  IF NOT v_is_staff THEN
    -- Companies file their own Form 2; review fields stay with PESO
    IF TG_OP = 'INSERT' THEN
      NEW.source := 'self_registered';
      NEW.created_by := auth.uid();
    ELSE
      -- Linking a PESO-encoded Form 2 (register_company_establishment) sets company_id once
      IF OLD.company_id IS NOT NULL
         OR NEW.company_id IS NULL
         OR NOT employers.is_company_owner(NEW.company_id) THEN
        NEW.company_id := OLD.company_id;
      END IF;
      NEW.source := OLD.source;
      NEW.created_by := OLD.created_by;
    END IF;
    NEW.status := 'Pending';
    NEW.remarks := CASE WHEN TG_OP = 'INSERT' THEN NULL ELSE OLD.remarks END;
    NEW.reviewed_by := NULL;
    NEW.reviewed_at := NULL;
    RETURN NEW;
  END IF;

  -- Staff typed it in themselves, so it needs no separate review
  IF TG_OP = 'INSERT' AND NEW.source = 'peso_encoded' AND NEW.status = 'Pending' THEN
    NEW.status := 'Verified';
  END IF;

  -- Stamp who reviewed and when; clear it when sent back to Pending
  IF TG_OP = 'INSERT' OR NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status = 'Pending' THEN
      NEW.reviewed_by := NULL;
      NEW.reviewed_at := NULL;
    ELSE
      NEW.reviewed_by := auth.uid();
      NEW.reviewed_at := now();
    END IF;
  END IF;

  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION employers.guard_establishment_review() FROM PUBLIC, anon, authenticated;

CREATE INDEX IF NOT EXISTS idx_establishments_place
  ON employers.establishments (core.normalize_place(city_municipality));

DROP POLICY IF EXISTS municipal_peso_insert ON employers.establishments;
CREATE POLICY municipal_peso_insert ON employers.establishments
FOR INSERT TO authenticated
WITH CHECK (
  (SELECT core.has_role('municipal_peso'))
  AND core.normalize_place(city_municipality) = (SELECT core.current_municipality())
);

DROP POLICY IF EXISTS municipal_peso_update ON employers.establishments;
CREATE POLICY municipal_peso_update ON employers.establishments
FOR UPDATE TO authenticated
USING (
  (SELECT core.has_role('municipal_peso'))
  AND core.normalize_place(city_municipality) = (SELECT core.current_municipality())
)
WITH CHECK (
  (SELECT core.has_role('municipal_peso'))
  AND core.normalize_place(city_municipality) = (SELECT core.current_municipality())
);

-- Vacancies of a company in the town
CREATE OR REPLACE FUNCTION esmdd.vacancy_in_my_municipality(p_establishment_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM employers.establishments e
    WHERE e.id = p_establishment_id
      AND core.normalize_place(e.city_municipality) = core.current_municipality()
  );
$$;
REVOKE ALL ON FUNCTION esmdd.vacancy_in_my_municipality(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION esmdd.vacancy_in_my_municipality(UUID) TO authenticated;

DROP POLICY IF EXISTS municipal_peso_insert ON esmdd.job_vacancies;
CREATE POLICY municipal_peso_insert ON esmdd.job_vacancies
FOR INSERT TO authenticated
WITH CHECK ((SELECT core.has_role('municipal_peso')) AND esmdd.vacancy_in_my_municipality(establishment_id));

DROP POLICY IF EXISTS municipal_peso_update ON esmdd.job_vacancies;
CREATE POLICY municipal_peso_update ON esmdd.job_vacancies
FOR UPDATE TO authenticated
USING ((SELECT core.has_role('municipal_peso')) AND esmdd.vacancy_in_my_municipality(establishment_id))
WITH CHECK ((SELECT core.has_role('municipal_peso')) AND esmdd.vacancy_in_my_municipality(establishment_id));

DROP POLICY IF EXISTS municipal_peso_delete ON esmdd.job_vacancies;
CREATE POLICY municipal_peso_delete ON esmdd.job_vacancies
FOR DELETE TO authenticated
USING ((SELECT core.has_role('municipal_peso')) AND esmdd.vacancy_in_my_municipality(establishment_id));


-- ─── 5. Endorsements: Municipal PESO → Provincial PESO ──────────────────────

CREATE TABLE IF NOT EXISTS esmdd.peso_endorsements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kind TEXT NOT NULL CHECK (kind IN ('applicant', 'establishment')),
  -- What the jobseeker is endorsed to ("GIP", "SPES", "TUPAD", "Skills Training", ...); 'Verification' for companies
  program TEXT NOT NULL CHECK (char_length(btrim(program)) BETWEEN 1 AND 60),
  applicant_id UUID REFERENCES applicants.applicants (id) ON DELETE CASCADE,
  establishment_id UUID REFERENCES employers.establishments (id) ON DELETE CASCADE,
  -- The endorsing town, as the admin typed it on the account
  municipality TEXT NOT NULL,
  notes TEXT CHECK (notes IS NULL OR char_length(notes) <= 1000),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'returned')),
  remarks TEXT CHECK (remarks IS NULL OR char_length(remarks) <= 1000),
  endorsed_by UUID REFERENCES core.profiles (id) ON DELETE SET NULL DEFAULT auth.uid(),
  reviewed_by UUID REFERENCES core.profiles (id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT peso_endorsements_target CHECK (
    (kind = 'applicant' AND applicant_id IS NOT NULL AND establishment_id IS NULL)
    OR (kind = 'establishment' AND establishment_id IS NOT NULL AND applicant_id IS NULL)
  ),
  -- Returned ones say why
  CONSTRAINT peso_endorsements_returned_remarks CHECK (status <> 'returned' OR nullif(btrim(remarks), '') IS NOT NULL)
);

-- One open endorsement per jobseeker per program, and per company
CREATE UNIQUE INDEX IF NOT EXISTS uq_peso_endorsements_applicant_pending
  ON esmdd.peso_endorsements (applicant_id, lower(btrim(program))) WHERE status = 'pending' AND applicant_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_peso_endorsements_establishment_pending
  ON esmdd.peso_endorsements (establishment_id) WHERE status = 'pending' AND establishment_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_peso_endorsements_queue
  ON esmdd.peso_endorsements (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_peso_endorsements_place
  ON esmdd.peso_endorsements (core.normalize_place(municipality), created_at DESC);

-- Stamps the town and the endorser; keeps review fields with Provincial PESO and the rest with the endorser
CREATE OR REPLACE FUNCTION esmdd.guard_peso_endorsement()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_is_reviewer BOOLEAN := auth.uid() IS NULL OR core.has_role('provincial_peso', 'admin');
  v_place TEXT;
BEGIN
  NEW.updated_at := now();
  NEW.program := btrim(NEW.program);
  NEW.notes := nullif(btrim(NEW.notes), '');
  NEW.remarks := nullif(btrim(NEW.remarks), '');

  IF TG_OP = 'INSERT' THEN
    IF NOT v_is_reviewer THEN
      NEW.municipality := core.current_municipality_name();
      IF NEW.municipality IS NULL THEN
        RAISE EXCEPTION 'Your account has no municipality. Ask the admin to set it.' USING ERRCODE = '42501';
      END IF;
      NEW.endorsed_by := auth.uid();
      NEW.status := 'pending';
      NEW.remarks := NULL;
      NEW.reviewed_by := NULL;
      NEW.reviewed_at := NULL;
    END IF;

    -- The jobseeker or company must be in the endorsing town
    IF NEW.kind = 'applicant' THEN
      SELECT applicants.applicant_municipality(a.address) INTO v_place
      FROM applicants.applicants a WHERE a.id = NEW.applicant_id;
    ELSE
      SELECT e.city_municipality INTO v_place
      FROM employers.establishments e WHERE e.id = NEW.establishment_id;
    END IF;
    IF NEW.municipality IS NULL THEN
      NEW.municipality := coalesce(v_place, 'Unknown');
    END IF;
    IF NOT v_is_reviewer AND core.normalize_place(v_place) IS DISTINCT FROM core.current_municipality() THEN
      RAISE EXCEPTION 'You can only endorse jobseekers and companies in your municipality.' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  -- UPDATE: the target and the town never change
  NEW.kind := OLD.kind;
  NEW.applicant_id := OLD.applicant_id;
  NEW.establishment_id := OLD.establishment_id;
  NEW.municipality := OLD.municipality;
  NEW.endorsed_by := OLD.endorsed_by;
  NEW.created_at := OLD.created_at;

  IF NOT v_is_reviewer THEN
    -- The endorser may fix the program / notes while it waits; the review stays with Provincial PESO
    NEW.status := OLD.status;
    NEW.remarks := OLD.remarks;
    NEW.reviewed_by := OLD.reviewed_by;
    NEW.reviewed_at := OLD.reviewed_at;
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status = 'pending' THEN
      NEW.reviewed_by := NULL;
      NEW.reviewed_at := NULL;
    ELSE
      NEW.reviewed_by := auth.uid();
      NEW.reviewed_at := now();
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION esmdd.guard_peso_endorsement() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_peso_endorsements_guard ON esmdd.peso_endorsements;
CREATE TRIGGER trg_peso_endorsements_guard
BEFORE INSERT OR UPDATE ON esmdd.peso_endorsements
FOR EACH ROW EXECUTE FUNCTION esmdd.guard_peso_endorsement();

-- Who / what an endorsement is about, for notification text ("DELA CRUZ, Juan" / "ABC Trading")
CREATE OR REPLACE FUNCTION esmdd.peso_endorsement_subject(p_row esmdd.peso_endorsements)
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN p_row.kind = 'applicant' THEN (
      SELECT concat_ws(', ', nullif(upper(btrim(a.surname)), ''), nullif(btrim(a.first_name), ''))
      FROM applicants.applicants a WHERE a.id = p_row.applicant_id
    )
    ELSE (SELECT e.business_name FROM employers.establishments e WHERE e.id = p_row.establishment_id)
  END;
$$;
REVOKE ALL ON FUNCTION esmdd.peso_endorsement_subject(esmdd.peso_endorsements) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION esmdd.notify_peso_endorsement()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_subject TEXT := coalesce(esmdd.peso_endorsement_subject(NEW), 'A record');
  v_staff UUID;
BEGIN
  IF TG_OP = 'INSERT' THEN
    FOR v_staff IN SELECT p.id FROM core.profiles p WHERE p.role::TEXT = 'provincial_peso' LOOP
      PERFORM system.notify(
        v_staff,
        'referral_update',
        'New endorsement',
        CASE WHEN NEW.kind = 'applicant'
          THEN format('%s PESO endorsed %s to %s.', NEW.municipality, v_subject, NEW.program)
          ELSE format('%s PESO endorsed %s for verification.', NEW.municipality, v_subject)
        END
      );
    END LOOP;
    RETURN NULL;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('accepted', 'returned') THEN
    PERFORM system.notify(
      NEW.endorsed_by,
      'referral_update',
      CASE WHEN NEW.status = 'accepted' THEN 'Endorsement accepted' ELSE 'Endorsement returned' END,
      format(
        'Provincial PESO %s your endorsement of %s%s.',
        CASE WHEN NEW.status = 'accepted' THEN 'accepted' ELSE 'returned' END,
        v_subject,
        CASE WHEN NEW.kind = 'applicant' THEN ' to ' || NEW.program ELSE '' END
      )
        || CASE WHEN NEW.status = 'returned' AND NEW.remarks IS NOT NULL THEN ' Remarks: ' || NEW.remarks ELSE '' END
    );
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION esmdd.notify_peso_endorsement() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_peso_endorsements_notify ON esmdd.peso_endorsements;
CREATE TRIGGER trg_peso_endorsements_notify
AFTER INSERT OR UPDATE OF status ON esmdd.peso_endorsements
FOR EACH ROW EXECUTE FUNCTION esmdd.notify_peso_endorsement();

-- RLS
ALTER TABLE esmdd.peso_endorsements ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON esmdd.peso_endorsements FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON esmdd.peso_endorsements TO authenticated;
GRANT ALL ON esmdd.peso_endorsements TO service_role;

DROP POLICY IF EXISTS provincial_peso_all ON esmdd.peso_endorsements;
CREATE POLICY provincial_peso_all ON esmdd.peso_endorsements
FOR ALL TO authenticated
USING ((SELECT core.has_role('provincial_peso', 'admin')))
WITH CHECK ((SELECT core.has_role('provincial_peso', 'admin')));

DROP POLICY IF EXISTS municipal_peso_select ON esmdd.peso_endorsements;
CREATE POLICY municipal_peso_select ON esmdd.peso_endorsements
FOR SELECT TO authenticated
USING (
  (SELECT core.has_role('municipal_peso'))
  AND core.normalize_place(municipality) = (SELECT core.current_municipality())
);

-- The trigger stamps the town and checks the target is in it
DROP POLICY IF EXISTS municipal_peso_insert ON esmdd.peso_endorsements;
CREATE POLICY municipal_peso_insert ON esmdd.peso_endorsements
FOR INSERT TO authenticated
WITH CHECK ((SELECT core.has_role('municipal_peso')));

DROP POLICY IF EXISTS municipal_peso_update ON esmdd.peso_endorsements;
CREATE POLICY municipal_peso_update ON esmdd.peso_endorsements
FOR UPDATE TO authenticated
USING (
  (SELECT core.has_role('municipal_peso'))
  AND status = 'pending'
  AND core.normalize_place(municipality) = (SELECT core.current_municipality())
)
WITH CHECK (
  (SELECT core.has_role('municipal_peso'))
  AND core.normalize_place(municipality) = (SELECT core.current_municipality())
);

-- Withdraw while it waits
DROP POLICY IF EXISTS municipal_peso_delete ON esmdd.peso_endorsements;
CREATE POLICY municipal_peso_delete ON esmdd.peso_endorsements
FOR DELETE TO authenticated
USING (
  (SELECT core.has_role('municipal_peso'))
  AND status = 'pending'
  AND core.normalize_place(municipality) = (SELECT core.current_municipality())
);

-- Walk-ins encoded by Municipal PESO: each referred program becomes an endorsement (Provincial PESO's own
-- entries keep going straight into the program tables through applicantEntryService.processReferrals).
CREATE OR REPLACE FUNCTION esmdd.endorse_referred_programs()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_program TEXT;
BEGIN
  IF NOT core.has_role('municipal_peso') OR NEW.referred_programs IS NULL THEN
    RETURN NULL;
  END IF;

  FOR v_program IN
    SELECT DISTINCT btrim(p) FROM unnest(NEW.referred_programs) p
    WHERE nullif(btrim(p), '') IS NOT NULL
      AND (TG_OP = 'INSERT' OR NOT (btrim(p) = ANY (coalesce(OLD.referred_programs, ARRAY[]::TEXT[]))))
  LOOP
    INSERT INTO esmdd.peso_endorsements (kind, program, applicant_id, municipality)
    SELECT 'applicant', left(v_program, 60), NEW.id, ''
    WHERE NOT EXISTS (
      SELECT 1 FROM esmdd.peso_endorsements x
      WHERE x.applicant_id = NEW.id AND x.status = 'pending' AND lower(x.program) = lower(left(v_program, 60))
    );
  END LOOP;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION esmdd.endorse_referred_programs() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_applicants_endorse_referrals ON applicants.applicants;
CREATE TRIGGER trg_applicants_endorse_referrals
AFTER INSERT OR UPDATE OF referred_programs ON applicants.applicants
FOR EACH ROW EXECUTE FUNCTION esmdd.endorse_referred_programs();

-- A company Form 2 encoded by Municipal PESO is endorsed for verification
CREATE OR REPLACE FUNCTION esmdd.endorse_encoded_establishment()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF core.has_role('municipal_peso') AND NEW.status = 'Pending' THEN
    INSERT INTO esmdd.peso_endorsements (kind, program, establishment_id, municipality)
    SELECT 'establishment', 'Verification', NEW.id, ''
    WHERE NOT EXISTS (
      SELECT 1 FROM esmdd.peso_endorsements x WHERE x.establishment_id = NEW.id AND x.status = 'pending'
    );
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION esmdd.endorse_encoded_establishment() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_establishments_endorse ON employers.establishments;
CREATE TRIGGER trg_establishments_endorse
AFTER INSERT ON employers.establishments
FOR EACH ROW EXECUTE FUNCTION esmdd.endorse_encoded_establishment();

-- Accepting a company endorsement verifies the company
CREATE OR REPLACE FUNCTION esmdd.apply_peso_endorsement()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.kind = 'establishment' AND NEW.status = 'accepted' AND OLD.status IS DISTINCT FROM 'accepted' THEN
    UPDATE employers.establishments SET status = 'Verified'
    WHERE id = NEW.establishment_id AND status <> 'Verified';
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION esmdd.apply_peso_endorsement() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_peso_endorsements_apply ON esmdd.peso_endorsements;
CREATE TRIGGER trg_peso_endorsements_apply
AFTER UPDATE OF status ON esmdd.peso_endorsements
FOR EACH ROW EXECUTE FUNCTION esmdd.apply_peso_endorsement();

-- Verifying or rejecting the company elsewhere (Registered Companies, Job Fair) closes its endorsement
CREATE OR REPLACE FUNCTION esmdd.close_establishment_endorsement()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('Verified', 'Rejected') THEN
    UPDATE esmdd.peso_endorsements
    SET status = CASE WHEN NEW.status = 'Verified' THEN 'accepted' ELSE 'returned' END,
        remarks = CASE WHEN NEW.status = 'Verified' THEN remarks
                       ELSE coalesce(nullif(btrim(NEW.remarks), ''), 'The company was rejected.') END
    WHERE establishment_id = NEW.id AND status = 'pending';
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION esmdd.close_establishment_endorsement() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_establishments_close_endorsement ON employers.establishments;
CREATE TRIGGER trg_establishments_close_endorsement
AFTER UPDATE OF status ON employers.establishments
FOR EACH ROW EXECUTE FUNCTION esmdd.close_establishment_endorsement();

-- The queue with names attached (PostgREST cannot embed across schemas). Rows follow the caller's RLS,
-- so Provincial PESO sees every town and Municipal PESO its own.
CREATE OR REPLACE FUNCTION esmdd.peso_endorsements_list(
  p_status TEXT DEFAULT 'ALL',
  p_kind TEXT DEFAULT 'ALL',
  p_municipality TEXT DEFAULT 'ALL',
  p_search TEXT DEFAULT NULL
)
RETURNS TABLE (
  id UUID,
  kind TEXT,
  program TEXT,
  applicant_id UUID,
  establishment_id UUID,
  subject_name TEXT,
  subject_detail TEXT,
  municipality TEXT,
  notes TEXT,
  status TEXT,
  remarks TEXT,
  endorsed_by_name TEXT,
  reviewed_by_name TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT e.id, e.kind, e.program, e.applicant_id, e.establishment_id,
         coalesce(s.name, 'Removed record'),
         s.detail,
         e.municipality, e.notes, e.status, e.remarks,
         nullif(concat_ws(' ', eb.firstname, eb.lastname), ''),
         nullif(concat_ws(' ', rb.firstname, rb.lastname), ''),
         e.reviewed_at, e.created_at
  FROM esmdd.peso_endorsements e
  CROSS JOIN LATERAL (
    SELECT
      CASE WHEN e.kind = 'applicant'
        THEN (SELECT concat_ws(', ', nullif(upper(btrim(a.surname)), ''),
                       concat_ws(' ', nullif(btrim(a.first_name), ''), nullif(btrim(a.suffix), '')))
              FROM applicants.applicants a WHERE a.id = e.applicant_id)
        ELSE (SELECT est.business_name FROM employers.establishments est WHERE est.id = e.establishment_id)
      END AS name,
      CASE WHEN e.kind = 'applicant'
        THEN (SELECT concat_ws(' · ', nullif(a.address ->> 'barangay', ''), nullif(a.employment_status, ''))
              FROM applicants.applicants a WHERE a.id = e.applicant_id)
        ELSE (SELECT concat_ws(' · ', nullif(est.industry_line, ''), nullif(est.tin, ''))
              FROM employers.establishments est WHERE est.id = e.establishment_id)
      END AS detail
  ) s
  LEFT JOIN core.profiles eb ON eb.id = e.endorsed_by
  LEFT JOIN core.profiles rb ON rb.id = e.reviewed_by
  WHERE (coalesce(p_status, 'ALL') = 'ALL' OR e.status = p_status)
    AND (coalesce(p_kind, 'ALL') = 'ALL' OR e.kind = p_kind)
    AND (coalesce(p_municipality, 'ALL') = 'ALL'
         OR core.normalize_place(e.municipality) = core.normalize_place(p_municipality))
    AND (
      nullif(btrim(coalesce(p_search, '')), '') IS NULL
      OR concat_ws(' ', s.name, s.detail, e.program, e.municipality, e.notes) ILIKE '%' || btrim(p_search) || '%'
    )
  ORDER BY (e.status = 'pending') DESC, e.created_at DESC;
$$;
REVOKE ALL ON FUNCTION esmdd.peso_endorsements_list(TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION esmdd.peso_endorsements_list(TEXT, TEXT, TEXT, TEXT) TO authenticated;


-- ─── 6. Municipal PESO dashboard ────────────────────────────────────────────

CREATE OR REPLACE FUNCTION esmdd.municipal_peso_dashboard()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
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
  WHERE core.normalize_place(applicants.applicant_municipality(a.address)) = v_place;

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
    'verified', count(*) FILTER (WHERE e.status = 'Verified'),
    'pending', count(*) FILTER (WHERE e.status = 'Pending'),
    'total', count(*)
  )
  INTO v_companies
  FROM employers.establishments e
  WHERE core.normalize_place(e.city_municipality) = v_place;

  SELECT jsonb_build_object(
    'pending', count(*) FILTER (WHERE x.status = 'pending'),
    'accepted', count(*) FILTER (WHERE x.status = 'accepted'),
    'returned', count(*) FILTER (WHERE x.status = 'returned')
  )
  INTO v_endorsements
  FROM esmdd.peso_endorsements x
  WHERE core.normalize_place(x.municipality) = v_place;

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
$$;
REVOKE ALL ON FUNCTION esmdd.municipal_peso_dashboard() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION esmdd.municipal_peso_dashboard() TO authenticated;

COMMIT;
