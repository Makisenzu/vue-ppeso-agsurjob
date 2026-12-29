-- 207: hot paths (searches, lists, forms) stay fast with the whole province in the database
--
-- 1. An index on every foreign key that had none.
-- 2. Registry searches use the search and name indexes. The row access rules are checked before a text condition
--    (LIKE and lower() are not "leakproof"), so Postgres could not use those indexes and read every resident instead.
--    Two helpers find the ids with the owner's rights, keeping to the people the caller may see, and the queries
--    on top still go through the access rules.
-- 3. Job fairs, their attendees and hires, recruitment activities and saved GIP appointment records load a page at a time.

-- ─── 1. Foreign keys ───

CREATE INDEX IF NOT EXISTS idx_skill_aliases_created_by ON core.skill_aliases (created_by) WHERE created_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_skill_ignored_keys_created_by ON core.skill_ignored_keys (created_by) WHERE created_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_skills_created_by ON core.skills (created_by) WHERE created_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_company_invitations_accepted_by ON employers.company_invitations (accepted_by) WHERE accepted_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_company_invitations_company_id ON employers.company_invitations (company_id);
CREATE INDEX IF NOT EXISTS idx_company_invitations_invited_by ON employers.company_invitations (invited_by) WHERE invited_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_establishments_created_by ON employers.establishments (created_by) WHERE created_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_establishments_reviewed_by ON employers.establishments (reviewed_by) WHERE reviewed_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_gip_accomplishments_reviewed_by ON esmdd.gip_accomplishments (reviewed_by) WHERE reviewed_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_gip_applicant_documents_uploaded_by ON esmdd.gip_applicant_documents (uploaded_by) WHERE uploaded_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_gip_appointment_records_created_by ON esmdd.gip_appointment_records (created_by) WHERE created_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_gip_appointments_decided_by ON esmdd.gip_appointments (decided_by) WHERE decided_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_job_fair_applicants_recorded_by ON esmdd.job_fair_applicants (recorded_by) WHERE recorded_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_job_fair_attachments_uploaded_by ON esmdd.job_fair_attachments (uploaded_by) WHERE uploaded_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_job_fair_vacancies_created_by ON esmdd.job_fair_vacancies (created_by) WHERE created_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_job_vacancies_created_by ON esmdd.job_vacancies (created_by) WHERE created_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_job_vacancy_application_documents_uploaded_by ON esmdd.job_vacancy_application_documents (uploaded_by) WHERE uploaded_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_job_vacancy_application_shortlists_shortlisted_by ON esmdd.job_vacancy_application_shortlists (shortlisted_by) WHERE shortlisted_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_peso_endorsements_endorsed_by ON esmdd.peso_endorsements (endorsed_by) WHERE endorsed_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_peso_endorsements_establishment_id ON esmdd.peso_endorsements (establishment_id);
CREATE INDEX IF NOT EXISTS idx_peso_endorsements_reviewed_by ON esmdd.peso_endorsements (reviewed_by) WHERE reviewed_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_recruitment_activities_assessed_by ON esmdd.recruitment_activities (assessed_by) WHERE assessed_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_recruitment_activities_cono_issued_by ON esmdd.recruitment_activities (cono_issued_by) WHERE cono_issued_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_recruitment_activities_created_by ON esmdd.recruitment_activities (created_by) WHERE created_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_recruitment_activity_attachments_uploaded_by ON esmdd.recruitment_activity_attachments (uploaded_by) WHERE uploaded_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_recruitment_activity_requirements_checked_by ON esmdd.recruitment_activity_requirements (checked_by) WHERE checked_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_recruitment_activity_vacancies_created_by ON esmdd.recruitment_activity_vacancies (created_by) WHERE created_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_skills_training_attachments_uploaded_by ON esmdd.skills_training_attachments (uploaded_by) WHERE uploaded_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_skills_training_participants_added_by ON esmdd.skills_training_participants (added_by) WHERE added_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_skills_trainings_created_by ON esmdd.skills_trainings (created_by) WHERE created_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_spes_appointments_decided_by ON esmdd.spes_appointments (decided_by) WHERE decided_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_spes_completion_reports_uploaded_by ON esmdd.spes_completion_reports (uploaded_by) WHERE uploaded_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_spes_town_slots_granted_by ON esmdd.spes_town_slots (granted_by) WHERE granted_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_tupad_applicant_documents_uploaded_by ON esmdd.tupad_applicant_documents (uploaded_by) WHERE uploaded_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_wellness_demonstrators_applicant_id ON esmdd.wellness_demonstrators (applicant_id);
CREATE INDEX IF NOT EXISTS idx_wellness_demonstrators_created_by ON esmdd.wellness_demonstrators (created_by) WHERE created_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_wellness_service_beneficiaries_created_by ON esmdd.wellness_service_beneficiaries (created_by) WHERE created_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_wellness_services_created_by ON esmdd.wellness_services (created_by) WHERE created_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_job_posting_media_job_posting_id ON public.job_posting_media (job_posting_id);
CREATE INDEX IF NOT EXISTS idx_job_requirements_job_posting_id ON public.job_requirements (job_posting_id);
CREATE INDEX IF NOT EXISTS idx_job_requirements_requirement_id ON public.job_requirements (requirement_id);
CREATE INDEX IF NOT EXISTS idx_job_application_attachments_job_application_id ON jobs.job_application_attachments (job_application_id);
CREATE INDEX IF NOT EXISTS idx_job_applications_job_posting_id ON jobs.job_applications (job_posting_id);
CREATE INDEX IF NOT EXISTS idx_job_interview_schedules_job_application_id ON jobs.job_interview_schedules (job_application_id);
CREATE INDEX IF NOT EXISTS idx_referrals_job_posting_id ON jobs.referrals (job_posting_id);
CREATE INDEX IF NOT EXISTS idx_referrals_referred_by ON jobs.referrals (referred_by) WHERE referred_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_announcement_media_uploaded_by ON system.announcement_media (uploaded_by) WHERE uploaded_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_announcements_created_by ON system.announcements (created_by) WHERE created_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_api_keys_created_by ON system.api_keys (created_by) WHERE created_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_landing_municipality_logos_updated_by ON system.landing_municipality_logos (updated_by) WHERE updated_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_landing_program_cards_updated_by ON system.landing_program_cards (updated_by) WHERE updated_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_org_chart_positions_updated_by ON system.org_chart_positions (updated_by) WHERE updated_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_org_chart_units_updated_by ON system.org_chart_units (updated_by) WHERE updated_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_peso_achievements_created_by ON system.peso_achievements (created_by) WHERE created_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_peso_news_posts_created_by ON system.peso_news_posts (created_by) WHERE created_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_public_page_heroes_updated_by ON system.public_page_heroes (updated_by) WHERE updated_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_site_contents_created_by ON system.site_contents (created_by) WHERE created_by IS NOT NULL;

