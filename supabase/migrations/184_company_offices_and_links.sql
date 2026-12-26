-- ════════════════════════════════════════════════════════════════════════════
-- 184 · Companies per office, and company registration links
-- ════════════════════════════════════════════════════════════════════════════
-- Provincial PESO sees every company, by municipality. A company belongs to the municipality on its Form 2,
-- however it was registered (a link, its own sign-up, entered by Provincial PESO), and follows it when the town
-- is corrected. A Municipal PESO sees those, plus the companies registered through its own link or entered by it
-- (until now it read every company in the province).
--
--   employers.establishment_offices      which Municipal PESOs have a company in their list, and how it got there
--   employers.company_links              links an office shares so companies can register
--   employers.company_link_submissions   NSRP Form 2 sent through a link without an account, until reviewed
--
--   Resource (Municipal PESO)            | access
--   -------------------------------------|----------------------------------------------------------------
--   establishments                       | its companies, plus the employers of its own job fairs / activities
--   companies, members, requirements     | accounts of its companies
--   review_company_verification, …       | its companies (each office approves its own; Provincial PESO any)
--   job_vacancies insert/update/delete   | vacancies of the companies above (was: companies located in its town)
--   job_vacancies select, vacancy reports| unchanged: vacancies are central
--
-- A company entered by a Municipal PESO is Verified right away: the office that entered it is the one that
-- checks it. The same company at two offices is one record in both lists (same TIN, or same name and town).
--
-- A company that opens a link either sends its Form 2 without an account (held for review) or signs up: the
-- link's token travels in the sign-up metadata and the company's Form 2 joins that office's list when filed.
--
-- The public side goes through the Edge Function `registration-link` (service role), like 170.
-- Depends on 074/075, 079/080, 125, 148, 156, 159, 160, 170, 180. Safe to re-run. Then `npm run types:gen`.
-- ════════════════════════════════════════════════════════════════════════════

BEGIN;

-- ─── 1. Whose list a company is in ─────────────────────────────────────────────

-- The company's town, normalized once: a plain column comparison can use its index under RLS, a function can't
ALTER TABLE employers.establishments
  ADD COLUMN IF NOT EXISTS town_key TEXT GENERATED ALWAYS AS (core.normalize_place(city_municipality)) STORED;
CREATE INDEX IF NOT EXISTS idx_establishments_town_key ON employers.establishments (town_key, created_at DESC);

CREATE TABLE IF NOT EXISTS employers.establishment_offices (
  -- The Municipal PESO's town, normalized (core.normalize_place). Provincial PESO needs no row: it sees all.
  office_key       TEXT NOT NULL,
  establishment_id UUID NOT NULL REFERENCES employers.establishments (id) ON DELETE CASCADE,
  -- 'town': its Form 2 is in this town; 'encoded': the office typed it in; 'link': came through its link;
  -- 'shared': already registered elsewhere
  added_via        TEXT NOT NULL,
  added_by         UUID REFERENCES core.profiles (id) ON DELETE SET NULL,
  added_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (office_key, establishment_id)
);

-- Outside CREATE TABLE, so a re-run over an earlier version of this file updates it
ALTER TABLE employers.establishment_offices DROP CONSTRAINT IF EXISTS establishment_offices_added_via_check;
ALTER TABLE employers.establishment_offices ADD CONSTRAINT establishment_offices_added_via_check
  CHECK (added_via IN ('town', 'encoded', 'link', 'shared'));

COMMENT ON TABLE employers.establishment_offices IS
  'The companies in each Municipal PESO''s list (184). Written only by triggers and SECURITY DEFINER functions.';

CREATE INDEX IF NOT EXISTS idx_establishment_offices_establishment ON employers.establishment_offices (establishment_id);
CREATE INDEX IF NOT EXISTS idx_establishment_offices_added_by ON employers.establishment_offices (added_by);

ALTER TABLE employers.establishment_offices ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS office_select ON employers.establishment_offices;
CREATE POLICY office_select ON employers.establishment_offices
FOR SELECT TO authenticated
USING (
  ( SELECT core.has_role('provincial_peso', 'admin') )
  OR office_key = ( SELECT core.current_municipality() )
);

REVOKE ALL ON employers.establishment_offices FROM PUBLIC, anon, authenticated;
GRANT SELECT ON employers.establishment_offices TO authenticated;

-- Companies Municipal PESO accounts already entered
INSERT INTO employers.establishment_offices (office_key, establishment_id, added_via, added_by, added_at)
SELECT core.normalize_place(p.geographic), e.id, 'encoded', p.id, e.created_at
FROM employers.establishments e
JOIN core.profiles p ON p.id = e.created_by
WHERE p.role::TEXT = 'municipal_peso'
  AND core.normalize_place(p.geographic) IS NOT NULL
ON CONFLICT DO NOTHING;

