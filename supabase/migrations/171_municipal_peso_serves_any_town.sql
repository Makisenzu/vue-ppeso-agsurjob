-- ════════════════════════════════════════════════════════════════════════════
-- 171 · A Municipal PESO serves every jobseeker who comes to its office
-- ════════════════════════════════════════════════════════════════════════════
-- Until now a Municipal PESO could only register and see the people who live in its town (125, 159).
-- Offices welcome everyone, so a Municipal PESO's jobseekers are now:
--   · the people who live in its town (as before),
--   · the people it entered, wherever they live          applicants.entered_by_office (new, stamped on insert)
--   · the people already in the registry it took on        applicants.applicant_offices (new)
--     (same name and birthdate, through applicants.serve_registered_applicant)
-- Both the serving office and the home town see and update the record; Provincial PESO sees all, as before.
--
-- Programs (GIP, SPES, TUPAD) stay with the office that entered the jobseeker (152, 155, 156): that is now
-- entered_by_office instead of the jobseeker's home town. Registration links (170) take people from any town.
-- Reports of a Municipal PESO's own town count everyone it serves; other towns' people are listed by town.
-- "My Entries" in the registry is the office's own entries.
--
-- Depends on 147, 152, 154, 155, 156, 159, 160, 167, 168, 169, 170. Safe to re-run.
-- ════════════════════════════════════════════════════════════════════════════

BEGIN;

-- ─── 1. Who entered the jobseeker: the office, not only the kind of account ───

ALTER TABLE applicants.applicants ADD COLUMN IF NOT EXISTS entered_by_office TEXT;

COMMENT ON COLUMN applicants.applicants.entered_by_office IS
  'The Municipal PESO that entered this jobseeker: its town, normalized (core.normalize_place). NULL when Provincial PESO or the jobseeker did. Set on insert, never changed (171).';

-- Until now a Municipal PESO could only enter its own residents, so its town is the home town
UPDATE applicants.applicants
   SET entered_by_office = municipality_key
 WHERE entered_by = 'municipal_peso'
   AND entered_by_office IS NULL
   AND municipality_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_applicants_entered_by_office
  ON applicants.applicants (entered_by_office, created_at) WHERE entered_by_office IS NOT NULL;

CREATE OR REPLACE FUNCTION applicants.stamp_entered_by_office()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  -- Scripts and the service role (no signed-in user) may set or correct it
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    NEW.entered_by_office := OLD.entered_by_office;
    RETURN NEW;
  END IF;
  NEW.entered_by_office := core.current_municipality();  -- NULL for anyone but a Municipal PESO
  IF core.has_role('municipal_peso') AND NEW.entered_by_office IS NULL THEN
    RAISE EXCEPTION 'Your account has no municipality. Ask the admin to set your City / Municipality.'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION applicants.stamp_entered_by_office() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_applicants_stamp_entered_by_office ON applicants.applicants;
CREATE TRIGGER trg_applicants_stamp_entered_by_office
BEFORE INSERT OR UPDATE ON applicants.applicants
FOR EACH ROW EXECUTE FUNCTION applicants.stamp_entered_by_office();


-- ─── 2. Jobseekers an office took on from the registry ─────────────────────────

CREATE TABLE IF NOT EXISTS applicants.applicant_offices (
  office_key   TEXT NOT NULL,
  applicant_id UUID NOT NULL REFERENCES applicants.applicants (id) ON DELETE CASCADE,
  added_by     UUID REFERENCES core.profiles (id) ON DELETE SET NULL,
  added_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (office_key, applicant_id)
);

COMMENT ON TABLE applicants.applicant_offices IS
  'A Municipal PESO (office_key = its normalized town) serving a jobseeker someone else entered. Added only by applicants.serve_registered_applicant (171).';

CREATE INDEX IF NOT EXISTS idx_applicant_offices_applicant ON applicants.applicant_offices (applicant_id);
CREATE INDEX IF NOT EXISTS idx_applicant_offices_added_by ON applicants.applicant_offices (added_by);

ALTER TABLE applicants.applicant_offices ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS office_select ON applicants.applicant_offices;
CREATE POLICY office_select ON applicants.applicant_offices
FOR SELECT TO authenticated
USING (
  ( SELECT core.has_role('provincial_peso', 'admin') )
  OR office_key = ( SELECT core.current_municipality() )
);

REVOKE ALL ON applicants.applicant_offices FROM PUBLIC, anon, authenticated;
GRANT SELECT ON applicants.applicant_offices TO authenticated;


-- ─── 3. NSRP registry: a Municipal PESO's jobseekers ───────────────────────────

ALTER POLICY municipal_peso_select ON applicants.applicants
  USING (
    ( SELECT core.has_role('municipal_peso') )
    AND (municipality_key = ( SELECT core.current_municipality() )
         OR entered_by_office = ( SELECT core.current_municipality() )
         OR id IN (SELECT o.applicant_id FROM applicants.applicant_offices o WHERE o.office_key = ( SELECT core.current_municipality() )))
  );

-- Anyone who comes to the office: the account only needs a town (stamp_entered_by_office)
ALTER POLICY municipal_peso_insert ON applicants.applicants
  WITH CHECK (
    ( SELECT core.has_role('municipal_peso') )
    AND entered_by_office = ( SELECT core.current_municipality() )
  );

