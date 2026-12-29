-- =============================================================================
-- 202 · Access rules look things up once per query, not once per row
--
-- Many RLS policies called a function with the row's own id ("is this fair in my town?", "is this my company?"),
-- which ran a lookup for every row read: an N+1 inside the database, slow once a table has thousands of rows.
-- They now test the id against a list built once per query. Who can see and change what stays the same.
--
--   1. The lists: one function per old check, SECURITY DEFINER like the checks
--   2. Every policy that called one of those checks reads its list instead (USING only; what may be inserted or
--      saved is still tested row by row, WITH CHECK is untouched)
--   3. esmdd.list_job_fair_events: finds the caller's company once instead of testing every company
--
-- A list never reads the table its policy protects: a new row would be missing from it, so INSERT ... RETURNING
-- would be refused.
-- Run after 201. Safe to run again.
-- =============================================================================

BEGIN;

-- ─── 1. Lists ──────────────────────────────────────────────────────────────────

-- owns_applicant
CREATE OR REPLACE FUNCTION applicants.my_applicant_ids()
RETURNS SETOF UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' ROWS 1 AS $$
  SELECT a.id FROM applicants.applicants a WHERE a.profile_id = auth.uid();
$$;

-- owns_spes_form
CREATE OR REPLACE FUNCTION applicants.my_spes_form_ids()
RETURNS SETOF UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' ROWS 1 AS $$
  SELECT f.id FROM applicants.spes_form f WHERE f.profile_id = auth.uid();
$$;

-- applicant_in_my_municipality
CREATE OR REPLACE FUNCTION applicants.my_office_applicant_ids()
RETURNS SETOF UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT a.id FROM applicants.applicants a WHERE a.municipality_key = ( SELECT core.current_municipality() )
  UNION
  SELECT a.id FROM applicants.applicants a WHERE a.entered_by_office = ( SELECT core.current_municipality() )
  UNION
  SELECT o.applicant_id FROM applicants.applicant_offices o WHERE o.office_key = ( SELECT core.current_municipality() );
$$;

-- is_company_owner
CREATE OR REPLACE FUNCTION employers.my_owned_company_ids()
RETURNS SETOF UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' ROWS 1 AS $$
  SELECT c.id FROM employers.companies c
  WHERE c.profile_id = auth.uid() AND NOT ( SELECT core.is_inactive_account() );
$$;

-- is_company_member
CREATE OR REPLACE FUNCTION employers.my_company_ids()
RETURNS SETOF UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' ROWS 1 AS $$
  SELECT employers.my_owned_company_ids()
  UNION
  SELECT m.company_id FROM employers.company_members m
  WHERE m.profile_id = auth.uid()
    AND coalesce(m.status::TEXT, 'active') IN ('active', 'approved')
    AND NOT ( SELECT core.is_inactive_account() );
$$;

-- can_review_job_vacancy, for a company (staff are allowed by role)
CREATE OR REPLACE FUNCTION esmdd.my_company_vacancy_ids()
RETURNS SETOF UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' ROWS 50 AS $$
  SELECT v.id
  FROM employers.establishments e
  JOIN esmdd.job_vacancies v ON v.establishment_id = e.id
  WHERE e.company_id IN ( SELECT employers.my_company_ids() );
$$;

-- can_read_job_vacancy_application, for the applicant and the company
CREATE OR REPLACE FUNCTION esmdd.my_job_vacancy_application_ids()
RETURNS SETOF UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' ROWS 50 AS $$
  SELECT ja.id FROM esmdd.job_vacancy_applications ja WHERE ja.applicant_id IN ( SELECT applicants.my_applicant_ids() )
  UNION
  SELECT ja.id FROM esmdd.job_vacancy_applications ja WHERE ja.job_vacancy_id IN ( SELECT esmdd.my_company_vacancy_ids() );
$$;

-- job_fair_in_my_town
CREATE OR REPLACE FUNCTION esmdd.my_town_job_fair_ids()
RETURNS SETOF UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' ROWS 50 AS $$
  SELECT f.id FROM esmdd.job_fairs f WHERE core.normalize_place(f.municipality) = ( SELECT core.current_municipality() );
$$;

-- tupad_batch_in_my_town
CREATE OR REPLACE FUNCTION esmdd.my_town_tupad_batch_ids()
RETURNS SETOF UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' ROWS 50 AS $$
  SELECT b.id FROM esmdd.tupad_batch b WHERE core.normalize_place(b.municipality) = ( SELECT core.current_municipality() );
$$;