-- ─── 2. Registry search ───

-- The caller's jobseekers whose search text has the term (3 letters or more: the index can't look up less). ROWS is low
-- so that Postgres opens the matches by id instead of reading everyone. Keep the branches in line with the SELECT policies on
-- applicants.applicants: provincial PESO, admin and DOLE read everyone, a Municipal PESO its own, an applicant their own.
CREATE OR REPLACE FUNCTION applicants.registry_search_ids(p_term text)
 RETURNS SETOF uuid
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER ROWS 50
 SET search_path TO ''
AS $function$
BEGIN
  IF core.has_role('provincial_peso', 'admin', 'dole') THEN
    RETURN QUERY SELECT a.id FROM applicants.applicants a WHERE a.search_text ILIKE '%' || p_term || '%';
  ELSIF core.has_role('municipal_peso') THEN
    RETURN QUERY
      SELECT a.id FROM applicants.applicants a
      WHERE a.id IN (SELECT o.id FROM applicants.my_office_applicant_ids() o(id))
        AND a.search_text ILIKE '%' || p_term || '%';
  ELSE
    RETURN QUERY SELECT a.id FROM applicants.applicants a WHERE a.profile_id = (SELECT auth.uid()) AND a.search_text ILIKE '%' || p_term || '%';
  END IF;
END;
$function$;

-- The caller's jobseekers with one of these names: [{"surname": "…", "first_name": "…"}, …], capitals and outer spaces ignored
CREATE OR REPLACE FUNCTION applicants.registry_name_match_ids(p_names jsonb)
 RETURNS SETOF uuid
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER ROWS 10
 SET search_path TO ''