ALTER POLICY municipal_peso_update ON applicants.applicants
  USING (
    ( SELECT core.has_role('municipal_peso') )
    AND (municipality_key = ( SELECT core.current_municipality() )
         OR entered_by_office = ( SELECT core.current_municipality() )
         OR id IN (SELECT o.applicant_id FROM applicants.applicant_offices o WHERE o.office_key = ( SELECT core.current_municipality() )))
  )
  WITH CHECK (
    ( SELECT core.has_role('municipal_peso') )
    AND (municipality_key = ( SELECT core.current_municipality() )
         OR entered_by_office = ( SELECT core.current_municipality() )
         OR id IN (SELECT o.applicant_id FROM applicants.applicant_offices o WHERE o.office_key = ( SELECT core.current_municipality() )))
  );

-- Sub-records (experiences, skills, skill media) follow the same jobseekers
CREATE OR REPLACE FUNCTION applicants.applicant_in_my_municipality(p_applicant_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM applicants.applicants a
    WHERE a.id = p_applicant_id
      AND (a.municipality_key = core.current_municipality()
         OR a.entered_by_office = core.current_municipality()
         OR a.id IN (SELECT o.applicant_id FROM applicants.applicant_offices o WHERE o.office_key = core.current_municipality()))
  );
$$;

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
      AND (a.municipality_key = core.current_municipality()
         OR a.entered_by_office = core.current_municipality()
         OR a.id IN (SELECT o.applicant_id FROM applicants.applicant_offices o WHERE o.office_key = core.current_municipality()))
  );
$$;


-- ─── 4. Already in the registry: take the record on instead of encoding it again ───

-- Same check as before, now for the jobseekers the office doesn't serve yet; it names the home town only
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
    AND NOT coalesce((a.municipality_key = core.current_municipality()
         OR a.entered_by_office = core.current_municipality()
         OR a.id IN (SELECT o.applicant_id FROM applicants.applicant_offices o WHERE o.office_key = core.current_municipality())), false)
  LIMIT 5;
$$;

-- The jobseeker came to this office: with the same name and birthdate as exactly one registry record, the
-- office serves that record from now on. Returns its id, or NULL when there is none or more than one.
CREATE OR REPLACE FUNCTION applicants.serve_registered_applicant(
  p_first_name TEXT,
  p_surname TEXT,
  p_date_of_birth DATE
)
RETURNS UUID
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_town TEXT := core.current_municipality();
  v_ids  UUID[];
BEGIN
  IF NOT core.has_role('municipal_peso') OR v_town IS NULL THEN
    RAISE EXCEPTION 'Only a Municipal PESO with a municipality can do this.' USING ERRCODE = '42501';
  END IF;
  IF nullif(btrim(p_first_name), '') IS NULL OR nullif(btrim(p_surname), '') IS NULL OR p_date_of_birth IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT array_agg(a.id) INTO v_ids
  FROM (
    SELECT a.id FROM applicants.applicants a
    WHERE lower(btrim(a.first_name)) = lower(btrim(p_first_name))
      AND lower(btrim(a.surname)) = lower(btrim(p_surname))
      AND a.date_of_birth = p_date_of_birth
    LIMIT 2
  ) a;

  IF coalesce(array_length(v_ids, 1), 0) <> 1 THEN
    RETURN NULL;
  END IF;

  INSERT INTO applicants.applicant_offices (office_key, applicant_id, added_by)
  VALUES (v_town, v_ids[1], auth.uid())
  ON CONFLICT DO NOTHING;

  RETURN v_ids[1];
END;
$$;

