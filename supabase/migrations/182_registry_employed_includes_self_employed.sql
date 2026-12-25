-- 182 · Applicant Registry: the Employed filter includes the self-employed
-- The filter (035 → 171) left out employment_type 'Self-employed', so most employed applicants never showed.
-- Employed now means what the reports count as employed (168); Self-Employed still narrows to those only.
-- Everything else is unchanged from 171.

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
        );
  END IF;
END;
$$;