AS $function$
DECLARE
  v_ids UUID[];
BEGIN
  SELECT array_agg(DISTINCT a.id) INTO v_ids
  FROM (
    SELECT DISTINCT lower(btrim(x.surname)) AS surname, lower(btrim(x.first_name)) AS first_name
    FROM jsonb_to_recordset(p_names) x(surname text, first_name text)
  ) n
  JOIN applicants.applicants a ON lower(btrim(a.surname)) = n.surname AND lower(btrim(a.first_name)) = n.first_name
  WHERE n.surname <> '' AND n.first_name <> '';

  IF core.has_role('provincial_peso', 'admin', 'dole') THEN
    RETURN QUERY SELECT unnest(v_ids);
  ELSIF core.has_role('municipal_peso') THEN
    RETURN QUERY SELECT i.id FROM unnest(v_ids) i(id) WHERE i.id IN (SELECT o.id FROM applicants.my_office_applicant_ids() o(id));
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION applicants.applicant_registry_page(p_search text DEFAULT NULL::text, p_gender text DEFAULT 'ALL'::text, p_employment_status text DEFAULT 'ALL'::text, p_program text DEFAULT 'ALL'::text, p_municipality text DEFAULT 'ALL'::text, p_entered_by text DEFAULT 'ALL'::text, p_limit integer DEFAULT 10, p_offset integer DEFAULT 0)
 RETURNS TABLE(applicant applicants.applicants, total_count bigint)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
DECLARE
  v_q TEXT := NULLIF(btrim(COALESCE(p_search, '')), '');
  v_limit INT := least(greatest(coalesce(p_limit, 10), 1), 1000);
  v_offset INT := greatest(coalesce(p_offset, 0), 0);
BEGIN
  IF v_q IS NULL THEN
    RETURN QUERY
      WITH matched AS (
        SELECT a.id, a.created_at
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
                AND lower(COALESCE(a.employment_status, 'Unemployed')) NOT LIKE '%unemployed%')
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
          )
      ),
      page AS (
        SELECT m.id, m.created_at FROM matched m
        ORDER BY m.created_at DESC, m.id
        LIMIT v_limit OFFSET v_offset
      )
      SELECT a, (SELECT count(*) FROM matched)
      FROM page p JOIN applicants.applicants a ON a.id = p.id
      ORDER BY p.created_at DESC, p.id;
  ELSIF length(v_q) >= 3 THEN
    -- registry_search_ids uses the trigram index; the access rules still decide which rows come back
    RETURN QUERY
      WITH matched AS (
        SELECT a.id, a.created_at
        FROM applicants.applicants a
        WHERE a.id = ANY (ARRAY(SELECT applicants.registry_search_ids(v_q)))
          AND (
            COALESCE(p_gender, 'ALL') = 'ALL'
            OR (p_gender = 'Male' AND lower(COALESCE(a.sex, '')) LIKE 'm%')
            OR (p_gender = 'Female' AND (lower(COALESCE(a.sex, '')) LIKE 'f%' OR lower(COALESCE(a.sex, '')) = 'woman'))
          )
          AND (
            COALESCE(p_employment_status, 'ALL') = 'ALL'
            OR (p_employment_status = 'Employed'
                AND lower(COALESCE(a.employment_status, 'Unemployed')) LIKE '%employed%'
                AND lower(COALESCE(a.employment_status, 'Unemployed')) NOT LIKE '%unemployed%')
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
          )
      ),
      page AS (
        SELECT m.id, m.created_at FROM matched m
        ORDER BY m.created_at DESC, m.id
        LIMIT v_limit OFFSET v_offset
      )
      SELECT a, (SELECT count(*) FROM matched)
      FROM page p JOIN applicants.applicants a ON a.id = p.id
      ORDER BY p.created_at DESC, p.id;
  ELSE
    -- One or two letters: the index can't look them up
    RETURN QUERY
      WITH matched AS (
        SELECT a.id, a.created_at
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
                AND lower(COALESCE(a.employment_status, 'Unemployed')) NOT LIKE '%unemployed%')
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
          )
      ),
      page AS (
        SELECT m.id, m.created_at FROM matched m
        ORDER BY m.created_at DESC, m.id
        LIMIT v_limit OFFSET v_offset
      )
      SELECT a, (SELECT count(*) FROM matched)
      FROM page p JOIN applicants.applicants a ON a.id = p.id
      ORDER BY p.created_at DESC, p.id;
  END IF;
