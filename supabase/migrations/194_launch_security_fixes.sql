-- =============================================================================
-- Migration: 194_launch_security_fixes.sql
-- Purpose:   Closes the access gaps found before the January 4, 2027 launch:
--   1. core.get_user_emails() can no longer be called (it returned every account's email, even signed out)
--   2. Deactivated accounts lose their role in the database too, not only on the website
--   3. A document row can only point at a file in the uploader's own folder
--   4. Municipal PESO sees and removes files, profiles and requirements of its own applicants and companies only
--   5. A reviewed document can't be overwritten; uploading another copy sends it back for review
--   6. A company account can link a PESO-encoded Form 2 only with its TIN (or its name, when it has no TIN)
--   7. The documents and templates buckets accept only the file types the app uses
--
-- RLS: replaces policies on core.profiles, core.profile_media, applicants.applicant_requirements,
--      applicants.applicant_requirement_media and storage.objects (documents). Provincial PESO, DOLE, admin,
--      applicant and company access is otherwise unchanged.
-- Notified events: an applicant replacing a reviewed document gets the usual "back under review" notice (existing trigger).
-- Depends on 034, 074, 079, 171, 184. Safe to re-run.
-- =============================================================================

BEGIN;

-- ─── 1. Email list ───

REVOKE EXECUTE ON FUNCTION core.get_user_emails() FROM PUBLIC, anon, authenticated;

-- ─── 2. Deactivated accounts ───

CREATE OR REPLACE FUNCTION core.has_role(VARIADIC p_roles text[])
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM core.profiles
    WHERE id = auth.uid()
      AND role::TEXT = ANY (p_roles)
      AND status::TEXT IS DISTINCT FROM 'inactive'
  );
$function$;

CREATE OR REPLACE FUNCTION core.current_municipality()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT core.normalize_place(p.geographic)
  FROM core.profiles p
  WHERE p.id = auth.uid()
    AND p.role::TEXT = 'municipal_peso'
    AND p.status::TEXT IS DISTINCT FROM 'inactive';
$function$;

CREATE OR REPLACE FUNCTION core.current_municipality_name()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT nullif(trim(p.geographic), '')
  FROM core.profiles p
  WHERE p.id = auth.uid()
    AND p.role::TEXT = 'municipal_peso'
    AND p.status::TEXT IS DISTINCT FROM 'inactive';
$function$;

CREATE OR REPLACE FUNCTION core.current_office_key()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT CASE p.role::TEXT
           WHEN 'provincial_peso' THEN '#provincial'
           WHEN 'municipal_peso' THEN core.normalize_place(p.geographic)
         END
  FROM core.profiles p
  WHERE p.id = auth.uid()
    AND p.status::TEXT IS DISTINCT FROM 'inactive';
$function$;

-- An inactive admin could otherwise set its own status back
CREATE OR REPLACE FUNCTION core.guard_profile_privileged_columns()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
  v_is_trusted BOOLEAN;
BEGIN
  v_is_trusted :=
    auth.role() = 'service_role'
    OR session_user IN ('postgres', 'supabase_admin')
    OR EXISTS (
      SELECT 1 FROM core.profiles
      WHERE id = auth.uid()
        AND role::TEXT = 'admin'
        AND status::TEXT IS DISTINCT FROM 'inactive'
    );

  IF v_is_trusted THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF current_setting('agsurjobs.accepting_company_invitation', true) = 'on'
       AND NEW.id = auth.uid()
       AND NEW.role::TEXT = 'company_member' THEN
      RETURN NEW;
    END IF;

    IF NEW.role IS NULL OR NEW.role::TEXT NOT IN ('applicant', 'company_owner') THEN
      NEW.role := 'applicant';
    END IF;
    NEW.status := 'pending';
    RETURN NEW;
  END IF;

  IF pg_trigger_depth() > 1 THEN
    RETURN NEW;
  END IF;

  -- Locking / unlocking a member account (employers.set_member_account_access): status only
  IF current_setting('agsurjobs.company_member_access', true) = 'on'
     AND OLD.role::TEXT = 'company_member'
     AND NEW.role IS NOT DISTINCT FROM OLD.role THEN
    RETURN NEW;
  END IF;

  IF NEW.role IS DISTINCT FROM OLD.role OR NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'Not allowed to change account role or status.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  -- The town a Municipal PESO manages is set by admin only
  IF OLD.role::TEXT = 'municipal_peso'
     AND (
       NEW.geographic IS DISTINCT FROM OLD.geographic
       OR NEW.province IS DISTINCT FROM OLD.province
       OR NEW.region IS DISTINCT FROM OLD.region
     ) THEN
    RAISE EXCEPTION 'Not allowed to change the municipality of a Municipal PESO account.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION core.is_inactive_account()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS (SELECT 1 FROM core.profiles WHERE id = auth.uid() AND status::TEXT = 'inactive');