-- tupad_batch_is_town_run
CREATE OR REPLACE FUNCTION esmdd.town_run_tupad_batch_ids()
RETURNS SETOF UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' ROWS 50 AS $$
  SELECT b.id FROM esmdd.tupad_batch b WHERE b.municipality IS NOT NULL;
$$;

-- tupad_applicant_in_my_town
CREATE OR REPLACE FUNCTION esmdd.my_town_tupad_applicant_ids()
RETURNS SETOF UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT ta.id FROM esmdd.tupad_applicants ta
  WHERE core.normalize_place(ta.office_municipality) = ( SELECT core.current_municipality() );
$$;

-- tupad_applicant_is_town_owned
CREATE OR REPLACE FUNCTION esmdd.town_owned_tupad_applicant_ids()
RETURNS SETOF UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT ta.id FROM esmdd.tupad_applicants ta WHERE ta.office_municipality IS NOT NULL;
$$;

-- tupad_in_my_town
CREATE OR REPLACE FUNCTION esmdd.my_town_tupad_ids()
RETURNS SETOF UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT t.id FROM esmdd.tupad t
  WHERE t.batch_id IN ( SELECT esmdd.my_town_tupad_batch_ids() )
    AND t.tupad_applicant_id IN ( SELECT esmdd.my_town_tupad_applicant_ids() );
$$;

-- tupad_is_provincial
CREATE OR REPLACE FUNCTION esmdd.provincial_tupad_ids()
RETURNS SETOF UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT t.id FROM esmdd.tupad t
  WHERE (t.batch_id IN ( SELECT esmdd.town_run_tupad_batch_ids() )) IS NOT TRUE
    AND (t.tupad_applicant_id IN ( SELECT esmdd.town_owned_tupad_applicant_ids() )) IS NOT TRUE;
$$;

-- job_fair_is_town_run
CREATE OR REPLACE FUNCTION esmdd.town_run_job_fair_ids()
RETURNS SETOF UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' ROWS 50 AS $$
  SELECT f.id FROM esmdd.job_fairs f WHERE f.municipality IS NOT NULL;
$$;

-- my_office_owns_gip_applicant: Provincial PESO owns the rows with no town, a Municipal PESO its town's
CREATE OR REPLACE FUNCTION esmdd.my_office_gip_applicant_ids()
RETURNS SETOF UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT g.id FROM esmdd.gip_applicants g
  WHERE g.office_municipality IS NULL AND ( SELECT core.current_office_key() ) = '#provincial'
  UNION ALL
  SELECT g.id FROM esmdd.gip_applicants g
  WHERE core.normalize_place(g.office_municipality) = ( SELECT core.current_office_key() );
$$;

-- my_office_owns_gip
CREATE OR REPLACE FUNCTION esmdd.my_office_gip_ids()
RETURNS SETOF UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT g.id FROM esmdd.gips g WHERE g.application_id IN ( SELECT esmdd.my_office_gip_applicant_ids() );
$$;

-- my_office_owns_gip_appointment
CREATE OR REPLACE FUNCTION esmdd.my_office_gip_appointment_ids()
RETURNS SETOF UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT ap.id FROM esmdd.gip_appointments ap WHERE ap.gip_id IN ( SELECT esmdd.my_office_gip_ids() );
$$;

-- my_office_owns_spes_form
CREATE OR REPLACE FUNCTION esmdd.my_office_spes_form_ids()
RETURNS SETOF UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT f.id FROM applicants.spes_form f
  WHERE f.office_municipality IS NULL AND ( SELECT core.current_office_key() ) = '#provincial'
  UNION ALL
  SELECT f.id FROM applicants.spes_form f
  WHERE core.normalize_place(f.office_municipality) = ( SELECT core.current_office_key() );
$$;

-- my_office_owns_spes
CREATE OR REPLACE FUNCTION esmdd.my_office_spes_ids()
RETURNS SETOF UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT s.id FROM esmdd.spes s WHERE s.application_id IN ( SELECT esmdd.my_office_spes_form_ids() );
$$;

-- my_office_owns_spes_appointment
CREATE OR REPLACE FUNCTION esmdd.my_office_spes_appointment_ids()
RETURNS SETOF UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT ap.id FROM esmdd.spes_appointments ap WHERE ap.spes_id IN ( SELECT esmdd.my_office_spes_ids() );
$$;