END;
$function$;

-- Registered jobseekers with these names, for the "already registered" checks; oldest record first
CREATE OR REPLACE FUNCTION applicants.find_registered_names(p_names jsonb)
 RETURNS TABLE(
   id uuid, surname text, first_name text, middle_name text, suffix text, sex text, date_of_birth date, age integer, civil_status text,
   address jsonb, contact_numbers text[], email text, referred_programs text[], entered_by text, created_at timestamptz, updated_at timestamptz
 )
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  SELECT a.id, a.surname, a.first_name, a.middle_name, a.suffix, a.sex, a.date_of_birth, a.age, a.civil_status,
    a.address, a.contact_numbers, a.email, a.referred_programs, a.entered_by, a.created_at, a.updated_at
  FROM applicants.applicants a
  WHERE a.id = ANY (ARRAY(SELECT applicants.registry_name_match_ids(p_names)))
  ORDER BY a.created_at, a.id;
$function$;

-- Jobseekers whose first name or surname has every word (the job fair attendee and hire pickers)
CREATE OR REPLACE FUNCTION applicants.search_registry_names(p_words text[], p_limit integer DEFAULT 20)
 RETURNS TABLE(
   id uuid, profile_id uuid, first_name text, middle_name text, surname text, suffix text, sex text, email text, contact_numbers text[]
 )
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
DECLARE
  -- The longest word narrows the list most; search_text holds both names
  v_word TEXT := (SELECT w FROM unnest(p_words) w ORDER BY length(w) DESC, w LIMIT 1);
  v_limit INT := least(greatest(coalesce(p_limit, 20), 1), 100);
BEGIN
  IF length(v_word) >= 3 THEN
    RETURN QUERY
      SELECT a.id, a.profile_id, a.first_name, a.middle_name, a.surname, a.suffix, a.sex, a.email, a.contact_numbers
      FROM applicants.applicants a
      WHERE a.id = ANY (ARRAY(SELECT applicants.registry_search_ids(v_word)))
        AND NOT EXISTS (
          SELECT 1 FROM unnest(p_words) w
          WHERE NOT (coalesce(a.first_name, '') ILIKE '%' || w || '%' OR coalesce(a.surname, '') ILIKE '%' || w || '%')
        )
      ORDER BY a.surname, a.id
      LIMIT v_limit;
  ELSIF v_word <> '' THEN
    RETURN QUERY
      SELECT a.id, a.profile_id, a.first_name, a.middle_name, a.surname, a.suffix, a.sex, a.email, a.contact_numbers
      FROM applicants.applicants a
      WHERE NOT EXISTS (
          SELECT 1 FROM unnest(p_words) w
          WHERE NOT (coalesce(a.first_name, '') ILIKE '%' || w || '%' OR coalesce(a.surname, '') ILIKE '%' || w || '%')
        )
      ORDER BY a.surname, a.id
      LIMIT v_limit;
  END IF;
END;
$function$;

-- ─── 3. Lists a page at a time ───
-- Each returns {"rows": the page, "total": how many match the filters, "all": how many there are without filters}

