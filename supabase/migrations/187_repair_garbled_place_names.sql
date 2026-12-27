-- =============================================================================
-- Migration: 187_repair_garbled_place_names.sql
-- Purpose:   The place list behind the address forms (psgc.cloud) sends "ñ" garbled, so "Osmeña", "Santo Niño"
--            or "Parañaque" were saved as "OsmeÃ±a", "Santo NiÃ±o", "ParaÃ±aque". The app now repairs the list
--            as it loads (psgcHelpers); this corrects what is already saved, in every column that holds a place.
--            Triggers stay on, so the search text, town / barangay keys and skill repository follow.
--
-- Only the garbled letters change; nothing else in a row does. Notified events: none (no status changes).
-- Publish the app change together with this one. Safe to re-run.
-- =============================================================================

BEGIN;

DO $$
DECLARE
  -- chr() instead of the letters, so the file's own encoding can't matter
  v_bad_lower  CONSTANT TEXT := chr(195) || chr(177);
  v_bad_upper  CONSTANT TEXT := chr(195) || chr(145);
  v_target RECORD;
BEGIN
  FOR v_target IN
    SELECT c.oid::REGCLASS AS tbl, a.attname AS col, format_type(a.atttypid, a.atttypmod) AS typ
    FROM (VALUES
      ('public', 'barangays', 'name'),
      ('public', 'municipalities', 'name'),
      ('core', 'profiles', 'barangay'),
      ('core', 'profiles', 'geographic'),
      ('applicants', 'applicants', 'address'),
      ('applicants', 'applicants', 'preferred_local_locations'),
      ('applicants', 'registration_link_submissions', 'barangay'),
      ('applicants', 'registration_link_submissions', 'municipality'),
      ('applicants', 'registration_link_submissions', 'payload'),
      ('applicants', 'spes_form', 'municipality'),
      ('applicants', 'spes_form', 'permanent_address'),
      ('applicants', 'spes_form', 'present_address'),
      ('applicants', 'spes_form', 'place_of_birth'),
      ('employers', 'companies', 'company_address'),
      ('employers', 'establishments', 'barangay'),
      ('employers', 'establishments', 'city_municipality'),
      ('employers', 'establishments', 'street'),
      ('employers', 'company_link_submissions', 'city_municipality'),
      ('employers', 'company_link_submissions', 'payload'),
      ('esmdd', 'gip_appointment_records', 'entries'),
      ('esmdd', 'job_fairs', 'location'),
      ('esmdd', 'job_vacancies', 'place_of_work'),
      ('esmdd', 'recruitment_activities', 'city_municipality'),
      ('esmdd', 'recruitment_activities', 'venue'),
      ('esmdd', 'skills_trainings', 'municipality'),
      ('esmdd', 'skills_trainings', 'venue'),
      ('esmdd', 'spes_appointments', 'assigned_barangay'),
      ('esmdd', 'spes_appointments', 'assigned_municipality'),
      ('esmdd', 'wellness_service_beneficiaries', 'barangay'),
      ('esmdd', 'wellness_service_beneficiaries', 'city_municipality'),
      ('esmdd', 'wellness_services', 'barangay'),
      ('esmdd', 'wellness_services', 'municipality')
    ) AS t (sch, tab, col)
    JOIN pg_namespace n ON n.nspname = t.sch
    JOIN pg_class c ON c.relnamespace = n.oid AND c.relname = t.tab AND c.relkind IN ('r', 'p')
    JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = t.col AND NOT a.attisdropped AND a.attgenerated = ''
  LOOP
    -- Through text and back to the column's own type: plain text, a text list or JSON
    EXECUTE format(
      'UPDATE %1$s SET %2$I = replace(replace(%2$I::TEXT, $1, $2), $3, $4)::%3$s '
      'WHERE strpos(%2$I::TEXT, $1) > 0 OR strpos(%2$I::TEXT, $3) > 0',
      v_target.tbl, v_target.col, v_target.typ
    ) USING v_bad_lower, chr(241), v_bad_upper, chr(209);
  END LOOP;
END;
$$;

COMMIT;