-- my_office_owns_recruitment_activity / _skills_training / _wellness_service / _wellness_demonstrator
CREATE OR REPLACE FUNCTION esmdd.my_office_recruitment_activity_ids()
RETURNS SETOF UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' ROWS 100 AS $$
  SELECT a.id FROM esmdd.recruitment_activities a
  WHERE CASE WHEN ( SELECT core.current_office_key() ) = '#provincial' THEN a.office_municipality IS NULL
             ELSE core.normalize_place(a.office_municipality) = ( SELECT core.current_office_key() ) END;
$$;

CREATE OR REPLACE FUNCTION esmdd.my_office_skills_training_ids()
RETURNS SETOF UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' ROWS 100 AS $$
  SELECT t.id FROM esmdd.skills_trainings t
  WHERE CASE WHEN ( SELECT core.current_office_key() ) = '#provincial' THEN t.office_municipality IS NULL
             ELSE core.normalize_place(t.office_municipality) = ( SELECT core.current_office_key() ) END;
$$;

CREATE OR REPLACE FUNCTION esmdd.my_office_wellness_service_ids()
RETURNS SETOF UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' ROWS 100 AS $$
  SELECT s.id FROM esmdd.wellness_services s
  WHERE CASE WHEN ( SELECT core.current_office_key() ) = '#provincial' THEN s.office_municipality IS NULL
             ELSE core.normalize_place(s.office_municipality) = ( SELECT core.current_office_key() ) END;
$$;

CREATE OR REPLACE FUNCTION esmdd.my_office_wellness_demonstrator_ids()
RETURNS SETOF UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' ROWS 100 AS $$
  SELECT d.id FROM esmdd.wellness_demonstrators d
  WHERE CASE WHEN ( SELECT core.current_office_key() ) = '#provincial' THEN d.office_municipality IS NULL
             ELSE core.normalize_place(d.office_municipality) = ( SELECT core.current_office_key() ) END;
$$;


-- ─── 2. Policies ───────────────────────────────────────────────────────────────

DO $$
DECLARE
  -- old check → its list; "staff" also passes admin and Provincial PESO, as the check did
  v_map CONSTANT JSONB := '{
    "applicants.owns_applicant": "applicants.my_applicant_ids",
    "applicants.owns_spes_form": "applicants.my_spes_form_ids",
    "applicants.applicant_in_my_municipality": "applicants.my_office_applicant_ids",
    "employers.is_company_owner": "employers.my_owned_company_ids",
    "employers.is_company_member": "employers.my_company_ids",
    "esmdd.can_review_job_vacancy": "staff esmdd.my_company_vacancy_ids",
    "esmdd.can_read_job_vacancy_application": "staff esmdd.my_job_vacancy_application_ids",
    "esmdd.job_fair_in_my_town": "esmdd.my_town_job_fair_ids",
    "esmdd.tupad_batch_in_my_town": "esmdd.my_town_tupad_batch_ids",
    "esmdd.tupad_applicant_in_my_town": "esmdd.my_town_tupad_applicant_ids",
    "esmdd.tupad_batch_is_town_run": "esmdd.town_run_tupad_batch_ids",
    "esmdd.tupad_applicant_is_town_owned": "esmdd.town_owned_tupad_applicant_ids",
    "esmdd.tupad_in_my_town": "esmdd.my_town_tupad_ids",
    "esmdd.tupad_is_provincial": "esmdd.provincial_tupad_ids",
    "esmdd.job_fair_is_town_run": "esmdd.town_run_job_fair_ids",
    "esmdd.my_office_owns_gip_applicant": "esmdd.my_office_gip_applicant_ids",
    "esmdd.my_office_owns_gip": "esmdd.my_office_gip_ids",
    "esmdd.my_office_owns_gip_appointment": "esmdd.my_office_gip_appointment_ids",
    "esmdd.my_office_owns_spes_form": "esmdd.my_office_spes_form_ids",
    "esmdd.my_office_owns_spes": "esmdd.my_office_spes_ids",
    "esmdd.my_office_owns_spes_appointment": "esmdd.my_office_spes_appointment_ids",
    "esmdd.my_office_owns_recruitment_activity": "esmdd.my_office_recruitment_activity_ids",
    "esmdd.my_office_owns_skills_training": "esmdd.my_office_skills_training_ids",
    "esmdd.my_office_owns_wellness_service": "esmdd.my_office_wellness_service_ids",
    "esmdd.my_office_owns_wellness_demonstrator": "esmdd.my_office_wellness_demonstrator_ids"
  }';
  r RECORD;
  m RECORD;
  v_new TEXT;
  v_fn TEXT;
  v_list TEXT;
  v_in TEXT;