CREATE OR REPLACE FUNCTION esmdd.job_fairs_page(
  p_own_town boolean DEFAULT false, p_search text DEFAULT NULL, p_status text DEFAULT NULL, p_limit integer DEFAULT 10, p_offset integer DEFAULT 0
)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  WITH base AS MATERIALIZED (
    -- Everyone reads every job fair; a Municipal PESO's list keeps its own town's
    SELECT f.id, f.start_date,
      (nullif(p_status, '') IS NULL OR lower(f.status) = lower(p_status))
        AND (nullif(btrim(p_search), '') IS NULL OR strpos(lower(f.title), lower(btrim(p_search))) > 0) AS matches
    FROM esmdd.job_fairs f
    WHERE NOT coalesce(p_own_town, false) OR core.normalize_place(f.municipality) = (SELECT core.current_municipality())
  ),
  page AS (
    SELECT b.id, row_number() OVER (ORDER BY b.start_date DESC, b.id) AS pos
    FROM base b WHERE b.matches
    ORDER BY pos
    LIMIT least(greatest(coalesce(p_limit, 10), 1), 100) OFFSET greatest(coalesce(p_offset, 0), 0)
  )
  SELECT jsonb_build_object(
    'rows', coalesce((
      SELECT jsonb_agg(
        to_jsonb(f) || jsonb_build_object('hots', jsonb_build_array(jsonb_build_object('count', (SELECT count(*) FROM esmdd.hots h WHERE h.job_fair_id = f.id))))
        ORDER BY p.pos)
      FROM page p JOIN esmdd.job_fairs f ON f.id = p.id), '[]'::jsonb),
    'total', (SELECT count(*) FROM base b WHERE b.matches),
    'all', (SELECT count(*) FROM base));
$function$;

CREATE OR REPLACE FUNCTION esmdd.job_fair_attendees_page(
  p_job_fair_id uuid, p_search text DEFAULT NULL, p_status text DEFAULT NULL, p_limit integer DEFAULT 10, p_offset integer DEFAULT 0
)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  WITH base AS MATERIALIZED (
    SELECT j.id, j.created_at, n.name,
      (nullif(p_status, '') IS NULL OR lower(j.status) = lower(p_status))
        AND (nullif(btrim(p_search), '') IS NULL OR strpos(n.name, lower(btrim(p_search))) > 0) AS matches
    FROM esmdd.job_fair_applicants j
    LEFT JOIN applicants.applicants a ON a.id = j.applicant_id
    CROSS JOIN LATERAL (
      SELECT lower(concat_ws(' ', nullif(a.first_name, ''), nullif(a.middle_name, ''), nullif(a.surname, ''), nullif(a.suffix, ''))) AS name
    ) n
    WHERE j.job_fair_id = p_job_fair_id
  ),
  page AS (
    SELECT b.id, row_number() OVER (ORDER BY b.name, b.created_at DESC, b.id) AS pos
    FROM base b WHERE b.matches
    ORDER BY pos
    LIMIT least(greatest(coalesce(p_limit, 10), 1), 100) OFFSET greatest(coalesce(p_offset, 0), 0)
  )
  SELECT jsonb_build_object(
    'rows', coalesce((
      SELECT jsonb_agg(
        to_jsonb(j) || jsonb_build_object('applicant', CASE WHEN a.id IS NOT NULL THEN jsonb_build_object(
          'id', a.id, 'profile_id', a.profile_id, 'first_name', a.first_name, 'middle_name', a.middle_name, 'surname', a.surname,
          'suffix', a.suffix, 'sex', a.sex, 'email', a.email, 'contact_numbers', a.contact_numbers) END)
        ORDER BY p.pos)
      FROM page p
      JOIN esmdd.job_fair_applicants j ON j.id = p.id
      LEFT JOIN applicants.applicants a ON a.id = j.applicant_id), '[]'::jsonb),
    'total', (SELECT count(*) FROM base b WHERE b.matches),
    'all', (SELECT count(*) FROM base));
$function$;