-- The town office a Form 2 address belongs to. Other provinces have towns of the same name (San Francisco,
-- Rosario, …), so a company located in another province belongs to none; a blank province counts as this one.
CREATE OR REPLACE FUNCTION employers.home_office_key(p_town_key TEXT, p_province TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT CASE
    WHEN coalesce(btrim(p_province), '') = '' OR p_province ILIKE '%agusan%' OR lower(btrim(p_province)) = 'ads'
    THEN p_town_key
  END;
$$;
REVOKE ALL ON FUNCTION employers.home_office_key(TEXT, TEXT) FROM PUBLIC, anon, authenticated;

-- Every company already registered joins its town's list
INSERT INTO employers.establishment_offices (office_key, establishment_id, added_via, added_at)
SELECT employers.home_office_key(e.town_key, e.province), e.id, 'town', e.created_at
FROM employers.establishments e
WHERE employers.home_office_key(e.town_key, e.province) IS NOT NULL
ON CONFLICT DO NOTHING;

-- The caller's companies (Municipal PESO; empty for everyone else)
CREATE OR REPLACE FUNCTION employers.my_office_establishment_ids()
RETURNS SETOF UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT o.establishment_id
  FROM employers.establishment_offices o
  WHERE o.office_key = ( SELECT core.current_municipality() );
$$;

-- … plus the employers taking part in its own job fairs and recruitment activities, so those pages still work.
-- SECURITY DEFINER: reading those tables under RLS from an establishments policy would recurse.
CREATE OR REPLACE FUNCTION employers.my_readable_establishment_ids()
RETURNS SETOF UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT o.establishment_id
  FROM employers.establishment_offices o
  WHERE o.office_key = ( SELECT core.current_municipality() )
  UNION
  SELECT p.establishment_id
  FROM esmdd.job_fairs f
  JOIN esmdd.job_fair_participants p ON p.job_fair_id = f.id
  WHERE core.normalize_place(f.municipality) = ( SELECT core.current_municipality() )
  UNION
  SELECT a.establishment_id
  FROM esmdd.recruitment_activities a
  WHERE core.normalize_place(a.office_municipality) = ( SELECT core.current_municipality() );
$$;

-- Accounts of the caller's companies
CREATE OR REPLACE FUNCTION employers.my_office_company_ids()
RETURNS SETOF UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT e.company_id
  FROM employers.establishment_offices o
  JOIN employers.establishments e ON e.id = o.establishment_id
  WHERE o.office_key = ( SELECT core.current_municipality() )
    AND e.company_id IS NOT NULL;
$$;

CREATE OR REPLACE FUNCTION employers.company_in_my_office(p_company_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM employers.establishments e
    JOIN employers.establishment_offices o ON o.establishment_id = e.id
    WHERE e.company_id = p_company_id
      AND o.office_key = core.current_municipality()
  );
$$;

CREATE OR REPLACE FUNCTION employers.establishment_in_my_office(p_establishment_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM employers.establishment_offices o
    WHERE o.establishment_id = p_establishment_id
      AND o.office_key = core.current_municipality()
  );
$$;

REVOKE ALL ON FUNCTION employers.my_office_establishment_ids() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION employers.my_readable_establishment_ids() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION employers.my_office_company_ids() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION employers.company_in_my_office(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION employers.establishment_in_my_office(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION employers.my_office_establishment_ids() TO authenticated;
GRANT EXECUTE ON FUNCTION employers.my_readable_establishment_ids() TO authenticated;
GRANT EXECUTE ON FUNCTION employers.my_office_company_ids() TO authenticated;
GRANT EXECUTE ON FUNCTION employers.company_in_my_office(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION employers.establishment_in_my_office(UUID) TO authenticated;


-- ─── 2. Policies ───────────────────────────────────────────────────────────────

DROP POLICY IF EXISTS oversight_select ON employers.establishments;
DROP POLICY IF EXISTS dole_select ON employers.establishments;
CREATE POLICY dole_select ON employers.establishments
FOR SELECT TO authenticated
USING (( SELECT core.has_role('dole') ));

-- created_by: the row an INSERT … RETURNING gives back, before the trigger below adds it to the list
DROP POLICY IF EXISTS municipal_peso_select ON employers.establishments;
CREATE POLICY municipal_peso_select ON employers.establishments
FOR SELECT TO authenticated
USING (
  ( SELECT core.has_role('municipal_peso') )
  AND (
    created_by = ( SELECT auth.uid() )
    OR id IN ( SELECT employers.my_readable_establishment_ids() )
  )
);

-- Any company that comes to the office, from any town; the account only needs its own town
DROP POLICY IF EXISTS municipal_peso_insert ON employers.establishments;
CREATE POLICY municipal_peso_insert ON employers.establishments
FOR INSERT TO authenticated
WITH CHECK (( SELECT core.has_role('municipal_peso') ) AND ( SELECT core.current_municipality() ) IS NOT NULL);

DROP POLICY IF EXISTS municipal_peso_update ON employers.establishments;
CREATE POLICY municipal_peso_update ON employers.establishments
FOR UPDATE TO authenticated
USING (( SELECT core.has_role('municipal_peso') ) AND id IN ( SELECT employers.my_readable_establishment_ids() ))
WITH CHECK (( SELECT core.has_role('municipal_peso') ) AND id IN ( SELECT employers.my_readable_establishment_ids() ));

DROP POLICY IF EXISTS staff_select ON employers.companies;
CREATE POLICY staff_select ON employers.companies
FOR SELECT TO authenticated
USING (( SELECT core.has_role('provincial_peso', 'dole') ));
DROP POLICY IF EXISTS municipal_peso_select ON employers.companies;
CREATE POLICY municipal_peso_select ON employers.companies
FOR SELECT TO authenticated
USING (( SELECT core.has_role('municipal_peso') ) AND id IN ( SELECT employers.my_office_company_ids() ));

DROP POLICY IF EXISTS staff_select ON employers.company_members;
CREATE POLICY staff_select ON employers.company_members
FOR SELECT TO authenticated
USING (( SELECT core.has_role('provincial_peso', 'dole') ));
DROP POLICY IF EXISTS municipal_peso_select ON employers.company_members;
CREATE POLICY municipal_peso_select ON employers.company_members
FOR SELECT TO authenticated
USING (( SELECT core.has_role('municipal_peso') ) AND company_id IN ( SELECT employers.my_office_company_ids() ));

DROP POLICY IF EXISTS staff_select ON employers.employer_requirements;
CREATE POLICY staff_select ON employers.employer_requirements
FOR SELECT TO authenticated
USING (( SELECT core.has_role('provincial_peso', 'dole') ));
DROP POLICY IF EXISTS municipal_peso_select ON employers.employer_requirements;
CREATE POLICY municipal_peso_select ON employers.employer_requirements
FOR SELECT TO authenticated
USING (( SELECT core.has_role('municipal_peso') ) AND employer_id IN ( SELECT employers.my_office_company_ids() ));

DROP POLICY IF EXISTS staff_select ON employers.employer_requirement_files;
CREATE POLICY staff_select ON employers.employer_requirement_files
FOR SELECT TO authenticated
USING (( SELECT core.has_role('provincial_peso', 'dole') ));
DROP POLICY IF EXISTS municipal_peso_select ON employers.employer_requirement_files;
CREATE POLICY municipal_peso_select ON employers.employer_requirement_files
FOR SELECT TO authenticated
USING (
  ( SELECT core.has_role('municipal_peso') )
  AND employer_requirement_id IN (
    SELECT r.id FROM employers.employer_requirements r
    WHERE r.employer_id IN ( SELECT employers.my_office_company_ids() )
  )
);

-- Vacancies a Municipal PESO may post and edit (the job_vacancies policies of 125 call this by name)
CREATE OR REPLACE FUNCTION esmdd.vacancy_in_my_municipality(p_establishment_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p_establishment_id IN ( SELECT employers.my_readable_establishment_ids() );
$$;

-- Vacancy reports stay province-wide data (a Municipal PESO's is pinned to its town by report_town, which
-- also refuses anyone who isn't PESO staff), so they no longer read the employer's area under its RLS
ALTER FUNCTION esmdd.report_vacancy_base(DATE, DATE, TEXT) SECURITY DEFINER;


-- ─── 3. Review: each office its own companies ──────────────────────────────────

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

  IF NOT v_is_staff AND v_is_municipal THEN
    IF TG_OP = 'INSERT' THEN
      -- The office typed it in itself, so it needs no separate review
      NEW.company_id := NULL;
      NEW.source := 'peso_encoded';
      NEW.created_by := auth.uid();
      NEW.status := 'Verified';
      NEW.remarks := NULL;
      NEW.reviewed_by := auth.uid();
      NEW.reviewed_at := now();
      RETURN NEW;
    END IF;

    NEW.company_id := OLD.company_id;
    NEW.source := OLD.source;
    NEW.created_by := OLD.created_by;
    -- An employer that only joined its job fair is not its company to review
    IF NEW.status IS DISTINCT FROM OLD.status AND employers.establishment_in_my_office(OLD.id) THEN
      NEW.reviewed_by := CASE WHEN NEW.status = 'Pending' THEN NULL ELSE auth.uid() END;
      NEW.reviewed_at := CASE WHEN NEW.status = 'Pending' THEN NULL ELSE now() END;
    ELSE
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

-- Companies Municipal PESOs entered under the old rule, still waiting for Provincial PESO
UPDATE employers.establishments e
   SET status = 'Verified'
 WHERE e.status = 'Pending'
   AND e.source = 'peso_encoded'
   AND e.company_id IS NULL
   AND EXISTS (
     SELECT 1 FROM employers.establishment_offices o WHERE o.establishment_id = e.id AND o.added_via = 'encoded'
   );

CREATE OR REPLACE FUNCTION employers.guard_company_verification()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF auth.role() = 'service_role'
     OR session_user IN ('postgres', 'supabase_admin')
     OR core.has_role('admin', 'provincial_peso')
     OR (TG_OP = 'UPDATE' AND core.has_role('municipal_peso') AND employers.company_in_my_office(OLD.id)) THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.verification_status := 'pending';
  ELSE
    NEW.verification_status := OLD.verification_status;
  END IF;

  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION employers.guard_company_verification() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION employers.guard_employer_requirement()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL
     OR core.has_role('admin', 'provincial_peso')
     OR (TG_OP = 'UPDATE' AND core.has_role('municipal_peso') AND employers.company_in_my_office(OLD.employer_id)) THEN
    RETURN NEW;
  END IF;

  -- A (re)submission goes back to review and drops the old rejection reason
  NEW.status := 'pending';
  NEW.status_remarks := NULL;
  NEW.submitted_at := now();
  IF TG_OP = 'UPDATE' THEN
    NEW.employer_id := OLD.employer_id;
    NEW.requirement_id := OLD.requirement_id;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION employers.guard_employer_requirement() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION employers.review_employer_requirement(
  p_requirement_id INT,
  p_status public.status_type,
  p_remarks TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT (
    core.has_role('admin', 'provincial_peso')
    OR (core.has_role('municipal_peso') AND EXISTS (
      SELECT 1 FROM employers.employer_requirements r
      WHERE r.id = p_requirement_id AND employers.company_in_my_office(r.employer_id)
    ))
  ) THEN
    RAISE EXCEPTION 'Only the PESO office of this company can review its documents' USING ERRCODE = '42501';
  END IF;
  IF p_status NOT IN ('pending', 'approved', 'rejected') THEN
    RAISE EXCEPTION 'A document can only be pending, approved or rejected' USING ERRCODE = '22023';
  END IF;
  IF p_status = 'rejected' AND nullif(btrim(p_remarks), '') IS NULL THEN
    RAISE EXCEPTION 'Give the reason for rejecting the document' USING ERRCODE = '22023';
  END IF;

  UPDATE employers.employer_requirements
  SET status = p_status,
      status_remarks = CASE WHEN p_status = 'rejected' THEN btrim(p_remarks) END
  WHERE id = p_requirement_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Document not found' USING ERRCODE = 'P0002';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION employers.review_employer_requirement(INT, public.status_type, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION employers.review_employer_requirement(INT, public.status_type, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION employers.review_company_verification(
  p_company_id UUID,
  p_status public.status_type,
  p_remarks TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT (
    core.has_role('admin', 'provincial_peso')
    OR (core.has_role('municipal_peso') AND employers.company_in_my_office(p_company_id))
  ) THEN
    RAISE EXCEPTION 'Only the PESO office of this company can verify it' USING ERRCODE = '42501';
  END IF;
  IF p_status NOT IN ('pending', 'approved', 'rejected') THEN
    RAISE EXCEPTION 'A company can only be pending, approved or rejected' USING ERRCODE = '22023';
  END IF;
  IF p_status = 'rejected' AND nullif(btrim(p_remarks), '') IS NULL THEN
    RAISE EXCEPTION 'Give the reason for rejecting the company' USING ERRCODE = '22023';
  END IF;

  UPDATE employers.companies
  SET verification_status = p_status,
      verification_remarks = CASE WHEN p_status = 'rejected' THEN btrim(p_remarks) END
  WHERE id = p_company_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Company not found' USING ERRCODE = 'P0002';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION employers.review_company_verification(UUID, public.status_type, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION employers.review_company_verification(UUID, public.status_type, TEXT) TO authenticated;

-- Deleting an activity deletes the establishment typed in for it (043), but not a company registered on its
-- own (Companies page, a link) or that an office added to its list (belonging to a town is not enough)
CREATE OR REPLACE FUNCTION esmdd.recruitment_activities_delete_establishment()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  DELETE FROM employers.establishments e
  WHERE e.id = OLD.establishment_id
    AND e.company_id IS NULL
    AND e.created_at >= OLD.created_at - INTERVAL '5 minutes'
    AND NOT EXISTS (
      SELECT 1 FROM employers.establishment_offices o WHERE o.establishment_id = e.id AND o.added_via <> 'town'
    )
    AND NOT EXISTS (SELECT 1 FROM esmdd.recruitment_activities ra WHERE ra.establishment_id = e.id)
    AND NOT EXISTS (SELECT 1 FROM esmdd.job_fair_participants jfp WHERE jfp.establishment_id = e.id)
    AND NOT EXISTS (SELECT 1 FROM esmdd.job_vacancies jv WHERE jv.establishment_id = e.id);
  RETURN NULL;
END;
$$;


-- ─── 4. Already registered: one record, shared ─────────────────────────────────

CREATE INDEX IF NOT EXISTS idx_establishments_tin_digits
  ON employers.establishments (regexp_replace(tin, '\D', '', 'g'));
CREATE INDEX IF NOT EXISTS idx_establishments_name_key
  ON employers.establishments (lower(btrim(business_name)));

-- The same company: same TIN, or same name in the same town (unless both give a TIN and they differ).
-- same_town tells a branch (one TIN, several towns) from the same place. Name and place only, not a directory.
CREATE OR REPLACE FUNCTION employers.find_matching_establishments(p_tin TEXT, p_business_name TEXT, p_city TEXT)
RETURNS TABLE (
  id UUID,
  business_name TEXT,
  trade_name TEXT,
  city_municipality TEXT,
  province TEXT,
  same_town BOOLEAN,
  is_mine BOOLEAN
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH q AS (
    SELECT
      CASE WHEN length(regexp_replace(coalesce(p_tin, ''), '\D', '', 'g')) >= 9
           THEN regexp_replace(p_tin, '\D', '', 'g') END AS tin,
      nullif(lower(btrim(p_business_name)), '') AS name,
      core.normalize_place(p_city) AS town
  )
  SELECT e.id, e.business_name, e.trade_name, e.city_municipality, e.province,
         coalesce(e.town_key = q.town, false),
         ( SELECT core.has_role('provincial_peso', 'admin') ) OR employers.establishment_in_my_office(e.id)
  FROM q
  JOIN employers.establishments e
    ON regexp_replace(e.tin, '\D', '', 'g') = q.tin
    OR (
      lower(btrim(e.business_name)) = q.name
      AND e.town_key = q.town
      AND (q.tin IS NULL OR length(regexp_replace(coalesce(e.tin, ''), '\D', '', 'g')) < 9)
    )
  WHERE ( SELECT core.has_role('municipal_peso', 'provincial_peso', 'admin') )
  ORDER BY 6 DESC, 7 DESC, e.company_id IS NULL, e.created_at
  LIMIT 5;
$$;
REVOKE ALL ON FUNCTION employers.find_matching_establishments(TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION employers.find_matching_establishments(TEXT, TEXT, TEXT) TO authenticated;

-- Adds an already registered company to the caller's list. The details typed in must match the record, so an
-- office can't add companies it knows nothing about.
CREATE OR REPLACE FUNCTION employers.share_matching_establishment(
  p_establishment_id UUID, p_tin TEXT, p_business_name TEXT, p_city TEXT
)
RETURNS UUID
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM employers.find_matching_establishments(p_tin, p_business_name, p_city) m
    WHERE m.id = p_establishment_id
  ) THEN
    RAISE EXCEPTION 'That company does not match the details given.' USING ERRCODE = '42501';
  END IF;

  IF core.has_role('municipal_peso') THEN
    IF core.current_municipality() IS NULL THEN
      RAISE EXCEPTION 'Your account has no municipality. Ask the admin to set your City / Municipality.' USING ERRCODE = '42501';
    END IF;
    INSERT INTO employers.establishment_offices (office_key, establishment_id, added_via, added_by)
    VALUES (core.current_municipality(), p_establishment_id, 'shared', auth.uid())
    ON CONFLICT (office_key, establishment_id) DO UPDATE
      SET added_via = excluded.added_via, added_by = excluded.added_by, added_at = excluded.added_at
      WHERE establishment_offices.added_via = 'town';
  END IF;
  RETURN p_establishment_id;
END;
$$;
REVOKE ALL ON FUNCTION employers.share_matching_establishment(UUID, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION employers.share_matching_establishment(UUID, TEXT, TEXT, TEXT) TO authenticated;


-- ─── 5. Company links ──────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS employers.company_links (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  -- 128-bit random code in the URL (/register-company/<token>)
  token            TEXT NOT NULL UNIQUE DEFAULT replace(gen_random_uuid()::TEXT, '-', ''),
  label            TEXT NOT NULL CHECK (char_length(trim(label)) BETWEEN 1 AND 120),
  -- '#provincial' or the normalized town; set from the creating account (trigger), never by the client
  office_key       TEXT NOT NULL DEFAULT '',
  office_name      TEXT NOT NULL DEFAULT '',
  closes_at        TIMESTAMPTZ,
  is_active        BOOLEAN NOT NULL DEFAULT TRUE,
  submission_count INTEGER NOT NULL DEFAULT 0,
  pending_count    INTEGER NOT NULL DEFAULT 0,
  -- Companies that signed up for an account through the link and filed their Form 2
  account_count    INTEGER NOT NULL DEFAULT 0,
  created_by       UUID REFERENCES core.profiles (id) ON DELETE SET NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE employers.company_links IS 'Links a PESO office shares so companies can register (184).';

CREATE INDEX IF NOT EXISTS idx_company_links_office_created ON employers.company_links (office_key, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_company_links_created_by ON employers.company_links (created_by);

CREATE OR REPLACE FUNCTION employers.stamp_company_link()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_office TEXT := core.current_office_key();
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF auth.uid() IS NOT NULL THEN
      IF v_office IS NULL THEN
        RAISE EXCEPTION 'Only a PESO office can create company links' USING ERRCODE = '42501';
      END IF;
      NEW.office_key := v_office;
      NEW.office_name := CASE WHEN v_office = '#provincial' THEN 'Provincial PESO'
                              ELSE COALESCE(core.current_municipality_name(), v_office) END;
      NEW.created_by := auth.uid();
    END IF;
    NEW.token := replace(gen_random_uuid()::TEXT, '-', '');
    NEW.submission_count := 0;
    NEW.pending_count := 0;
    NEW.account_count := 0;
  ELSE
    NEW.token := OLD.token;
    NEW.office_key := OLD.office_key;
    NEW.office_name := OLD.office_name;
    NEW.created_by := OLD.created_by;
    NEW.created_at := OLD.created_at;
    NEW.updated_at := now();
  END IF;
  NEW.label := trim(NEW.label);
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION employers.stamp_company_link() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_company_links_stamp ON employers.company_links;
CREATE TRIGGER trg_company_links_stamp
BEFORE INSERT OR UPDATE ON employers.company_links
FOR EACH ROW EXECUTE FUNCTION employers.stamp_company_link();

CREATE TABLE IF NOT EXISTS employers.company_link_submissions (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  link_id             UUID NOT NULL REFERENCES employers.company_links (id) ON DELETE CASCADE,
  -- Copied from the link so the policies need no join
  office_key          TEXT NOT NULL,
  -- NSRP Form 2 columns of employers.establishments
  payload             JSONB NOT NULL,
  -- Columns for the review list, without reading the payload
  business_name       TEXT NOT NULL,
  trade_name          TEXT,
  tin                 TEXT,
  city_municipality   TEXT NOT NULL,
  contact_person_name TEXT,
  contact_number      TEXT,
  search_text         TEXT GENERATED ALWAYS AS (
                        lower(coalesce(business_name, '') || ' ' || coalesce(trade_name, '') || ' ' || coalesce(tin, ''))
                      ) STORED,
  status              TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  establishment_id    UUID REFERENCES employers.establishments (id) ON DELETE SET NULL,
  privacy_consent_at  TIMESTAMPTZ NOT NULL,
  submitted_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_by         UUID REFERENCES core.profiles (id) ON DELETE SET NULL,
  reviewed_at         TIMESTAMPTZ
);

COMMENT ON TABLE employers.company_link_submissions IS
  'NSRP Form 2 sent through a company link without an account, held until the office accepts or rejects it (184).';

CREATE INDEX IF NOT EXISTS idx_company_link_submissions_office_status
  ON employers.company_link_submissions (office_key, status, submitted_at DESC);
CREATE INDEX IF NOT EXISTS idx_company_link_submissions_link
  ON employers.company_link_submissions (link_id, submitted_at DESC);
CREATE INDEX IF NOT EXISTS idx_company_link_submissions_establishment
  ON employers.company_link_submissions (establishment_id);
CREATE INDEX IF NOT EXISTS idx_company_link_submissions_reviewed_by
  ON employers.company_link_submissions (reviewed_by);
CREATE INDEX IF NOT EXISTS idx_company_link_submissions_search_trgm
  ON employers.company_link_submissions USING gin (search_text extensions.gin_trgm_ops);
-- One form per company waiting at an office
CREATE UNIQUE INDEX IF NOT EXISTS uq_company_link_submissions_pending
  ON employers.company_link_submissions (office_key, lower(business_name), lower(city_municipality))
  WHERE status = 'pending';

-- pending → accepted / rejected, and a rejection can be undone; an accepted form stays accepted
CREATE OR REPLACE FUNCTION employers.stamp_company_submission_review()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NOT ((OLD.status = 'pending' AND NEW.status IN ('accepted', 'rejected'))
            OR (OLD.status = 'rejected' AND NEW.status = 'pending')) THEN
      RAISE EXCEPTION 'This form was already %', OLD.status USING ERRCODE = '22023';
    END IF;
    IF NEW.status = 'accepted' AND NEW.establishment_id IS NULL THEN
      RAISE EXCEPTION 'An accepted form needs its company record' USING ERRCODE = '22023';
    END IF;
    NEW.reviewed_by := CASE WHEN NEW.status = 'pending' THEN NULL ELSE auth.uid() END;
    NEW.reviewed_at := CASE WHEN NEW.status = 'pending' THEN NULL ELSE now() END;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION employers.stamp_company_submission_review() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_company_link_submissions_review ON employers.company_link_submissions;
CREATE TRIGGER trg_company_link_submissions_review
BEFORE UPDATE ON employers.company_link_submissions
FOR EACH ROW EXECUTE FUNCTION employers.stamp_company_submission_review();

CREATE OR REPLACE FUNCTION employers.count_company_submissions()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE employers.company_links
       SET submission_count = submission_count + 1,
           pending_count = pending_count + CASE WHEN NEW.status = 'pending' THEN 1 ELSE 0 END
     WHERE id = NEW.link_id;
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    UPDATE employers.company_links
       SET pending_count = greatest(0, pending_count
             + CASE WHEN NEW.status = 'pending' THEN 1 ELSE 0 END
             - CASE WHEN OLD.status = 'pending' THEN 1 ELSE 0 END)
     WHERE id = NEW.link_id;
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION employers.count_company_submissions() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_company_link_submissions_count ON employers.company_link_submissions;
CREATE TRIGGER trg_company_link_submissions_count
AFTER INSERT OR UPDATE OF status ON employers.company_link_submissions
FOR EACH ROW EXECUTE FUNCTION employers.count_company_submissions();

ALTER TABLE employers.company_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE employers.company_link_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS office_select ON employers.company_links;
CREATE POLICY office_select ON employers.company_links
FOR SELECT TO authenticated
USING (office_key = ( SELECT core.current_office_key() ));
DROP POLICY IF EXISTS office_insert ON employers.company_links;
CREATE POLICY office_insert ON employers.company_links
FOR INSERT TO authenticated
WITH CHECK (office_key = ( SELECT core.current_office_key() ));
DROP POLICY IF EXISTS office_update ON employers.company_links;
CREATE POLICY office_update ON employers.company_links
FOR UPDATE TO authenticated
USING (office_key = ( SELECT core.current_office_key() ))
WITH CHECK (office_key = ( SELECT core.current_office_key() ));

DROP POLICY IF EXISTS office_select ON employers.company_link_submissions;
CREATE POLICY office_select ON employers.company_link_submissions
FOR SELECT TO authenticated
USING (office_key = ( SELECT core.current_office_key() ));
DROP POLICY IF EXISTS office_update ON employers.company_link_submissions;
CREATE POLICY office_update ON employers.company_link_submissions
FOR UPDATE TO authenticated
USING (office_key = ( SELECT core.current_office_key() ))
WITH CHECK (office_key = ( SELECT core.current_office_key() ));

REVOKE ALL ON employers.company_links FROM PUBLIC, anon, authenticated;
GRANT SELECT ON employers.company_links TO authenticated;
GRANT INSERT (label, closes_at, is_active) ON employers.company_links TO authenticated;
GRANT UPDATE (label, closes_at, is_active) ON employers.company_links TO authenticated;
-- Accepting goes through accept_company_submission; the office itself only rejects or reopens
REVOKE ALL ON employers.company_link_submissions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON employers.company_link_submissions TO authenticated;
GRANT UPDATE (status) ON employers.company_link_submissions TO authenticated;

-- Accepts a form: into the existing record given (one of its matches), or as a new company
CREATE OR REPLACE FUNCTION employers.accept_company_submission(p_submission_id UUID, p_establishment_id UUID DEFAULT NULL)
RETURNS UUID
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_office TEXT := core.current_office_key();
  v_sub    employers.company_link_submissions%ROWTYPE;
  v_form   employers.establishments;
  v_id     UUID := p_establishment_id;
BEGIN
  SELECT * INTO v_sub FROM employers.company_link_submissions s
  WHERE s.id = p_submission_id AND s.office_key = v_office
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Form not found' USING ERRCODE = 'P0002';
  END IF;
  IF v_sub.status <> 'pending' THEN
    RAISE EXCEPTION 'This form was already %', v_sub.status USING ERRCODE = '22023';
  END IF;

  IF v_id IS NOT NULL THEN
    PERFORM employers.share_matching_establishment(v_id, v_sub.tin, v_sub.business_name, v_sub.city_municipality);
  ELSE
    IF EXISTS (
      SELECT 1 FROM employers.find_matching_establishments(v_sub.tin, v_sub.business_name, v_sub.city_municipality) m
      WHERE m.same_town
    ) THEN
      RAISE EXCEPTION 'This company is already registered. Use the existing record.' USING ERRCODE = '23505';
    END IF;

    v_form := jsonb_populate_record(NULL::employers.establishments, v_sub.payload);
    INSERT INTO employers.establishments (
      business_name, trade_name, acronym, tin, employer_category, public_employer_type, private_employer_type,
      is_main_office, total_workforce, industry_line, street, barangay, city_municipality, province,
      owner_president_name, contact_person_name, contact_person_position, telephone_number, mobile_number,
      fax_number, email_address
    ) VALUES (
      v_form.business_name, v_form.trade_name, v_form.acronym, v_form.tin, v_form.employer_category,
      v_form.public_employer_type, v_form.private_employer_type, coalesce(v_form.is_main_office, true),
      v_form.total_workforce, v_form.industry_line, v_form.street, v_form.barangay, v_form.city_municipality,
      v_form.province, v_form.owner_president_name, v_form.contact_person_name, v_form.contact_person_position,
      v_form.telephone_number, v_form.mobile_number, v_form.fax_number, v_form.email_address
    )
    RETURNING id INTO v_id;
  END IF;

  -- The new or shared record came through this office's link
  UPDATE employers.establishment_offices
     SET added_via = 'link'
   WHERE establishment_id = v_id AND office_key = v_office AND added_by = auth.uid() AND added_at = now();

  UPDATE employers.company_link_submissions SET status = 'accepted', establishment_id = v_id WHERE id = v_sub.id;
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION employers.accept_company_submission(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION employers.accept_company_submission(UUID, UUID) TO authenticated;


-- ─── 6. A new company joins its office's list ──────────────────────────────────

CREATE OR REPLACE FUNCTION employers.attach_establishment_office()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_owner UUID;
  v_link  employers.company_links%ROWTYPE;
  v_home  TEXT := employers.home_office_key(NEW.town_key, NEW.province);
BEGIN
  IF TG_OP = 'INSERT' AND core.current_municipality() IS NOT NULL THEN
    INSERT INTO employers.establishment_offices (office_key, establishment_id, added_via, added_by)
    VALUES (core.current_municipality(), NEW.id, 'encoded', auth.uid())
    ON CONFLICT DO NOTHING;
  END IF;

  -- A company account that signed up through an office's link files (or claims) its Form 2
  IF NEW.company_id IS NOT NULL AND (TG_OP = 'INSERT' OR OLD.company_id IS DISTINCT FROM NEW.company_id) THEN
    SELECT c.profile_id INTO v_owner FROM employers.companies c WHERE c.id = NEW.company_id;
    SELECT l.* INTO v_link
    FROM auth.users u
    JOIN employers.company_links l ON l.token = u.raw_user_meta_data ->> 'company_link'
    WHERE u.id = v_owner;
    IF FOUND THEN
      IF v_link.office_key <> '#provincial' THEN
        INSERT INTO employers.establishment_offices (office_key, establishment_id, added_via, added_by)
        VALUES (v_link.office_key, NEW.id, 'link', v_owner)
        ON CONFLICT (office_key, establishment_id) DO UPDATE
          SET added_via = excluded.added_via, added_by = excluded.added_by, added_at = excluded.added_at
          WHERE establishment_offices.added_via = 'town';
      END IF;
      UPDATE employers.company_links SET account_count = account_count + 1 WHERE id = v_link.id;
    END IF;
  END IF;

  -- The municipality on the Form 2, last so the ways above win; a corrected town moves the company
  IF TG_OP = 'UPDATE' THEN
    DELETE FROM employers.establishment_offices o
    WHERE o.establishment_id = NEW.id AND o.added_via = 'town' AND o.office_key IS DISTINCT FROM v_home;
  END IF;
  IF v_home IS NOT NULL THEN
    INSERT INTO employers.establishment_offices (office_key, establishment_id, added_via)
    VALUES (v_home, NEW.id, 'town')
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION employers.attach_establishment_office() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_establishments_attach_office ON employers.establishments;
CREATE TRIGGER trg_establishments_attach_office
AFTER INSERT OR UPDATE OF company_id, city_municipality, province ON employers.establishments
FOR EACH ROW EXECUTE FUNCTION employers.attach_establishment_office();


-- ─── 7. Public side, through the Edge Function only (service role) ─────────────

CREATE OR REPLACE FUNCTION employers.company_link_public(p_token TEXT)
RETURNS TABLE (label TEXT, office_name TEXT, is_provincial BOOLEAN, is_open BOOLEAN)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT l.label, l.office_name, l.office_key = '#provincial',
         l.is_active AND (l.closes_at IS NULL OR l.closes_at > now())
  FROM employers.company_links l
  WHERE l.token = p_token;
$$;

-- Error codes: link_not_found, link_closed, rate_limited, already_submitted, invalid_form
CREATE OR REPLACE FUNCTION employers.submit_company_link(p_token TEXT, p_payload JSONB)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  -- NSRP Form 2 fields (ESTABLISHMENT_FORM_FIELDS); everything else in the payload is dropped
  c_allowed CONSTANT TEXT[] := ARRAY[
    'business_name', 'trade_name', 'acronym', 'tin', 'employer_category', 'public_employer_type',
    'private_employer_type', 'is_main_office', 'total_workforce', 'industry_line', 'street', 'barangay',
    'city_municipality', 'province', 'owner_president_name', 'contact_person_name', 'contact_person_position',
    'telephone_number', 'mobile_number', 'fax_number', 'email_address'
  ];
  v_link    employers.company_links%ROWTYPE;
  v_payload JSONB;
  v_form    employers.establishments;
  v_id      UUID;
BEGIN
  IF p_token IS NULL OR p_token !~ '^[0-9a-f]{32}$' THEN
    RAISE EXCEPTION 'link_not_found' USING ERRCODE = 'P0001';
  END IF;

  -- Lock the link so the hourly cap holds under parallel submits
  SELECT * INTO v_link FROM employers.company_links WHERE token = p_token FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'link_not_found' USING ERRCODE = 'P0001';
  END IF;
  IF NOT v_link.is_active OR (v_link.closes_at IS NOT NULL AND v_link.closes_at <= now()) THEN
    RAISE EXCEPTION 'link_closed' USING ERRCODE = 'P0001';
  END IF;
  IF (SELECT count(*) FROM employers.company_link_submissions s
       WHERE s.link_id = v_link.id AND s.submitted_at > now() - INTERVAL '1 hour') >= 60 THEN
    RAISE EXCEPTION 'rate_limited' USING ERRCODE = 'P0001';
  END IF;
  IF p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object' OR octet_length(p_payload::TEXT) > 20000 THEN
    RAISE EXCEPTION 'invalid_form' USING ERRCODE = 'P0001';
  END IF;

  -- Trimmed text, blanks as null
  SELECT coalesce(jsonb_object_agg(e.key,
           CASE WHEN jsonb_typeof(e.value) = 'string' THEN to_jsonb(nullif(btrim(e.value #>> '{}'), '')) ELSE e.value END),
         '{}'::JSONB)
  INTO v_payload
  FROM jsonb_each(p_payload) e
  WHERE e.key = ANY (c_allowed) AND jsonb_typeof(e.value) IN ('string', 'boolean', 'null');

  BEGIN
    v_form := jsonb_populate_record(NULL::employers.establishments, v_payload);
  EXCEPTION WHEN others THEN
    RAISE EXCEPTION 'invalid_form' USING ERRCODE = 'P0001';
  END;

  -- The same required fields as a company account's Form 2 (refineCompleteEstablishmentForm)
  IF v_form.business_name IS NULL OR char_length(v_form.business_name) > 200
     OR v_form.city_municipality IS NULL OR v_form.barangay IS NULL OR v_form.province IS NULL
     OR v_form.industry_line IS NULL OR v_form.total_workforce IS NULL
     OR v_form.owner_president_name IS NULL OR v_form.contact_person_name IS NULL OR v_form.contact_person_position IS NULL
     OR (v_form.mobile_number IS NULL AND v_form.telephone_number IS NULL)
     OR v_form.email_address IS NULL OR v_form.email_address !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
     OR v_form.tin IS NULL OR v_form.tin !~ '^\d{3}-?\d{3}-?\d{3}(-?\d{3,5})?$'
     OR v_form.employer_category IS NULL
     OR (v_form.employer_category = 'Public' AND (v_form.public_employer_type IS NULL OR v_form.private_employer_type IS NOT NULL))
     OR (v_form.employer_category = 'Private' AND (v_form.private_employer_type IS NULL OR v_form.public_employer_type IS NOT NULL)) THEN
    RAISE EXCEPTION 'invalid_form' USING ERRCODE = 'P0001';
  END IF;

  BEGIN
    INSERT INTO employers.company_link_submissions (
      link_id, office_key, payload, business_name, trade_name, tin, city_municipality, contact_person_name,
      contact_number, privacy_consent_at
    ) VALUES (
      v_link.id, v_link.office_key, v_payload, v_form.business_name, v_form.trade_name, v_form.tin,
      v_form.city_municipality, v_form.contact_person_name, coalesce(v_form.mobile_number, v_form.telephone_number), now()
    )
    RETURNING id INTO v_id;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'already_submitted' USING ERRCODE = 'P0001';
  END;
  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION employers.company_link_public(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION employers.submit_company_link(TEXT, JSONB) FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA employers TO service_role;
GRANT EXECUTE ON FUNCTION employers.company_link_public(TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION employers.submit_company_link(TEXT, JSONB) TO service_role;


-- ─── 8. Companies page: one page of the directory ──────────────────────────────
-- Every Form 2 (with or without an account) and, for Provincial PESO and admin, accounts that have not filed
-- one yet. SECURITY INVOKER: RLS applies; a Municipal PESO also gets its own list only, without the employers
-- that merely joined its job fairs. Built as text so the planner sees the actual filters and uses the indexes.

CREATE INDEX IF NOT EXISTS idx_companies_created ON employers.companies (created_at DESC);

CREATE OR REPLACE FUNCTION employers.company_directory_page(
  p_search TEXT DEFAULT '',
  p_municipality TEXT DEFAULT NULL,
  p_status TEXT DEFAULT NULL,
  p_with_form2 BOOLEAN DEFAULT FALSE,
  p_sort TEXT DEFAULT 'newest',
  p_limit INT DEFAULT 10,
  p_offset INT DEFAULT 0
)
RETURNS TABLE (
  establishment_id UUID,
  company_id UUID,
  business_name TEXT,
  trade_name TEXT,
  tin TEXT,
  industry_line TEXT,
  city_municipality TEXT,
  province TEXT,
  contact_person_name TEXT,
  contact_email TEXT,
  contact_number TEXT,
  status TEXT,
  registered_at TIMESTAMPTZ,
  total_count BIGINT
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_municipal BOOLEAN := core.has_role('municipal_peso');
  v_town TEXT := core.normalize_place(p_municipality);
  v_forms TEXT := '';
  v_accounts TEXT := '';
  v_sql TEXT;
  v_word TEXT;
  v_like TEXT;
BEGIN
  IF NOT core.has_role('municipal_peso', 'provincial_peso', 'admin') THEN
    RAISE EXCEPTION 'Only PESO staff can list companies.' USING ERRCODE = '42501';
  END IF;

  IF v_municipal THEN
    v_forms := v_forms || ' AND e.id IN (SELECT employers.my_office_establishment_ids())';
  END IF;
  IF v_town IS NOT NULL THEN
    v_forms := v_forms || format(' AND e.town_key = %L', v_town);
  END IF;
  FOREACH v_word IN ARRAY regexp_split_to_array(btrim(coalesce(p_search, '')), '\s+') LOOP
    CONTINUE WHEN v_word = '';
    v_like := '%' || regexp_replace(v_word, '([\\%_])', '\\\1', 'g') || '%';
    v_forms := v_forms || format(
      ' AND (e.business_name ILIKE %1$L OR e.trade_name ILIKE %1$L OR e.acronym ILIKE %1$L OR e.tin ILIKE %1$L)', v_like);
    v_accounts := v_accounts || format(' AND c.company_name ILIKE %L', v_like);
  END LOOP;

  v_sql := '
    SELECT e.id AS establishment_id, e.company_id, e.business_name, e.trade_name, e.tin, e.industry_line,
           e.city_municipality, e.province, e.contact_person_name,
           coalesce(e.email_address, c.company_email) AS contact_email,
           coalesce(e.mobile_number, e.telephone_number, c.company_contact) AS contact_number,
           CASE WHEN e.company_id IS NOT NULL THEN coalesce(c.verification_status::TEXT, ''pending'')
                WHEN e.status = ''Verified'' THEN ''approved''
                WHEN e.status = ''Rejected'' THEN ''rejected''
                ELSE ''pending'' END AS status,
           e.created_at AS registered_at
    FROM employers.establishments e
    LEFT JOIN employers.companies c ON c.id = e.company_id
    WHERE true' || v_forms;

  IF NOT v_municipal AND NOT coalesce(p_with_form2, false) AND v_town IS NULL THEN
    v_sql := v_sql || '
    UNION ALL
    SELECT NULL, c.id, c.company_name, NULL, NULL, c.industry, NULL, NULL, NULL, c.company_email, c.company_contact,
           coalesce(c.verification_status::TEXT, ''pending''), c.created_at
    FROM employers.companies c
    WHERE NOT EXISTS (SELECT 1 FROM employers.establishments x WHERE x.company_id = c.id)' || v_accounts;
  END IF;

  v_sql := 'SELECT d.*, count(*) OVER () FROM (' || v_sql || ') d'
    || CASE WHEN p_status IN ('pending', 'approved', 'rejected') THEN format(' WHERE d.status = %L', p_status) ELSE '' END
    || ' ORDER BY ' || CASE p_sort
         WHEN 'oldest' THEN 'd.registered_at, d.business_name'
         WHEN 'name' THEN 'lower(d.business_name), d.registered_at DESC'
         WHEN 'name_desc' THEN 'lower(d.business_name) DESC, d.registered_at DESC'
         ELSE 'd.registered_at DESC, d.business_name' END
    || ', d.establishment_id, d.company_id'
    || format(' LIMIT %s OFFSET %s', least(greatest(coalesce(p_limit, 10), 1), 100), greatest(coalesce(p_offset, 0), 0));

  RETURN QUERY EXECUTE v_sql;
END;
$$;
REVOKE ALL ON FUNCTION employers.company_directory_page(TEXT, TEXT, TEXT, BOOLEAN, TEXT, INT, INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION employers.company_directory_page(TEXT, TEXT, TEXT, BOOLEAN, TEXT, INT, INT) TO authenticated;

-- The municipality filter: each town with its number of companies
CREATE OR REPLACE FUNCTION employers.company_directory_towns()
RETURNS TABLE (town_key TEXT, town TEXT, companies BIGINT)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT e.town_key,
         mode() WITHIN GROUP (ORDER BY btrim(e.city_municipality)),
         count(*)
  FROM employers.establishments e
  WHERE e.town_key IS NOT NULL
    AND (NOT ( SELECT core.has_role('municipal_peso') ) OR e.id IN ( SELECT employers.my_office_establishment_ids() ))
  GROUP BY 1
  ORDER BY 1;
$$;
REVOKE ALL ON FUNCTION employers.company_directory_towns() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION employers.company_directory_towns() TO authenticated;


-- ─── 9. Municipal dashboard: Companies counts the office's own list ────────────
-- 125's function; only the companies query changed.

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

ANALYZE employers.establishment_offices;

COMMIT;
