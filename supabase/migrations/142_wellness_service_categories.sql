-- ════════════════════════════════════════════════════════════════════════════
-- 142 · Free Wellness Services: a service has one or more categories
-- ════════════════════════════════════════════════════════════════════════════
-- 140 gave each wellness service one category. One service can offer several (e.g. Massage and Haircut at
-- the same venue), so `category` becomes `categories` (a non-empty list of the four). A demonstrator still
-- has one category, and a service lists only demonstrators whose category is one of the service's.
--
--   wellness_services.category TEXT  →  wellness_services.categories TEXT[]  (existing rows keep theirs)
--   trg_wellness_service_demonstrator_category: demonstrator.category = ANY (service.categories)
--   esmdd.save_wellness_service(id, service jsonb, demonstrator ids): reads `categories` (a JSON array) and
--     drops the demonstrators whose category the service no longer has.
--
-- Depends on 140. Safe to re-run. After applying, re-run `npm run types:gen`.

BEGIN;

-- ─── 1. category → categories ───────────────────────────────────────────────

ALTER TABLE esmdd.wellness_services ADD COLUMN IF NOT EXISTS categories TEXT[];

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'esmdd' AND table_name = 'wellness_services' AND column_name = 'category'
  ) THEN
    EXECUTE 'UPDATE esmdd.wellness_services SET categories = ARRAY[category] WHERE categories IS NULL';
    EXECUTE 'ALTER TABLE esmdd.wellness_services DROP COLUMN category';
  END IF;
END;
$$;

ALTER TABLE esmdd.wellness_services ALTER COLUMN categories SET NOT NULL;

ALTER TABLE esmdd.wellness_services DROP CONSTRAINT IF EXISTS wellness_services_categories;
ALTER TABLE esmdd.wellness_services ADD CONSTRAINT wellness_services_categories CHECK (
  cardinality(categories) BETWEEN 1 AND 4
  AND categories <@ ARRAY['Massage', 'Manicure / Pedicure', 'Haircut', 'Rebond']::TEXT[]
);

COMMENT ON COLUMN esmdd.wellness_services.categories IS
  'The categories the service offers (one or more of Massage, Manicure / Pedicure, Haircut, Rebond).';

COMMENT ON TABLE esmdd.wellness_services IS
  'Free Wellness Services Provincial PESO holds: categories, title, location (with a map pin) and schedule. Demonstrators are in wellness_service_demonstrators.';


-- ─── 2. A service lists only demonstrators of one of its categories ─────────

CREATE OR REPLACE FUNCTION esmdd.check_wellness_service_demonstrator_category()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM esmdd.wellness_services s
    JOIN esmdd.wellness_demonstrators d ON d.id = NEW.demonstrator_id
    WHERE s.id = NEW.service_id AND d.category = ANY (s.categories)
  ) THEN
    RAISE EXCEPTION 'A demonstrator''s category must be one of the wellness service''s categories.' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

-- (trg_wellness_service_demonstrator_category from 140 keeps calling this function)


-- ─── 3. Save a service with its demonstrators ───────────────────────────────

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
BEGIN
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
    INSERT INTO esmdd.wellness_services (categories, title, location, municipality, latitude, longitude, starts_at, ends_at, remarks)
    VALUES (
      v_categories,
      btrim(p_service ->> 'title'),
      btrim(p_service ->> 'location'),
      nullif(btrim(p_service ->> 'municipality'), ''),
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
        location = btrim(p_service ->> 'location'),
        municipality = nullif(btrim(p_service ->> 'municipality'), ''),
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