REVOKE ALL ON FUNCTION applicants.serve_registered_applicant(TEXT, TEXT, DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION applicants.serve_registered_applicant(TEXT, TEXT, DATE) TO authenticated;


-- ─── 5. Programs belong to the office that entered the jobseeker ────────────────

CREATE OR REPLACE FUNCTION applicants.applicant_entered_by_my_town(p_applicant_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM applicants.applicants a
    WHERE a.id = p_applicant_id
      AND a.entered_by = 'municipal_peso'
      AND a.entered_by_office = core.current_municipality()
  );
$$;

CREATE OR REPLACE FUNCTION esmdd.my_office_owns_applicant(p_ref UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH me AS (SELECT core.current_office_key() AS office)
  SELECT CASE
    WHEN me.office = '#provincial' THEN NOT EXISTS (
      SELECT 1 FROM applicants.applicants a
      WHERE (a.id = p_ref OR a.profile_id = p_ref) AND a.entered_by = 'municipal_peso'
    )
    WHEN me.office IS NOT NULL THEN EXISTS (
      SELECT 1 FROM applicants.applicants a
      WHERE (a.id = p_ref OR a.profile_id = p_ref)
        AND a.entered_by = 'municipal_peso'
        AND a.entered_by_office = me.office
    )
    ELSE false
  END
  FROM me;
$$;

CREATE OR REPLACE FUNCTION esmdd.program_staff_for_applicant(p_applicant_id UUID)
RETURNS SETOF UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p.id
  FROM applicants.applicants a
  JOIN core.profiles p
    ON (
      a.entered_by = 'municipal_peso'
      AND p.role::TEXT = 'municipal_peso'
      AND core.normalize_place(p.geographic) = a.entered_by_office
    ) OR (
      a.entered_by <> 'municipal_peso'
      AND p.role::TEXT = 'provincial_peso'
    )
  WHERE a.id = p_applicant_id;
$$;

CREATE OR REPLACE FUNCTION esmdd.stamp_office_town()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    NEW.office_municipality := OLD.office_municipality;
    RETURN NEW;
  END IF;

  IF core.has_role('municipal_peso') THEN
    NEW.office_municipality := core.current_municipality_name();
    IF NEW.office_municipality IS NULL THEN
      RAISE EXCEPTION 'Your account has no municipality. Ask the admin to set your City / Municipality.'
        USING ERRCODE = '42501';
    END IF;
  ELSIF core.has_role('provincial_peso') THEN
    NEW.office_municipality := NULL;
  ELSIF core.has_role('applicant') AND TG_TABLE_NAME = 'spes_form' THEN
    -- An applicant's own SPES form goes to the office that entered them in the registry
    NEW.office_municipality := (
      -- The entering office's town as its account has it
      SELECT coalesce(
        (SELECT nullif(trim(p.geographic), '') FROM core.profiles p
          WHERE p.role::TEXT = 'municipal_peso' AND core.normalize_place(p.geographic) = a.entered_by_office
          LIMIT 1),
        initcap(a.entered_by_office))
      FROM applicants.applicants a
      WHERE a.entered_by = 'municipal_peso'
        AND (a.id = NEW.applicant_id OR a.profile_id = coalesce(NEW.profile_id, auth.uid()))
      LIMIT 1
    );
  END IF;
  RETURN NEW;
END;
$$;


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
      AND (
        -- Not this office's own entry: its GIP / SPES / TUPAD referral is endorsed too (171)
        NEW.entered_by_office IS DISTINCT FROM core.current_municipality()
        OR (upper(p) NOT LIKE '%TUPAD%' AND upper(p) NOT LIKE '%GIP%' AND upper(p) NOT LIKE '%SPES%')
      )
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


-- ─── 6. Candidate lists: everyone the office serves ────────────────────────────

CREATE OR REPLACE FUNCTION esmdd.skills_training_candidates(
  p_training_id UUID,
  p_search TEXT DEFAULT NULL,
  p_municipality TEXT DEFAULT NULL,
  p_limit INT DEFAULT 10,
  p_offset INT DEFAULT 0
)
RETURNS TABLE (
  applicant_id UUID,
  full_name TEXT,
  municipality TEXT,
  employment_status TEXT,
  has_skill BOOLEAN,
  total_count BIGINT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    a.id,
    esmdd.skills_training_person_name(a.surname, a.first_name, a.middle_name, a.suffix),
    nullif(applicants.applicant_municipality(a.address), 'Agusan del Sur')::TEXT,
    coalesce(nullif(btrim(a.employment_status), ''), 'Unemployed')::TEXT,
    NOT EXISTS (
      SELECT 1 FROM esmdd.skills_training_skills ts
      WHERE ts.training_id = t.id
        AND NOT EXISTS (
          SELECT 1 FROM applicants.applicant_skill_index i
          WHERE i.applicant_id = a.id AND i.skill_id = ts.skill_id
        )
    ) AND EXISTS (SELECT 1 FROM esmdd.skills_training_skills ts WHERE ts.training_id = t.id),
    count(*) OVER ()
  FROM esmdd.skills_trainings t
  CROSS JOIN applicants.applicants a
  CROSS JOIN LATERAL (SELECT nullif(btrim(coalesce(p_search, '')), '') AS q) f
  WHERE esmdd.my_office_owns(t.office_municipality)
    AND t.id = p_training_id
    -- A Municipal PESO trains the jobseekers it serves (171)
    AND (NOT core.has_role('municipal_peso') OR (a.municipality_key = ( SELECT core.current_municipality() )
         OR a.entered_by_office = ( SELECT core.current_municipality() )
         OR a.id IN (SELECT o.applicant_id FROM applicants.applicant_offices o WHERE o.office_key = ( SELECT core.current_municipality() ))))
    AND NOT EXISTS (
      SELECT 1 FROM esmdd.skills_training_participants p
      WHERE p.training_id = t.id AND p.applicant_id = a.id
    )
    AND (
      f.q IS NULL
      OR concat_ws(' ', a.first_name, a.surname, a.first_name,
                   applicants.applicant_municipality(a.address)) ILIKE '%' || f.q || '%'
    )
    AND (
      coalesce(p_municipality, 'ALL') = 'ALL'
      -- "City of Bayugan" and "Bayugan City" are the same place
      OR applicants.sr_normalize_geo(applicants.applicant_municipality(a.address)) = applicants.sr_normalize_geo(p_municipality)
    )
  ORDER BY a.created_at DESC, a.id
  LIMIT least(greatest(coalesce(p_limit, 10), 1), 100)
  OFFSET greatest(coalesce(p_offset, 0), 0);
$$;

CREATE OR REPLACE FUNCTION esmdd.municipal_vacancy_candidates(
  p_vacancy_id UUID,
  p_supply TEXT DEFAULT 'UNEMPLOYED',
  p_limit INT DEFAULT 200
)
RETURNS TABLE (
  applicant_id UUID,
  full_name TEXT,
  sex TEXT,
  date_of_birth DATE,
  contact_number TEXT,
  barangay TEXT,
  employment_status TEXT,
  score INT,
  band TEXT,
  met_count INT,
  required_count INT,
  unknown_count INT,
  fit JSONB
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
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
    WHERE (a.municipality_key = ( SELECT core.current_municipality() )
         OR a.entered_by_office = ( SELECT core.current_municipality() )
         OR a.id IN (SELECT o.applicant_id FROM applicants.applicant_offices o WHERE o.office_key = ( SELECT core.current_municipality() )))
      AND (coalesce(p_supply, 'UNEMPLOYED') = 'ALL' OR lower(coalesce(a.employment_status, 'Unemployed')) LIKE '%unemployed%')
      AND (
        v_skill_ids IS NULL
        OR EXISTS (
          SELECT 1 FROM applicants.applicant_skill_index i
          WHERE i.applicant_id = a.id AND i.skill_id = ANY (v_skill_ids)
        )
      )
  ),
  scored AS (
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
$$;

CREATE OR REPLACE FUNCTION esmdd.municipal_vacancy_supply(p_supply TEXT DEFAULT 'UNEMPLOYED')
RETURNS TABLE (
  row_id TEXT,
  source TEXT,
  vacancy_id UUID,
  job_fair_id UUID,
  job_fair_title TEXT,
  job_fair_date DATE,
  job_fair_town TEXT,
  activity_id UUID,
  activity_type TEXT,
  activity_date DATE,
  activity_town TEXT,
  position_title TEXT,
  employer_name TEXT,
  place TEXT,
  slots INT,
  valid_until DATE,
  is_open BOOLEAN,
  is_my_town BOOLEAN,
  required_skills TEXT[],
  linked_skills INT,
  ready INT,
  partial INT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH ctx AS (
    SELECT
      nullif(applicants.sr_normalize_geo(core.current_municipality()), '') AS town,
      (now() AT TIME ZONE 'Asia/Manila')::DATE AS today
    WHERE core.has_role('municipal_peso')
  ),
  company_rows AS (
    SELECT
      'company:' || v.id::TEXT AS row_id,
      'company'::TEXT AS source,
      v.id AS vacancy_id,
      NULL::UUID AS job_fair_id,
      NULL::TEXT AS job_fair_title,
      NULL::DATE AS job_fair_date,
      NULL::TEXT AS job_fair_town,
      NULL::UUID AS activity_id,
      NULL::TEXT AS activity_type,
      NULL::DATE AS activity_date,
      NULL::TEXT AS activity_town,
      v.position_title::TEXT AS position_title,
      coalesce(nullif(btrim(c.company_name), ''), e.business_name)::TEXT AS employer_name,
      coalesce(nullif(btrim(e.city_municipality), ''), 'Unspecified')::TEXT AS place,
      greatest(coalesce(v.vacancy_count, 1), 1)::INT AS slots,
      v.valid_until::DATE AS valid_until,
      (coalesce(v.status::TEXT, 'open') = 'open' AND (v.valid_until IS NULL OR v.valid_until::DATE >= x.today)) AS is_open,
      coalesce(applicants.sr_normalize_geo(e.city_municipality) = x.town, false) AS is_my_town
    FROM esmdd.job_vacancies v
    JOIN employers.establishments e ON e.id = v.establishment_id
    LEFT JOIN employers.companies c ON c.id = e.company_id
    CROSS JOIN ctx x
    WHERE x.town IS NOT NULL
      -- A company opening is one a registered company posted itself: an approved company account
      AND c.verification_status::TEXT = 'approved'
      -- A recruitment activity's job order lives in job_vacancies too (041), even after the agency claims
      -- its establishment (074): it is listed as the activity's vacancy (activity_rows), not as a company opening
      AND NOT EXISTS (SELECT 1 FROM esmdd.recruitment_activity_vacancies rav WHERE rav.job_vacancy_id = v.id)
  ),
  job_fair_rows AS (
    SELECT
      'job_fair:' || jfv.id::TEXT AS row_id,
      'job_fair'::TEXT AS source,
      v.id AS vacancy_id,
      f.id AS job_fair_id,
      f.title::TEXT AS job_fair_title,
      f.start_date::DATE AS job_fair_date,
      nullif(btrim(f.municipality), '')::TEXT AS job_fair_town,
      NULL::UUID AS activity_id,
      NULL::TEXT AS activity_type,
      NULL::DATE AS activity_date,
      NULL::TEXT AS activity_town,
      v.position_title::TEXT AS position_title,
      coalesce(nullif(btrim(c.company_name), ''), e.business_name)::TEXT AS employer_name,
      coalesce(nullif(btrim(e.city_municipality), ''), 'Unspecified')::TEXT AS place,
      greatest(coalesce(jfv.vacancy_count, v.vacancy_count, 1), 1)::INT AS slots,
      f.end_date::DATE AS valid_until,
      (coalesce(jfv.status::TEXT, 'open') = 'open' AND f.end_date::DATE >= x.today) AS is_open,
      coalesce(applicants.sr_normalize_geo(f.municipality) = x.town, false) AS is_my_town
    FROM esmdd.job_fair_vacancies jfv
    JOIN esmdd.job_fairs f ON f.id = jfv.job_fair_id
    JOIN esmdd.job_vacancies v ON v.id = jfv.job_vacancy_id
    JOIN employers.establishments e ON e.id = v.establishment_id
    LEFT JOIN employers.companies c ON c.id = e.company_id
    CROSS JOIN ctx x
    WHERE x.town IS NOT NULL
  ),
  activity_rows AS (
    SELECT
      'recruitment_activity:' || rav.id::TEXT AS row_id,
      'recruitment_activity'::TEXT AS source,
      v.id AS vacancy_id,
      NULL::UUID AS job_fair_id,
      NULL::TEXT AS job_fair_title,
      NULL::DATE AS job_fair_date,
      NULL::TEXT AS job_fair_town,
      a.id AS activity_id,
      a.type::TEXT AS activity_type,
      a.start_date::DATE AS activity_date,
      nullif(btrim(a.office_municipality), '')::TEXT AS activity_town,
      v.position_title::TEXT AS position_title,
      coalesce(nullif(btrim(c.company_name), ''), e.business_name)::TEXT AS employer_name,
      coalesce(nullif(btrim(a.city_municipality), ''), nullif(btrim(e.city_municipality), ''), 'Unspecified')::TEXT AS place,
      greatest(coalesce(rav.vacancy_count, v.vacancy_count, 1), 1)::INT AS slots,
      a.end_date::DATE AS valid_until,
      (coalesce(rav.status::TEXT, 'open') = 'open' AND (a.end_date IS NULL OR a.end_date::DATE >= x.today)) AS is_open,
      coalesce(applicants.sr_normalize_geo(a.office_municipality) = x.town, false) AS is_my_town
    FROM esmdd.recruitment_activity_vacancies rav
    JOIN esmdd.recruitment_activities a ON a.id = rav.activity_id
    JOIN esmdd.job_vacancies v ON v.id = rav.job_vacancy_id
    JOIN employers.establishments e ON e.id = v.establishment_id
    LEFT JOIN employers.companies c ON c.id = e.company_id
    CROSS JOIN ctx x
    WHERE x.town IS NOT NULL
  ),
  vrows AS (
    SELECT * FROM company_rows
    UNION ALL
    SELECT * FROM job_fair_rows
    UNION ALL
    SELECT * FROM activity_rows
  ),
  req AS (
    SELECT DISTINCT ks.job_vacancy_id AS vacancy_id, ks.skill_id
    FROM esmdd.job_vacancy_skills ks
    WHERE ks.is_required AND ks.skill_id IS NOT NULL
      AND ks.job_vacancy_id IN (SELECT r.vacancy_id FROM vrows r)
  ),
  need AS (
    SELECT q.vacancy_id, count(*)::INT AS n FROM req q GROUP BY q.vacancy_id
  ),
  pool AS (
    SELECT DISTINCT i.applicant_id, i.skill_id
    FROM applicants.applicant_skill_index i
    JOIN applicants.sr_profiles sp ON sp.applicant_id = i.applicant_id
    JOIN applicants.applicants a ON a.id = i.applicant_id
    CROSS JOIN ctx x
    WHERE (sp.municipality_key = x.town
           OR a.entered_by_office = ( SELECT core.current_municipality() )
           OR a.id IN (SELECT o.applicant_id FROM applicants.applicant_offices o
                       WHERE o.office_key = ( SELECT core.current_municipality() )))
      AND i.skill_id IN (SELECT q.skill_id FROM req q)
      AND (coalesce(p_supply, 'UNEMPLOYED') = 'ALL' OR lower(coalesce(a.employment_status, 'Unemployed')) LIKE '%unemployed%')
  ),
  hits AS (
    SELECT q.vacancy_id, p.applicant_id, count(*)::INT AS n
    FROM req q
    JOIN pool p ON p.skill_id = q.skill_id
    GROUP BY q.vacancy_id, p.applicant_id
  ),
  supply AS (
    SELECT
      h.vacancy_id,
      (count(*) FILTER (WHERE h.n >= nd.n))::INT AS ready,
      (count(*) FILTER (WHERE h.n < nd.n))::INT AS partial
    FROM hits h
    JOIN need nd ON nd.vacancy_id = h.vacancy_id
    GROUP BY h.vacancy_id
  ),
  names AS (
    SELECT ks.job_vacancy_id AS vacancy_id,
           array_agg(DISTINCT btrim(ks.skill_name) ORDER BY btrim(ks.skill_name)) AS skills
    FROM esmdd.job_vacancy_skills ks
    WHERE ks.is_required AND nullif(btrim(ks.skill_name), '') IS NOT NULL
      AND ks.job_vacancy_id IN (SELECT r.vacancy_id FROM vrows r)
    GROUP BY ks.job_vacancy_id
  )
  SELECT
    r.row_id,
    r.source,
    r.vacancy_id,
    r.job_fair_id,
    r.job_fair_title,
    r.job_fair_date,
    r.job_fair_town,
    r.activity_id,
    r.activity_type,
    r.activity_date,
    r.activity_town,
    r.position_title,
    r.employer_name,
    r.place,
    r.slots,
    r.valid_until,
    r.is_open,
    r.is_my_town,
    coalesce(nm.skills, ARRAY[]::TEXT[]),
    coalesce(nd.n, 0),
    CASE WHEN nd.n IS NULL THEN NULL ELSE coalesce(s.ready, 0) END,
    CASE WHEN nd.n IS NULL THEN NULL ELSE coalesce(s.partial, 0) END
  FROM vrows r
  LEFT JOIN need nd ON nd.vacancy_id = r.vacancy_id
  LEFT JOIN supply s ON s.vacancy_id = r.vacancy_id
  LEFT JOIN names nm ON nm.vacancy_id = r.vacancy_id
  ORDER BY r.is_open DESC, r.is_my_town DESC, coalesce(r.job_fair_date, r.activity_date) DESC NULLS LAST, r.slots DESC,
           r.position_title, r.row_id
  LIMIT 2000;
$$;



-- ─── 7. Registry: "My Entries" is this office's own ────────────────────────────

CREATE OR REPLACE FUNCTION applicants.search_applicant_registry(
  p_search TEXT DEFAULT NULL,
  p_gender TEXT DEFAULT 'ALL',
  p_employment_status TEXT DEFAULT 'ALL',
  p_program TEXT DEFAULT 'ALL',
  p_municipality TEXT DEFAULT 'ALL',
  p_entered_by TEXT DEFAULT 'ALL'
)
RETURNS SETOF applicants.applicants
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_q TEXT := NULLIF(btrim(COALESCE(p_search, '')), '');
BEGIN
  IF v_q IS NULL THEN
    RETURN QUERY
      SELECT a.*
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
              AND lower(COALESCE(a.employment_status, 'Unemployed')) NOT LIKE '%unemployed%'
              AND lower(COALESCE(a.employment_status, 'Unemployed')) NOT LIKE '%self%'
              AND lower(COALESCE(a.employment_type, '')) NOT LIKE '%self%')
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
        );
  ELSE
    -- A plain predicate on the indexed column (no "term IS NULL OR ..."), so the trigram index is used
    RETURN QUERY
      SELECT a.*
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
              AND lower(COALESCE(a.employment_status, 'Unemployed')) NOT LIKE '%unemployed%'
              AND lower(COALESCE(a.employment_status, 'Unemployed')) NOT LIKE '%self%'
              AND lower(COALESCE(a.employment_type, '')) NOT LIKE '%self%')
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
        );
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION applicants.applicant_registry_stats()
RETURNS TABLE (
  total BIGINT,
  gip BIGINT,
  tupad BIGINT,
  spes BIGINT,
  by_provincial_peso BIGINT,
  by_municipal_peso BIGINT,
  by_applicant BIGINT
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT
    count(*),
    count(*) FILTER (WHERE p.programs LIKE '%GIP%'),
    count(*) FILTER (WHERE p.programs LIKE '%TUPAD%'),
    count(*) FILTER (WHERE p.programs LIKE '%SPES%'),
    count(*) FILTER (WHERE a.entered_by = 'provincial_peso'),
    count(*) FILTER (WHERE a.entered_by = 'municipal_peso' AND (( SELECT core.current_municipality() ) IS NULL
                     OR a.entered_by_office = ( SELECT core.current_municipality() ))),
    count(*) FILTER (WHERE a.entered_by = 'applicant')
  FROM applicants.applicants a
  CROSS JOIN LATERAL (
    SELECT upper(COALESCE(array_to_string(a.referred_programs, ' '), '')) AS programs
  ) p
$$;



-- ─── 8. Registration links take everyone ───────────────────────────────────────

CREATE OR REPLACE FUNCTION applicants.submit_registration_link(p_token TEXT, p_payload JSONB)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  -- The jobseeker's own NSRP fields (ApplicantInsert); everything else in the payload is dropped
  c_allowed CONSTANT TEXT[] := ARRAY[
    'first_name', 'middle_name', 'surname', 'suffix', 'date_of_birth', 'age', 'sex', 'civil_status',
    'religion', 'height_ft', 'tin', 'contact_numbers', 'email', 'address',
    'employment_status', 'employment_type', 'unemployed_reason', 'months_looking_for_work', 'self_employed_type',
    'is_4ps_beneficiary', 'household_id_4ps', 'has_disability', 'disabilities', 'disability_others',
    'is_ofw', 'ofw_country', 'is_former_ofw', 'former_ofw_country', 'former_ofw_return_date',
    'currently_in_school', 'educational_background', 'work_experiences', 'vocational_trainings',
    'eligibilities', 'language_proficiencies', 'other_skills', 'other_skills_specified',
    'preferred_occupations', 'preferred_local_locations', 'preferred_overseas_locations', 'job_type_preference'
  ];
  v_link      applicants.registration_links%ROWTYPE;
  v_payload   JSONB;
  v_first     TEXT;
  v_surname   TEXT;
  v_dob       DATE;
  v_town      TEXT;
  v_barangay  TEXT;
  v_id        UUID;
BEGIN
  IF p_token IS NULL OR p_token !~ '^[0-9a-f]{32}$' THEN
    RAISE EXCEPTION 'link_not_found' USING ERRCODE = 'P0001';
  END IF;

  -- Lock the link so the hourly cap holds under parallel submits
  SELECT * INTO v_link FROM applicants.registration_links WHERE token = p_token FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'link_not_found' USING ERRCODE = 'P0001';
  END IF;
  IF NOT v_link.is_active OR (v_link.closes_at IS NOT NULL AND v_link.closes_at <= now()) THEN
    RAISE EXCEPTION 'link_closed' USING ERRCODE = 'P0001';
  END IF;

  IF (SELECT count(*) FROM applicants.registration_link_submissions s
       WHERE s.link_id = v_link.id AND s.submitted_at > now() - INTERVAL '1 hour') >= 60 THEN
    RAISE EXCEPTION 'rate_limited' USING ERRCODE = 'P0001';
  END IF;

  IF p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object' OR octet_length(p_payload::TEXT) > 100000 THEN
    RAISE EXCEPTION 'invalid_form' USING ERRCODE = 'P0001';
  END IF;

  SELECT COALESCE(jsonb_object_agg(e.key, e.value), '{}'::JSONB) INTO v_payload
  FROM jsonb_each(p_payload) e
  WHERE e.key = ANY (c_allowed);

  v_first := nullif(trim(v_payload ->> 'first_name'), '');
  v_surname := nullif(trim(v_payload ->> 'surname'), '');
  BEGIN
    v_dob := (v_payload ->> 'date_of_birth')::DATE;
  EXCEPTION WHEN others THEN
    v_dob := NULL;
  END;
  -- The form's own key (NewEntry buildPayload); not applicant_municipality(), which falls back to the province
  v_town := nullif(trim(v_payload -> 'address' ->> 'municipality'), '');
  v_barangay := nullif(trim(v_payload -> 'address' ->> 'barangay'), '');

  IF v_first IS NULL OR v_surname IS NULL OR char_length(v_first) > 100 OR char_length(v_surname) > 100
     OR v_dob IS NULL OR v_dob > current_date OR v_dob < DATE '1900-01-01'
     OR v_town IS NULL OR v_barangay IS NULL
     OR COALESCE(CASE WHEN jsonb_typeof(v_payload -> 'contact_numbers') = 'array'
                      THEN jsonb_array_length(v_payload -> 'contact_numbers') END, 0) = 0 THEN
    RAISE EXCEPTION 'invalid_form' USING ERRCODE = 'P0001';
  END IF;

  BEGIN
    INSERT INTO applicants.registration_link_submissions (
      link_id, office_key, payload, first_name, middle_name, surname, date_of_birth, sex,
      municipality, barangay, contact_number, privacy_consent_at
    ) VALUES (
      v_link.id, v_link.office_key, v_payload, v_first, nullif(trim(v_payload ->> 'middle_name'), ''), v_surname, v_dob,
      nullif(trim(v_payload ->> 'sex'), ''), v_town, v_barangay, v_payload -> 'contact_numbers' ->> 0, now()
    )
    RETURNING id INTO v_id;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'already_submitted' USING ERRCODE = 'P0001';
  END;

  RETURN v_id;
END;
$$;


-- ─── 9. Reports: a Municipal PESO's own town counts everyone it serves ──────────
-- Same as 167 / 168 for the province and for Provincial PESO's view of a town (residents, per barangay).
-- When a Municipal PESO reports on its own town, the people it entered or took on from other towns are
-- counted too, one row per home town ("Bayugan (other town)") after the town's barangays.

CREATE OR REPLACE FUNCTION applicants.report_applicants_by_sex(
  p_from DATE,
  p_to DATE,
  p_municipality TEXT DEFAULT NULL
)
RETURNS TABLE (area TEXT, male BIGINT, female BIGINT, unspecified BIGINT, total BIGINT)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_town TEXT := core.normalize_place(p_municipality);
  v_served BOOLEAN := v_town IS NOT NULL AND v_town = core.current_municipality();
  v_start TIMESTAMPTZ := p_from::TIMESTAMP AT TIME ZONE 'Asia/Manila';
  v_end TIMESTAMPTZ := (p_to + 1)::TIMESTAMP AT TIME ZONE 'Asia/Manila';
BEGIN
  IF p_from IS NULL OR p_to IS NULL OR p_to < p_from THEN
    RAISE EXCEPTION 'Pick a period whose end is on or after its start.' USING ERRCODE = '22023';
  END IF;

  IF v_town IS NULL THEN
    -- Whole province, one row per town; 'agusan del sur' is applicant_municipality's "no town" fallback (035)
    RETURN QUERY
      SELECT
        COALESCE(initcap(t.town), 'Municipality not set'),
        count(*) FILTER (WHERE t.sex = 'male'),
        count(*) FILTER (WHERE t.sex = 'female'),
        count(*) FILTER (WHERE t.sex IS NULL),
        count(*)
      FROM (
        SELECT
          nullif(a.municipality_key, 'agusan del sur') AS town,
          CASE
            WHEN lower(COALESCE(a.sex, '')) LIKE 'm%' THEN 'male'
            WHEN lower(COALESCE(a.sex, '')) LIKE 'f%' OR lower(COALESCE(a.sex, '')) = 'woman' THEN 'female'
          END AS sex
        FROM applicants.applicants a
        WHERE a.created_at >= v_start
          AND a.created_at < v_end
      ) t
      GROUP BY t.town
      ORDER BY t.town IS NULL, t.town;
  ELSE
    -- One town, one row per barangay however it is spelt ("POBLACION" / "Poblacion"), then other towns
    RETURN QUERY
      SELECT
        CASE
          WHEN bool_or(t.other_town) THEN COALESCE(initcap(min(t.home_town)), 'Municipality not set') || ' (other town)'
          ELSE COALESCE(min(t.barangay), 'Barangay not set')
        END,
        count(*) FILTER (WHERE t.sex = 'male'),
        count(*) FILTER (WHERE t.sex = 'female'),
        count(*) FILTER (WHERE t.sex IS NULL),
        count(*)
      FROM (
        SELECT
          a.municipality_key IS DISTINCT FROM v_town AS other_town,
          nullif(a.municipality_key, 'agusan del sur') AS home_town,
          nullif(btrim(COALESCE(a.address ->> 'barangay', a.address ->> 'brgy', '')), '') AS barangay,
          CASE
            WHEN lower(COALESCE(a.sex, '')) LIKE 'm%' THEN 'male'
            WHEN lower(COALESCE(a.sex, '')) LIKE 'f%' OR lower(COALESCE(a.sex, '')) = 'woman' THEN 'female'
          END AS sex
        FROM applicants.applicants a
        WHERE a.created_at >= v_start
          AND a.created_at < v_end
          AND (
            a.municipality_key = v_town
            OR (v_served AND (
              a.entered_by_office = v_town
              OR a.id IN (SELECT o.applicant_id FROM applicants.applicant_offices o WHERE o.office_key = v_town)
            ))
          )
      ) t
      GROUP BY t.other_town, CASE WHEN t.other_town THEN t.home_town ELSE lower(t.barangay) END
      ORDER BY t.other_town, min(t.home_town) IS NULL, min(t.barangay) IS NULL, min(t.home_town), min(t.barangay);
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION applicants.report_applicants_by_employment(
  p_from DATE,
  p_to DATE,
  p_municipality TEXT DEFAULT NULL
)
RETURNS TABLE (area TEXT, employed BIGINT, unemployed BIGINT, total BIGINT)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_town TEXT := core.normalize_place(p_municipality);
  v_served BOOLEAN := v_town IS NOT NULL AND v_town = core.current_municipality();
  v_start TIMESTAMPTZ := p_from::TIMESTAMP AT TIME ZONE 'Asia/Manila';
  v_end TIMESTAMPTZ := (p_to + 1)::TIMESTAMP AT TIME ZONE 'Asia/Manila';
BEGIN
  IF p_from IS NULL OR p_to IS NULL OR p_to < p_from THEN
    RAISE EXCEPTION 'Pick a period whose end is on or after its start.' USING ERRCODE = '22023';
  END IF;

  IF v_town IS NULL THEN
    -- Whole province, one row per town; 'agusan del sur' is applicant_municipality's "no town" fallback (035)
    RETURN QUERY
      SELECT
        COALESCE(initcap(t.town), 'Municipality not set'),
        count(*) FILTER (WHERE t.is_employed),
        count(*) FILTER (WHERE NOT t.is_employed),
        count(*)
      FROM (
        SELECT
          nullif(a.municipality_key, 'agusan del sur') AS town,
          COALESCE(a.employment_status, '') = 'Employed' AS is_employed
        FROM applicants.applicants a
        WHERE a.created_at >= v_start
          AND a.created_at < v_end
      ) t
      GROUP BY t.town
      ORDER BY t.town IS NULL, t.town;
  ELSE
    -- One town, one row per barangay however it is spelt ("POBLACION" / "Poblacion"), then other towns
    RETURN QUERY
      SELECT
        CASE
          WHEN bool_or(t.other_town) THEN COALESCE(initcap(min(t.home_town)), 'Municipality not set') || ' (other town)'
          ELSE COALESCE(min(t.barangay), 'Barangay not set')
        END,
        count(*) FILTER (WHERE t.is_employed),
        count(*) FILTER (WHERE NOT t.is_employed),
        count(*)
      FROM (
        SELECT
          a.municipality_key IS DISTINCT FROM v_town AS other_town,
          nullif(a.municipality_key, 'agusan del sur') AS home_town,
          nullif(btrim(COALESCE(a.address ->> 'barangay', a.address ->> 'brgy', '')), '') AS barangay,
          COALESCE(a.employment_status, '') = 'Employed' AS is_employed
        FROM applicants.applicants a
        WHERE a.created_at >= v_start
          AND a.created_at < v_end
          AND (
            a.municipality_key = v_town
            OR (v_served AND (
              a.entered_by_office = v_town
              OR a.id IN (SELECT o.applicant_id FROM applicants.applicant_offices o WHERE o.office_key = v_town)
            ))
          )
      ) t
      GROUP BY t.other_town, CASE WHEN t.other_town THEN t.home_town ELSE lower(t.barangay) END
      ORDER BY t.other_town, min(t.home_town) IS NULL, min(t.barangay) IS NULL, min(t.home_town), min(t.barangay);
  END IF;
END;
$$;

COMMIT;

ANALYZE applicants.applicants;