$function$;

CREATE OR REPLACE FUNCTION employers.is_company_owner(p_company_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM employers.companies
    WHERE id = p_company_id
      AND profile_id = auth.uid()
  ) AND NOT core.is_inactive_account();
$function$;

CREATE OR REPLACE FUNCTION employers.is_company_member(p_company_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT employers.is_company_owner(p_company_id)
      OR (EXISTS (
        SELECT 1 FROM employers.company_members
        WHERE company_id = p_company_id
          AND profile_id = auth.uid()
          AND COALESCE(status::TEXT, 'active') IN ('active', 'approved')
      ) AND NOT core.is_inactive_account());
$function$;

-- ─── 3. Document rows point at the uploader's own files ───

-- Storage opens a file to whoever can read a row with its path, so a made-up path would open someone else's file.
-- Provincial PESO and admin already read every document; no signed-in user means a script or the service role.
CREATE OR REPLACE FUNCTION core.guard_document_path()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NEW.path IS NULL OR (TG_OP = 'UPDATE' AND NEW.path IS NOT DISTINCT FROM OLD.path) THEN
    RETURN NEW;
  END IF;
  IF split_part(NEW.path, '/', 1) <> auth.uid()::TEXT AND NOT core.has_role('provincial_peso', 'admin') THEN
    RAISE EXCEPTION 'Attach a file from your own uploads.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$function$;

DO $do$
DECLARE
  v_table TEXT;
BEGIN
  FOREACH v_table IN ARRAY ARRAY[
    'applicants.applicant_requirement_media', 'employers.employer_requirement_files',
    'esmdd.spes_completion_reports', 'esmdd.tupad_applicant_documents',
    'esmdd.gip_applicant_documents', 'esmdd.job_vacancy_application_documents'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_guard_document_path ON %s', v_table);
    EXECUTE format('CREATE TRIGGER trg_guard_document_path BEFORE INSERT OR UPDATE OF path ON %s FOR EACH ROW EXECUTE FUNCTION core.guard_document_path()', v_table);
    EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON %s (path)', 'idx_' || split_part(v_table, '.', 2) || '_path', v_table);
  END LOOP;
END;
$do$;

CREATE INDEX IF NOT EXISTS idx_gip_accomplishments_file_path ON esmdd.gip_accomplishments (file_path);

-- ─── 4. Municipal PESO: its own applicants and companies ───

-- Its applicants (their town, entered by or shared with the office) and its companies' owners
CREATE OR REPLACE FUNCTION core.account_in_my_office(p_profile_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT applicants.profile_in_my_municipality(p_profile_id)
    OR EXISTS (
      SELECT 1 FROM employers.companies c
      WHERE c.profile_id = p_profile_id
        AND c.id IN (SELECT employers.my_office_company_ids())
    );
$function$;

DROP POLICY IF EXISTS peso_select ON core.profiles;
DROP POLICY IF EXISTS provincial_peso_select ON core.profiles;
CREATE POLICY provincial_peso_select ON core.profiles
FOR SELECT TO authenticated
USING (( SELECT core.has_role('provincial_peso') ));

-- PESO office accounts stay visible: their names show on endorsements and reviews
DROP POLICY IF EXISTS municipal_peso_select ON core.profiles;
CREATE POLICY municipal_peso_select ON core.profiles
FOR SELECT TO authenticated
USING (
  ( SELECT core.has_role('municipal_peso') )
  AND (role::TEXT IN ('provincial_peso', 'municipal_peso') OR core.account_in_my_office(id))
);

DROP POLICY IF EXISTS peso_update_applicants ON core.profiles;
CREATE POLICY peso_update_applicants ON core.profiles
FOR UPDATE TO authenticated
USING (
  role::TEXT = 'applicant'
  AND (
    ( SELECT core.has_role('provincial_peso') )
    OR (( SELECT core.has_role('municipal_peso') ) AND applicants.profile_in_my_municipality(id))
  )
)
WITH CHECK (
  role::TEXT = 'applicant'
  AND (
    ( SELECT core.has_role('provincial_peso') )
    OR (( SELECT core.has_role('municipal_peso') ) AND applicants.profile_in_my_municipality(id))
  )
);

DROP POLICY IF EXISTS peso_select ON core.profile_media;
CREATE POLICY peso_select ON core.profile_media
FOR SELECT TO authenticated
USING (
  ( SELECT core.has_role('provincial_peso') )
  OR (( SELECT core.has_role('municipal_peso') ) AND core.account_in_my_office(profile_id))
);

-- SPES forms the office may open follow their own policies (applicants.spes_form)
DROP POLICY IF EXISTS peso_all ON applicants.applicant_requirements;
DROP POLICY IF EXISTS provincial_peso_all ON applicants.applicant_requirements;
CREATE POLICY provincial_peso_all ON applicants.applicant_requirements
FOR ALL TO authenticated
USING (( SELECT core.has_role('provincial_peso') ))
WITH CHECK (( SELECT core.has_role('provincial_peso') ));

DROP POLICY IF EXISTS municipal_peso_all ON applicants.applicant_requirements;
CREATE POLICY municipal_peso_all ON applicants.applicant_requirements
FOR ALL TO authenticated
USING (
  ( SELECT core.has_role('municipal_peso') )
  AND (
    applicants.profile_in_my_municipality(profile_id)
    OR (spes_form_id IS NOT NULL AND EXISTS (SELECT 1 FROM applicants.spes_form f WHERE f.id = spes_form_id))
  )
)
WITH CHECK (
  ( SELECT core.has_role('municipal_peso') )
  AND (
    applicants.profile_in_my_municipality(profile_id)
    OR (spes_form_id IS NOT NULL AND EXISTS (SELECT 1 FROM applicants.spes_form f WHERE f.id = spes_form_id))
  )
);

DROP POLICY IF EXISTS peso_all ON applicants.applicant_requirement_media;
DROP POLICY IF EXISTS provincial_peso_all ON applicants.applicant_requirement_media;
CREATE POLICY provincial_peso_all ON applicants.applicant_requirement_media
FOR ALL TO authenticated
USING (( SELECT core.has_role('provincial_peso') ))
WITH CHECK (( SELECT core.has_role('provincial_peso') ));

-- The requirement's own policy decides which ones the office reaches
DROP POLICY IF EXISTS municipal_peso_all ON applicants.applicant_requirement_media;
CREATE POLICY municipal_peso_all ON applicants.applicant_requirement_media
FOR ALL TO authenticated
USING (
  ( SELECT core.has_role('municipal_peso') )
  AND EXISTS (SELECT 1 FROM applicants.applicant_requirements r WHERE r.id = applicant_requirement_id)
)
WITH CHECK (
  ( SELECT core.has_role('municipal_peso') )
  AND EXISTS (SELECT 1 FROM applicants.applicant_requirements r WHERE r.id = applicant_requirement_id)
);

-- Files: documents/<account id>/<file>
CREATE OR REPLACE FUNCTION core.document_in_my_office(p_path text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT CASE
    WHEN split_part(p_path, '/', 1) ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' THEN (
      applicants.profile_in_my_municipality(split_part(p_path, '/', 1)::UUID)
      OR EXISTS (
        SELECT 1 FROM employers.companies c
        WHERE c.profile_id = split_part(p_path, '/', 1)::UUID
          AND c.id IN (SELECT employers.my_office_company_ids())
      )
    )
    ELSE false
  END;
$function$;

DROP POLICY IF EXISTS documents_peso_select ON storage.objects;
CREATE POLICY documents_peso_select ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'documents'
  AND (
    ( SELECT core.has_role('provincial_peso') )
    OR (( SELECT core.has_role('municipal_peso') ) AND core.document_in_my_office(name))
  )
);

DROP POLICY IF EXISTS documents_peso_delete ON storage.objects;
CREATE POLICY documents_peso_delete ON storage.objects
FOR DELETE TO authenticated
USING (
  bucket_id = 'documents'
  AND (
    ( SELECT core.has_role('provincial_peso') )
    OR (( SELECT core.has_role('municipal_peso') ) AND core.document_in_my_office(name))
  )
);

-- Whoever may read the row may open its file. GIP and company files were only reachable through the
-- province-wide rule above
DROP POLICY IF EXISTS documents_linked_select ON storage.objects;
CREATE POLICY documents_linked_select ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'documents'
  AND (
    EXISTS (SELECT 1 FROM applicants.applicant_requirement_media m WHERE m.path = objects.name)
    OR EXISTS (SELECT 1 FROM esmdd.spes_completion_reports r WHERE r.path = objects.name)
    OR EXISTS (SELECT 1 FROM esmdd.tupad_applicant_documents d WHERE d.path = objects.name)
    OR (
      ( SELECT core.has_role('municipal_peso') )
      AND (
        EXISTS (SELECT 1 FROM esmdd.gip_applicant_documents g WHERE g.path = objects.name)
        OR EXISTS (SELECT 1 FROM esmdd.gip_accomplishments ga WHERE ga.file_path = objects.name)
        OR EXISTS (SELECT 1 FROM employers.employer_requirement_files f WHERE f.path = objects.name)
      )
    )
  )
);

-- ─── 5. Reviewed documents ───

-- A new copy of a reviewed account document goes back for review. SPES files follow their form's status
CREATE OR REPLACE FUNCTION applicants.review_replaced_requirement()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT core.has_role('admin', 'provincial_peso', 'municipal_peso') THEN
    UPDATE applicants.applicant_requirements
    SET status = 'pending', status_remarks = NULL
    WHERE id = NEW.applicant_requirement_id
      AND spes_form_id IS NULL
      AND status::TEXT IS DISTINCT FROM 'pending';
  END IF;
  RETURN NULL;
END;
$function$;

DROP TRIGGER IF EXISTS trg_review_replaced_requirement ON applicants.applicant_requirement_media;
CREATE TRIGGER trg_review_replaced_requirement
AFTER INSERT OR UPDATE OF path, applicant_requirement_id ON applicants.applicant_requirement_media
FOR EACH ROW EXECUTE FUNCTION applicants.review_replaced_requirement();

-- True while the file is attached to something its owner may no longer change
CREATE OR REPLACE FUNCTION core.is_document_locked(p_path text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS (
      SELECT 1
      FROM applicants.applicant_requirement_media m
      JOIN applicants.applicant_requirements r ON r.id = m.applicant_requirement_id
      WHERE m.path = p_path
        AND (
          r.status::TEXT = 'approved'
          OR (r.spes_form_id IS NOT NULL AND NOT applicants.can_edit_spes_form(r.spes_form_id))
        )
    )
    OR EXISTS (
      SELECT 1
      FROM employers.employer_requirement_files f
      JOIN employers.employer_requirements r ON r.id = f.employer_requirement_id
      WHERE f.path = p_path AND r.status::TEXT = 'approved'
    )
    OR EXISTS (
      SELECT 1 FROM esmdd.tupad_applicant_documents d
      WHERE d.path = p_path AND NOT esmdd.can_edit_own_tupad_application(d.tupad_applicant_id)
    )
    OR EXISTS (
      SELECT 1 FROM esmdd.gip_applicant_documents g
      WHERE g.path = p_path AND NOT esmdd.can_edit_own_gip_application(g.gip_applicant_id)
    )
    OR EXISTS (
      SELECT 1 FROM esmdd.job_vacancy_application_documents j
      WHERE j.path = p_path AND NOT esmdd.can_edit_own_job_vacancy_application(j.application_id)
    )
    OR EXISTS (
      SELECT 1 FROM esmdd.gip_accomplishments ga
      WHERE ga.file_path = p_path AND ga.status = 'Reviewed'
    );
$function$;

DROP POLICY IF EXISTS documents_owner_all ON storage.objects;
DROP POLICY IF EXISTS documents_owner_select ON storage.objects;
CREATE POLICY documents_owner_select ON storage.objects
FOR SELECT TO authenticated
USING (bucket_id = 'documents' AND (storage.foldername(name))[1] = ( SELECT auth.uid() )::TEXT);

DROP POLICY IF EXISTS documents_owner_insert ON storage.objects;
CREATE POLICY documents_owner_insert ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'documents' AND (storage.foldername(name))[1] = ( SELECT auth.uid() )::TEXT);

DROP POLICY IF EXISTS documents_owner_update ON storage.objects;
CREATE POLICY documents_owner_update ON storage.objects
FOR UPDATE TO authenticated
USING (bucket_id = 'documents' AND (storage.foldername(name))[1] = ( SELECT auth.uid() )::TEXT AND NOT core.is_document_locked(name))
WITH CHECK (bucket_id = 'documents' AND (storage.foldername(name))[1] = ( SELECT auth.uid() )::TEXT);

DROP POLICY IF EXISTS documents_owner_delete ON storage.objects;
CREATE POLICY documents_owner_delete ON storage.objects
FOR DELETE TO authenticated
USING (bucket_id = 'documents' AND (storage.foldername(name))[1] = ( SELECT auth.uid() )::TEXT AND NOT core.is_document_locked(name));

-- ─── 6. Linking a PESO-encoded establishment ───

-- Same first 9 TIN digits (the rest is the branch); by name only while PESO has no TIN for it
CREATE OR REPLACE FUNCTION employers.is_same_establishment(p_tin text, p_name text, p_given_tin text, p_given_name text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  SELECT CASE
    WHEN regexp_replace(coalesce(p_tin, ''), '\D', '', 'g') <> '' THEN
      length(regexp_replace(coalesce(p_given_tin, ''), '\D', '', 'g')) >= 9
      AND left(regexp_replace(p_tin, '\D', '', 'g'), 9) = left(regexp_replace(p_given_tin, '\D', '', 'g'), 9)
    ELSE
      length(btrim(coalesce(p_given_name, ''))) >= 3
      AND lower(btrim(coalesce(p_name, ''))) = lower(btrim(p_given_name))
  END;
$function$;

CREATE OR REPLACE FUNCTION employers.find_unclaimed_establishments(p_tin text, p_business_name text)
 RETURNS TABLE(id uuid, business_name text, trade_name text, city_municipality text, province text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT e.id, e.business_name, e.trade_name, e.city_municipality, e.province
  FROM employers.establishments e
  WHERE e.company_id IS NULL
    AND employers.is_same_establishment(e.tin, e.business_name, p_tin, p_business_name)
  ORDER BY e.business_name
  LIMIT 5;
$function$;

CREATE OR REPLACE FUNCTION employers.register_company_establishment(p_company_id uuid, p_form jsonb, p_establishment_id uuid DEFAULT NULL::uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_form employers.establishments;
  v_id UUID;
BEGIN
  IF auth.uid() IS NULL OR p_company_id IS NULL OR NOT employers.is_company_owner(p_company_id) THEN
    RAISE EXCEPTION 'Only the company owner can register its establishment' USING ERRCODE = '42501';
  END IF;
  IF EXISTS (SELECT 1 FROM employers.establishments WHERE company_id = p_company_id) THEN
    RAISE EXCEPTION 'This company already has an NSRP Form 2.' USING ERRCODE = '23505';
  END IF;

  v_form := jsonb_populate_record(NULL::employers.establishments, p_form);

  v_form.tin := btrim(coalesce(v_form.tin, ''));
  IF v_form.tin = '' THEN
    RAISE EXCEPTION 'TIN is required.' USING ERRCODE = '23502';
  END IF;
  IF v_form.tin !~ '^\d{3}-?\d{3}-?\d{3}(-?\d{3,5})?$' THEN
    RAISE EXCEPTION 'Enter a valid TIN, e.g. 123-456-789-000.' USING ERRCODE = '22023';
  END IF;

  IF p_establishment_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM employers.establishments e
      WHERE e.id = p_establishment_id
        AND employers.is_same_establishment(e.tin, e.business_name, v_form.tin, v_form.business_name)
    ) THEN
      RAISE EXCEPTION 'The TIN does not match that establishment. Contact PESO.' USING ERRCODE = '42501';
    END IF;

    UPDATE employers.establishments e
    SET company_id = p_company_id,
        business_name = v_form.business_name,
        trade_name = v_form.trade_name,
        acronym = v_form.acronym,
        tin = v_form.tin,
        employer_category = v_form.employer_category,
        public_employer_type = v_form.public_employer_type,
        private_employer_type = v_form.private_employer_type,
        is_main_office = coalesce(v_form.is_main_office, e.is_main_office),
        total_workforce = v_form.total_workforce,
        industry_line = v_form.industry_line,
        street = v_form.street,
        barangay = v_form.barangay,
        city_municipality = v_form.city_municipality,
        province = v_form.province,
        owner_president_name = v_form.owner_president_name,
        contact_person_name = v_form.contact_person_name,
        contact_person_position = v_form.contact_person_position,
        telephone_number = v_form.telephone_number,
        mobile_number = v_form.mobile_number,
        fax_number = v_form.fax_number,
        email_address = v_form.email_address
    WHERE e.id = p_establishment_id
      AND e.company_id IS NULL
    RETURNING e.id INTO v_id;

    IF v_id IS NULL THEN
      RAISE EXCEPTION 'That establishment is already linked to another account. Contact PESO.' USING ERRCODE = 'P0002';
    END IF;
    RETURN v_id;
  END IF;

  INSERT INTO employers.establishments (
    company_id, business_name, trade_name, acronym, tin, employer_category, public_employer_type,
    private_employer_type, is_main_office, total_workforce, industry_line, street, barangay,
    city_municipality, province, owner_president_name, contact_person_name, contact_person_position,
    telephone_number, mobile_number, fax_number, email_address
  )
  VALUES (
    p_company_id, v_form.business_name, v_form.trade_name, v_form.acronym, v_form.tin,
    v_form.employer_category, v_form.public_employer_type, v_form.private_employer_type,
    coalesce(v_form.is_main_office, true), v_form.total_workforce, v_form.industry_line, v_form.street,
    v_form.barangay, v_form.city_municipality, v_form.province, v_form.owner_president_name,
    v_form.contact_person_name, v_form.contact_person_position, v_form.telephone_number,
    v_form.mobile_number, v_form.fax_number, v_form.email_address
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$function$;

-- ─── 7. Accepted file types ───

UPDATE storage.buckets
SET allowed_mime_types = ARRAY[
  'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/jpeg', 'image/jpg', 'image/png', 'image/webp'
]
WHERE id = 'documents';

UPDATE storage.buckets
SET allowed_mime_types = ARRAY[
  'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'image/jpeg', 'image/jpg', 'image/png'
]
WHERE id = 'templates';

-- ─── Grants ───

REVOKE ALL ON FUNCTION core.is_inactive_account(), core.account_in_my_office(uuid), core.document_in_my_office(text),
  core.is_document_locked(text), core.guard_document_path(), applicants.review_replaced_requirement(),
  employers.is_same_establishment(text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.is_inactive_account(), core.account_in_my_office(uuid), core.document_in_my_office(text),
  core.is_document_locked(text), employers.is_same_establishment(text, text, text, text) TO authenticated;

COMMIT;