BEGIN
  -- Names in the policy text come out with their schema
  PERFORM set_config('search_path', '', true);

  FOR r IN
    SELECT n.nspname, c.relname, p.polname, p.polcmd,
           pg_catalog.pg_get_expr(p.polqual, p.polrelid) AS using_expr,
           pg_catalog.pg_get_expr(p.polwithcheck, p.polrelid) AS check_expr
    FROM pg_catalog.pg_policy p
    JOIN pg_catalog.pg_class c ON c.oid = p.polrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname IN ('core', 'applicants', 'employers', 'esmdd') AND p.polqual IS NOT NULL
  LOOP
    v_new := r.using_expr;
    FOR m IN SELECT key, value FROM pg_catalog.jsonb_each_text(v_map) LOOP
      v_fn := pg_catalog.replace(m.key, '.', '\.');
      v_list := pg_catalog.regexp_replace(m.value, '^staff ', '');
      v_in := '(\1 IN ( SELECT ' || v_list || '()))';
      IF m.value LIKE 'staff %' THEN
        v_in := '(( SELECT core.has_role(''admin'', ''provincial_peso'')) OR ' || v_in || ')';
      END IF;
      -- ( SELECT check(id) AS check) ran per row too: drop the wrapper
      v_new := pg_catalog.regexp_replace(v_new, '\( SELECT ' || v_fn || '\(([\w.]+)\) AS \w+\)', v_in, 'g');
      -- An empty id is not in any list: "not in the list" must still be true for it
      v_new := pg_catalog.regexp_replace(v_new, '\(NOT ' || v_fn || '\(([\w.]+)\)\)', '((' || v_in || ') IS NOT TRUE)', 'g');
      v_new := pg_catalog.regexp_replace(v_new, v_fn || '\(([\w.]+)\)', v_in, 'g');
    END LOOP;

    IF v_new IS DISTINCT FROM r.using_expr THEN
      EXECUTE pg_catalog.format('ALTER POLICY %I ON %I.%I USING (%s)', r.polname, r.nspname, r.relname, v_new)
        -- Without its own WITH CHECK a policy saves by its USING: keep the row-by-row test for that
        || CASE WHEN r.check_expr IS NULL AND r.polcmd IN ('*', 'w')
             THEN pg_catalog.format(' WITH CHECK (%s)', r.using_expr) ELSE '' END;
    END IF;
  END LOOP;
END;
$$;


-- ─── 3. Job fair list ──────────────────────────────────────────────────────────

DO $$
DECLARE
  v_old CONSTANT TEXT := 'e.company_id IS NOT NULL AND employers.is_company_member(e.company_id)';
  v_def TEXT;
BEGIN
  SELECT pg_get_functiondef(p.oid) INTO v_def
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'esmdd' AND p.proname = 'list_job_fair_events';
  IF position(v_old IN v_def) > 0 THEN
    EXECUTE replace(v_def, v_old, 'e.company_id IN ( SELECT employers.my_company_ids() )');
  END IF;
END;
$$;


-- ─── 4. Grants ─────────────────────────────────────────────────────────────────

DO $$
DECLARE
  v_name TEXT;
BEGIN
  FOREACH v_name IN ARRAY ARRAY[
    'applicants.my_applicant_ids', 'applicants.my_spes_form_ids', 'applicants.my_office_applicant_ids',
    'employers.my_owned_company_ids', 'employers.my_company_ids',
    'esmdd.my_company_vacancy_ids', 'esmdd.my_job_vacancy_application_ids', 'esmdd.my_town_job_fair_ids',
    'esmdd.my_town_tupad_batch_ids', 'esmdd.town_run_tupad_batch_ids', 'esmdd.my_town_tupad_applicant_ids',
    'esmdd.town_owned_tupad_applicant_ids', 'esmdd.my_town_tupad_ids', 'esmdd.provincial_tupad_ids',
    'esmdd.town_run_job_fair_ids', 'esmdd.my_office_gip_applicant_ids', 'esmdd.my_office_gip_ids',
    'esmdd.my_office_gip_appointment_ids', 'esmdd.my_office_spes_form_ids', 'esmdd.my_office_spes_ids',
    'esmdd.my_office_spes_appointment_ids', 'esmdd.my_office_recruitment_activity_ids',
    'esmdd.my_office_skills_training_ids', 'esmdd.my_office_wellness_service_ids',
    'esmdd.my_office_wellness_demonstrator_ids'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s() FROM PUBLIC, anon', v_name);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s() TO authenticated', v_name);
  END LOOP;
END;
$$;

COMMIT;
