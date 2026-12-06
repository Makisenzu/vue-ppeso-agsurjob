-- ════════════════════════════════════════════════════════════════════════════
-- 143 · Free Wellness Services: the location in full (municipality, barangay, purok)
-- ════════════════════════════════════════════════════════════════════════════
-- 140 stored where a service is held as typed text (`location`) plus an optional town. It is now the full
-- address: municipality (one of the province's towns), barangay (PSGC, with its code) and purok.
--
--   wellness_services.location  →  purok (existing rows keep their text there), barangay, barangay_code
--   esmdd.save_wellness_service: reads municipality, barangay, barangay_code, purok; all but the code required.
--
-- Depends on 140, 142. Safe to re-run. After applying, re-run `npm run types:gen`.

BEGIN;

ALTER TABLE esmdd.wellness_services
  ADD COLUMN IF NOT EXISTS barangay      TEXT CHECK (barangay IS NULL OR char_length(barangay) <= 120),
  ADD COLUMN IF NOT EXISTS barangay_code TEXT CHECK (barangay_code IS NULL OR char_length(barangay_code) <= 20),
  ADD COLUMN IF NOT EXISTS purok         TEXT CHECK (purok IS NULL OR char_length(purok) <= 120);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'esmdd' AND table_name = 'wellness_services' AND column_name = 'location'
  ) THEN
    EXECUTE 'UPDATE esmdd.wellness_services SET purok = left(location, 120) WHERE purok IS NULL';
    EXECUTE 'ALTER TABLE esmdd.wellness_services DROP COLUMN location';
  END IF;
END;
$$;

COMMENT ON COLUMN esmdd.wellness_services.municipality IS 'The town it is held in (one of the province''s).';
COMMENT ON COLUMN esmdd.wellness_services.barangay IS 'The barangay (PSGC name); barangay_code is its PSGC code.';
COMMENT ON COLUMN esmdd.wellness_services.purok IS 'The purok / sitio (and venue) in the barangay.';

COMMENT ON TABLE esmdd.wellness_services IS
  'Free Wellness Services Provincial PESO holds: categories, title, address (municipality, barangay, purok) with a map pin, and schedule. Demonstrators are in wellness_service_demonstrators.';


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
