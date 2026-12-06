-- ════════════════════════════════════════════════════════════════════════════
-- 145 · Free Wellness Services: what each person availed
-- ════════════════════════════════════════════════════════════════════════════
-- A person who availed a wellness service records which of its categories they availed (one or more, e.g.
-- Massage and Haircut at the same service).
--
--   wellness_service_beneficiaries.categories TEXT[]   one or more of the service's categories
--     (existing rows get the service's categories)
--   trg_wellness_beneficiary_categories               only categories the service offers
--   esmdd.save_wellness_service                       a category someone availed can't be dropped from the service
--
-- Depends on 141, 142, 143. Safe to re-run. After applying, re-run `npm run types:gen`.

BEGIN;

ALTER TABLE esmdd.wellness_service_beneficiaries ADD COLUMN IF NOT EXISTS categories TEXT[];

UPDATE esmdd.wellness_service_beneficiaries b
SET categories = s.categories
FROM esmdd.wellness_services s
WHERE s.id = b.service_id AND b.categories IS NULL;

ALTER TABLE esmdd.wellness_service_beneficiaries ALTER COLUMN categories SET NOT NULL;

ALTER TABLE esmdd.wellness_service_beneficiaries DROP CONSTRAINT IF EXISTS wellness_service_beneficiaries_categories;
ALTER TABLE esmdd.wellness_service_beneficiaries ADD CONSTRAINT wellness_service_beneficiaries_categories CHECK (
  cardinality(categories) BETWEEN 1 AND 4
  AND categories <@ ARRAY['Massage', 'Manicure / Pedicure', 'Haircut', 'Rebond']::TEXT[]
);

COMMENT ON COLUMN esmdd.wellness_service_beneficiaries.categories IS
  'What they availed: one or more of the service''s categories.';


-- ─── Only categories the service offers ─────────────────────────────────────

CREATE OR REPLACE FUNCTION esmdd.check_wellness_beneficiary_categories()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM esmdd.wellness_services s
    WHERE s.id = NEW.service_id AND NEW.categories <@ s.categories
  ) THEN
    RAISE EXCEPTION 'Pick only categories this wellness service offers.' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_wellness_beneficiary_categories ON esmdd.wellness_service_beneficiaries;
CREATE TRIGGER trg_wellness_beneficiary_categories
  BEFORE INSERT OR UPDATE OF categories, service_id ON esmdd.wellness_service_beneficiaries
  FOR EACH ROW EXECUTE FUNCTION esmdd.check_wellness_beneficiary_categories();


-- ─── Save a service: keep the categories someone availed ────────────────────

CREATE OR REPLACE FUNCTION esmdd.save_wellness_service(p_service_id UUID, p_service JSONB, p_demonstrator_ids UUID[])
RETURNS UUID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_id UUID := p_service_id;
  v_categories TEXT[];
  v_ids UUID[];
  v_dropped TEXT;
  v_municipality TEXT := nullif(btrim(p_service ->> 'municipality'), '');
  v_barangay TEXT := nullif(btrim(p_service ->> 'barangay'), '');
  v_barangay_code TEXT := nullif(btrim(p_service ->> 'barangay_code'), '');
  v_purok TEXT := nullif(btrim(p_service ->> 'purok'), '');