-- "employers" lists the companies with hires at the fair, for the filter
CREATE OR REPLACE FUNCTION esmdd.job_fair_hires_page(
  p_job_fair_id uuid, p_search text DEFAULT NULL, p_employer text DEFAULT NULL, p_limit integer DEFAULT 10, p_offset integer DEFAULT 0
)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  WITH base AS MATERIALIZED (
    SELECT h.id, h.hired_date, e.business_name,
      (nullif(p_employer, '') IS NULL OR lower(e.business_name) = lower(p_employer))
        AND (nullif(btrim(p_search), '') IS NULL OR strpos(
          lower(concat_ws(' ', nullif(h.applicant_first_name, ''), nullif(h.applicant_middle_name, ''), nullif(h.applicant_last_name, ''))),
          lower(btrim(p_search))) > 0) AS matches
    FROM esmdd.hots h
    LEFT JOIN esmdd.job_fair_participants jp ON jp.id = h.participant_id
    LEFT JOIN employers.establishments e ON e.id = jp.establishment_id
    WHERE h.job_fair_id = p_job_fair_id
  ),
  page AS (
    SELECT b.id, b.business_name, row_number() OVER (ORDER BY b.hired_date DESC, b.id) AS pos
    FROM base b WHERE b.matches
    ORDER BY pos
    LIMIT least(greatest(coalesce(p_limit, 10), 1), 100) OFFSET greatest(coalesce(p_offset, 0), 0)
  )
  SELECT jsonb_build_object(
    'rows', coalesce((
      SELECT jsonb_agg(
        to_jsonb(h) || jsonb_build_object(
          'job_fair_participants', CASE WHEN p.business_name IS NOT NULL THEN jsonb_build_object('business_name', p.business_name) END,
          'job_vacancies', CASE WHEN v.id IS NOT NULL THEN jsonb_build_object('position_title', v.position_title) END)
        ORDER BY p.pos)
      FROM page p
      JOIN esmdd.hots h ON h.id = p.id
      LEFT JOIN esmdd.job_fair_vacancies jv ON jv.id = h.job_fair_vacancy_id
      LEFT JOIN esmdd.job_vacancies v ON v.id = jv.job_vacancy_id), '[]'::jsonb),
    'total', (SELECT count(*) FROM base b WHERE b.matches),
    'all', (SELECT count(*) FROM base),
    'employers', coalesce((
      SELECT jsonb_agg(x.business_name ORDER BY x.business_name)
      FROM (SELECT DISTINCT b.business_name FROM base b WHERE b.business_name <> '') x), '[]'::jsonb));
$function$;

CREATE OR REPLACE FUNCTION esmdd.recruitment_activities_page(
  p_search text DEFAULT NULL, p_type text DEFAULT NULL, p_status text DEFAULT NULL, p_sort text DEFAULT 'start_date', p_desc boolean DEFAULT true,
  p_limit integer DEFAULT 10, p_offset integer DEFAULT 0
)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  WITH base AS MATERIALIZED (
    SELECT r.id, r.start_date, n.agency_name,
      CASE WHEN p_sort = 'jobOrders' THEN (SELECT count(*) FROM esmdd.recruitment_activity_vacancies v WHERE v.activity_id = r.id) END AS job_orders,
      (nullif(p_type, '') IS NULL OR lower(r.type) = lower(p_type))
        AND (nullif(p_status, '') IS NULL OR lower(r.status) = lower(p_status))
        AND (nullif(btrim(p_search), '') IS NULL OR strpos(lower(n.agency_name), lower(btrim(p_search))) > 0) AS matches
    FROM esmdd.recruitment_activities r
    LEFT JOIN employers.establishments e ON e.id = r.establishment_id
    CROSS JOIN LATERAL (SELECT coalesce(e.business_name, 'Unknown agency') AS agency_name) n
  ),
  page AS (
    SELECT b.id, b.agency_name, row_number() OVER (
      ORDER BY
        CASE WHEN p_sort = 'agency_name' AND NOT p_desc THEN lower(b.agency_name) END,
        CASE WHEN p_sort = 'agency_name' AND p_desc THEN lower(b.agency_name) END DESC,
        CASE WHEN p_sort = 'jobOrders' AND NOT p_desc THEN b.job_orders END,
        CASE WHEN p_sort = 'jobOrders' AND p_desc THEN b.job_orders END DESC,
        CASE WHEN p_sort = 'start_date' AND NOT p_desc THEN b.start_date END,
        b.start_date DESC, b.id
    ) AS pos
    FROM base b WHERE b.matches
    ORDER BY pos
    LIMIT least(greatest(coalesce(p_limit, 10), 1), 100) OFFSET greatest(coalesce(p_offset, 0), 0)
  )
  SELECT jsonb_build_object(
    'rows', coalesce((
      SELECT jsonb_agg(
        to_jsonb(r) || jsonb_build_object(
          'agency_name', p.agency_name,
          'recruitment_activity_requirements', coalesce((
            SELECT jsonb_agg(jsonb_build_object('stage', q.stage, 'is_submitted', q.is_submitted))
            FROM esmdd.recruitment_activity_requirements q WHERE q.activity_id = r.id), '[]'::jsonb),
          'recruitment_activity_vacancies', jsonb_build_array(jsonb_build_object(
            'count', (SELECT count(*) FROM esmdd.recruitment_activity_vacancies v WHERE v.activity_id = r.id))))
        ORDER BY p.pos)
      FROM page p JOIN esmdd.recruitment_activities r ON r.id = p.id), '[]'::jsonb),
    'total', (SELECT count(*) FROM base b WHERE b.matches),
    'all', (SELECT count(*) FROM base));
$function$;

-- p_term and p_period_* match one listed intern: e.g. a renewal in that period
CREATE OR REPLACE FUNCTION esmdd.gip_appointment_records_page(
  p_search text DEFAULT NULL, p_program text DEFAULT NULL, p_term text DEFAULT NULL, p_period_start text DEFAULT NULL, p_period_end text DEFAULT NULL,
  p_sort text DEFAULT NULL, p_desc boolean DEFAULT true, p_limit integer DEFAULT 10, p_offset integer DEFAULT 0
)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  WITH base AS MATERIALIZED (
    SELECT r.id, r.created_at, r.intern_count,
      (nullif(p_program, '') IS NULL OR r.program = p_program)
        AND ((nullif(p_term, '') IS NULL AND p_period_start IS NULL) OR EXISTS (
          SELECT 1 FROM jsonb_array_elements(r.entries) e
          WHERE (nullif(p_term, '') IS NULL OR e ->> 'currentStatus' = p_term)
            AND (p_period_start IS NULL OR (e ->> 'periodStart' = p_period_start AND e ->> 'periodEnd' = p_period_end))))
        AND (nullif(btrim(p_search), '') IS NULL
          OR strpos(lower(r.source_of_funds), lower(btrim(p_search))) > 0
          OR EXISTS (
            SELECT 1 FROM jsonb_array_elements(r.entries) e
            WHERE strpos(lower(e ->> 'name'), lower(btrim(p_search))) > 0
              OR strpos(lower(e ->> 'address'), lower(btrim(p_search))) > 0
              OR strpos(lower(e ->> 'areaOfAssignment'), lower(btrim(p_search))) > 0)) AS matches
    FROM esmdd.gip_appointment_records r
  ),
  page AS (
    SELECT b.id, row_number() OVER (
      ORDER BY
        CASE WHEN p_sort = 'interns' AND NOT p_desc THEN b.intern_count END,
        CASE WHEN p_sort = 'interns' AND p_desc THEN b.intern_count END DESC,
        b.created_at DESC, b.id
    ) AS pos
    FROM base b WHERE b.matches
    ORDER BY pos
    LIMIT least(greatest(coalesce(p_limit, 10), 1), 100) OFFSET greatest(coalesce(p_offset, 0), 0)
  )
  SELECT jsonb_build_object(
    'rows', coalesce((
      SELECT jsonb_agg(to_jsonb(r) - 'office_municipality' ORDER BY p.pos)
      FROM page p JOIN esmdd.gip_appointment_records r ON r.id = p.id), '[]'::jsonb),
    'total', (SELECT count(*) FROM base b WHERE b.matches),
    'all', (SELECT count(*) FROM base));
$function$;

-- The employment periods on the saved records, as printed, for the filter
CREATE OR REPLACE FUNCTION esmdd.gip_appointment_record_periods()
 RETURNS TABLE(period_start text, period_end text)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  SELECT DISTINCT e ->> 'periodStart', e ->> 'periodEnd'
  FROM esmdd.gip_appointment_records r
  CROSS JOIN LATERAL jsonb_array_elements(r.entries) e
  WHERE e ->> 'periodStart' <> '' AND e ->> 'periodEnd' <> '';
$function$;

DO $$
DECLARE
  f REGPROCEDURE;
BEGIN
  FOR f IN
    SELECT p.oid::REGPROCEDURE FROM pg_proc p
    WHERE (p.pronamespace = 'applicants'::REGNAMESPACE
           AND p.proname IN ('registry_search_ids', 'registry_name_match_ids', 'find_registered_names', 'search_registry_names'))
       OR (p.pronamespace = 'esmdd'::REGNAMESPACE
           AND p.proname IN ('job_fairs_page', 'job_fair_attendees_page', 'job_fair_hires_page', 'recruitment_activities_page',
                             'gip_appointment_records_page', 'gip_appointment_record_periods'))
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', f);
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