BEGIN
  IF v_municipality IS NULL OR v_barangay IS NULL OR v_purok IS NULL THEN
    RAISE EXCEPTION 'Enter the municipality, barangay and purok.' USING ERRCODE = '22023';
  END IF;

  -- The categories, once each, in the usual order; the table's CHECK rejects an unknown one
  SELECT array_agg(c.category ORDER BY array_position(ARRAY['Massage', 'Manicure / Pedicure', 'Haircut', 'Rebond'], c.category))
  INTO v_categories
  FROM (
    SELECT DISTINCT btrim(x.value) AS category
    FROM jsonb_array_elements_text(coalesce(p_service -> 'categories', '[]'::JSONB)) AS x (value)
    WHERE btrim(x.value) <> ''
  ) c;

  IF coalesce(cardinality(v_categories), 0) = 0 THEN
    RAISE EXCEPTION 'Pick at least one category.' USING ERRCODE = '22023';
  END IF;

  -- Only demonstrators on file; the category trigger rejects one of another category
  SELECT array_agg(d.id) INTO v_ids
  FROM esmdd.wellness_demonstrators d
  WHERE d.id = ANY (coalesce(p_demonstrator_ids, '{}'::UUID[]));

  IF coalesce(cardinality(v_ids), 0) = 0 THEN
    RAISE EXCEPTION 'Pick at least one demonstrator.' USING ERRCODE = '22023';
  END IF;

  IF v_id IS NULL THEN
    INSERT INTO esmdd.wellness_services (
      categories, title, municipality, barangay, barangay_code, purok, latitude, longitude, starts_at, ends_at, remarks
    )
    VALUES (
      v_categories,
      btrim(p_service ->> 'title'),
      v_municipality,
      v_barangay,
      v_barangay_code,
      v_purok,
      (p_service ->> 'latitude')::DOUBLE PRECISION,
      (p_service ->> 'longitude')::DOUBLE PRECISION,
      (p_service ->> 'starts_at')::TIMESTAMPTZ,
      (p_service ->> 'ends_at')::TIMESTAMPTZ,
      nullif(btrim(p_service ->> 'remarks'), '')
    )
    RETURNING id INTO v_id;
  ELSE
    -- A category someone already availed stays
    SELECT string_agg(DISTINCT x.category, ', ') INTO v_dropped
    FROM esmdd.wellness_service_beneficiaries b
    CROSS JOIN LATERAL unnest(b.categories) AS x (category)
    WHERE b.service_id = v_id AND NOT (x.category = ANY (v_categories));

    IF v_dropped IS NOT NULL THEN
      RAISE EXCEPTION 'People already availed %, so it can''t be removed from this service.', v_dropped USING ERRCODE = '23514';
    END IF;

    -- Demonstrators no longer picked (including those of a category the service dropped) go first
    DELETE FROM esmdd.wellness_service_demonstrators sd
    WHERE sd.service_id = v_id AND NOT (sd.demonstrator_id = ANY (v_ids));

    UPDATE esmdd.wellness_services s
    SET categories = v_categories,
        title = btrim(p_service ->> 'title'),
        municipality = v_municipality,
        barangay = v_barangay,
        barangay_code = v_barangay_code,
        purok = v_purok,
        latitude = (p_service ->> 'latitude')::DOUBLE PRECISION,
        longitude = (p_service ->> 'longitude')::DOUBLE PRECISION,
        starts_at = (p_service ->> 'starts_at')::TIMESTAMPTZ,
        ends_at = (p_service ->> 'ends_at')::TIMESTAMPTZ,
        remarks = nullif(btrim(p_service ->> 'remarks'), '')
    WHERE s.id = v_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'The wellness service could not be updated.' USING ERRCODE = '42501';
    END IF;

    -- A kept demonstrator whose category the service no longer has
    IF EXISTS (
      SELECT 1
      FROM esmdd.wellness_service_demonstrators sd
      JOIN esmdd.wellness_demonstrators d ON d.id = sd.demonstrator_id
      WHERE sd.service_id = v_id AND NOT (d.category = ANY (v_categories))
    ) THEN
      RAISE EXCEPTION 'A demonstrator''s category must be one of the wellness service''s categories.' USING ERRCODE = '23514';
    END IF;
  END IF;

  INSERT INTO esmdd.wellness_service_demonstrators (service_id, demonstrator_id)
  SELECT v_id, x.demonstrator_id FROM unnest(v_ids) AS x (demonstrator_id)
  ON CONFLICT DO NOTHING;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION esmdd.save_wellness_service(UUID, JSONB, UUID[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION esmdd.save_wellness_service(UUID, JSONB, UUID[]) TO authenticated;

COMMIT;
