-- ════════════════════════════════════════════════════════════════════════════
-- 140 · Free Wellness Services: the services held, their demonstrators
-- ════════════════════════════════════════════════════════════════════════════
-- Provincial PESO holds free wellness services (massage, manicure / pedicure, haircut, rebond). Each one has a
-- category, a title, a location pinned on the map, and a start and end date and time. Its demonstrators are
-- picked from a list PESO keeps, each with the one category they demonstrate.
--
--   esmdd.wellness_services ──< esmdd.wellness_service_demonstrators >── esmdd.wellness_demonstrators
--
-- A service lists only demonstrators of its own category (trg_wellness_service_demonstrator_category).
-- A demonstrator listed on a service can't be deleted, only set inactive (hidden from the picker).
-- The people who availed a service come in a later migration (their fields are not decided yet).
--
--   esmdd.save_wellness_service(id, service jsonb, demonstrator ids)   SECURITY INVOKER: creates (id NULL) or
--     updates a service and replaces its demonstrators in one transaction; returns its id.
--
-- Access Matrix:
--   Resource                         | provincial_peso | municipal_peso / dole / admin | applicant / employer
--   ---------------------------------|-----------------|-------------------------------|---------------------
--   wellness_demonstrators           | full CRUD       | read                          | none
--   wellness_services                | full CRUD       | read                          | none
--   wellness_service_demonstrators   | full CRUD       | read                          | none
--
-- Personal data: a demonstrator's name and contact number, entered by PESO staff for program records.
-- Depends on 034 (core.has_role). Safe to re-run. After applying, re-run `npm run types:gen`.

BEGIN;


-- ─── 1. Tables ──────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS esmdd.wellness_demonstrators (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name       TEXT        NOT NULL CHECK (char_length(btrim(full_name)) BETWEEN 2 AND 120),
  category        TEXT        NOT NULL CHECK (category IN ('Massage', 'Manicure / Pedicure', 'Haircut', 'Rebond')),
  contact_number  TEXT        CHECK (contact_number IS NULL OR char_length(contact_number) <= 30),
  remarks         TEXT        CHECK (remarks IS NULL OR char_length(remarks) <= 500),
  -- Inactive: kept on the services they were listed on, no longer offered in the picker
  is_active       BOOLEAN     NOT NULL DEFAULT true,
  created_by      UUID        REFERENCES auth.users (id) ON DELETE SET NULL DEFAULT auth.uid(),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE esmdd.wellness_demonstrators IS
  'People who demonstrate at Free Wellness Services, each with the one category they demonstrate.';

CREATE INDEX IF NOT EXISTS idx_wellness_demonstrators_category
  ON esmdd.wellness_demonstrators (category, is_active, full_name);

CREATE TABLE IF NOT EXISTS esmdd.wellness_services (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  category      TEXT        NOT NULL CHECK (category IN ('Massage', 'Manicure / Pedicure', 'Haircut', 'Rebond')),
  title         TEXT        NOT NULL CHECK (char_length(btrim(title)) BETWEEN 2 AND 150),
  -- Where it is held, as typed (venue, barangay, town), and its pin on the map
  location      TEXT        NOT NULL CHECK (char_length(btrim(location)) BETWEEN 2 AND 200),
  municipality  TEXT        CHECK (municipality IS NULL OR char_length(municipality) <= 80),
  latitude      DOUBLE PRECISION CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
  longitude     DOUBLE PRECISION CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),
  starts_at     TIMESTAMPTZ NOT NULL,
  ends_at       TIMESTAMPTZ NOT NULL,
  remarks       TEXT        CHECK (remarks IS NULL OR char_length(remarks) <= 1000),
  created_by    UUID        REFERENCES auth.users (id) ON DELETE SET NULL DEFAULT auth.uid(),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT wellness_services_schedule CHECK (ends_at > starts_at),
  -- A pin has both coordinates or neither
  CONSTRAINT wellness_services_pin CHECK ((latitude IS NULL) = (longitude IS NULL))
);

COMMENT ON TABLE esmdd.wellness_services IS
  'Free Wellness Services Provincial PESO holds: category, title, location (with a map pin) and schedule. Demonstrators are in wellness_service_demonstrators.';

CREATE INDEX IF NOT EXISTS idx_wellness_services_starts_at ON esmdd.wellness_services (starts_at DESC);

CREATE TABLE IF NOT EXISTS esmdd.wellness_service_demonstrators (
  service_id       UUID NOT NULL REFERENCES esmdd.wellness_services (id) ON DELETE CASCADE,
  demonstrator_id  UUID NOT NULL REFERENCES esmdd.wellness_demonstrators (id) ON DELETE RESTRICT,
  PRIMARY KEY (service_id, demonstrator_id)
);

CREATE INDEX IF NOT EXISTS idx_wellness_service_demonstrators_demonstrator
  ON esmdd.wellness_service_demonstrators (demonstrator_id);


-- ─── 2. Row upkeep ──────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION esmdd.set_wellness_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_wellness_demonstrators_updated_at ON esmdd.wellness_demonstrators;
CREATE TRIGGER trg_wellness_demonstrators_updated_at
  BEFORE UPDATE ON esmdd.wellness_demonstrators
  FOR EACH ROW EXECUTE FUNCTION esmdd.set_wellness_updated_at();

DROP TRIGGER IF EXISTS trg_wellness_services_updated_at ON esmdd.wellness_services;
CREATE TRIGGER trg_wellness_services_updated_at
  BEFORE UPDATE ON esmdd.wellness_services
  FOR EACH ROW EXECUTE FUNCTION esmdd.set_wellness_updated_at();

-- A service lists only demonstrators of its own category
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
    WHERE s.id = NEW.service_id AND d.category = s.category
  ) THEN
    RAISE EXCEPTION 'A demonstrator must have the same category as the wellness service.' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_wellness_service_demonstrator_category ON esmdd.wellness_service_demonstrators;
CREATE TRIGGER trg_wellness_service_demonstrator_category
  BEFORE INSERT OR UPDATE ON esmdd.wellness_service_demonstrators
  FOR EACH ROW EXECUTE FUNCTION esmdd.check_wellness_service_demonstrator_category();

-- A demonstrator listed on a service keeps its category (otherwise the service would list another category)
CREATE OR REPLACE FUNCTION esmdd.check_wellness_demonstrator_category_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.category IS DISTINCT FROM OLD.category
     AND EXISTS (SELECT 1 FROM esmdd.wellness_service_demonstrators sd WHERE sd.demonstrator_id = NEW.id) THEN
    RAISE EXCEPTION 'This demonstrator is listed on a wellness service, so their category can''t change.' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_wellness_demonstrator_category_change ON esmdd.wellness_demonstrators;
CREATE TRIGGER trg_wellness_demonstrator_category_change
  BEFORE UPDATE OF category ON esmdd.wellness_demonstrators
  FOR EACH ROW EXECUTE FUNCTION esmdd.check_wellness_demonstrator_category_change();


-- ─── 3. Access ──────────────────────────────────────────────────────────────

GRANT SELECT, INSERT, UPDATE, DELETE
  ON esmdd.wellness_demonstrators, esmdd.wellness_services, esmdd.wellness_service_demonstrators TO authenticated;
GRANT ALL ON esmdd.wellness_demonstrators, esmdd.wellness_services, esmdd.wellness_service_demonstrators TO service_role;

ALTER TABLE esmdd.wellness_demonstrators ENABLE ROW LEVEL SECURITY;
ALTER TABLE esmdd.wellness_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE esmdd.wellness_service_demonstrators ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "provincial_peso_all" ON esmdd.wellness_demonstrators;
CREATE POLICY "provincial_peso_all"
  ON esmdd.wellness_demonstrators
  FOR ALL
  TO authenticated
  USING ((SELECT core.has_role('provincial_peso')))
  WITH CHECK ((SELECT core.has_role('provincial_peso')));

DROP POLICY IF EXISTS "oversight_select" ON esmdd.wellness_demonstrators;
CREATE POLICY "oversight_select"
  ON esmdd.wellness_demonstrators
  FOR SELECT
  TO authenticated
  USING ((SELECT core.has_role('municipal_peso', 'dole', 'admin')));

DROP POLICY IF EXISTS "provincial_peso_all" ON esmdd.wellness_services;
CREATE POLICY "provincial_peso_all"
  ON esmdd.wellness_services
  FOR ALL
  TO authenticated
  USING ((SELECT core.has_role('provincial_peso')))
  WITH CHECK ((SELECT core.has_role('provincial_peso')));

DROP POLICY IF EXISTS "oversight_select" ON esmdd.wellness_services;
CREATE POLICY "oversight_select"
  ON esmdd.wellness_services
  FOR SELECT
  TO authenticated
  USING ((SELECT core.has_role('municipal_peso', 'dole', 'admin')));

DROP POLICY IF EXISTS "provincial_peso_all" ON esmdd.wellness_service_demonstrators;
CREATE POLICY "provincial_peso_all"
  ON esmdd.wellness_service_demonstrators
  FOR ALL
  TO authenticated
  USING ((SELECT core.has_role('provincial_peso')))
  WITH CHECK ((SELECT core.has_role('provincial_peso')));

DROP POLICY IF EXISTS "oversight_select" ON esmdd.wellness_service_demonstrators;
CREATE POLICY "oversight_select"
  ON esmdd.wellness_service_demonstrators
  FOR SELECT
  TO authenticated
  USING ((SELECT core.has_role('municipal_peso', 'dole', 'admin')));


-- ─── 4. Save a service with its demonstrators ───────────────────────────────

CREATE OR REPLACE FUNCTION esmdd.save_wellness_service(p_service_id UUID, p_service JSONB, p_demonstrator_ids UUID[])
RETURNS UUID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_id UUID := p_service_id;
  v_category TEXT := btrim(p_service ->> 'category');
  v_ids UUID[];
BEGIN
  -- Only demonstrators on file; the category trigger rejects one of another category
  SELECT array_agg(d.id) INTO v_ids
  FROM esmdd.wellness_demonstrators d
  WHERE d.id = ANY (coalesce(p_demonstrator_ids, '{}'::UUID[]));

  IF coalesce(cardinality(v_ids), 0) = 0 THEN
    RAISE EXCEPTION 'Pick at least one demonstrator.' USING ERRCODE = '22023';
  END IF;

  IF v_id IS NULL THEN
    INSERT INTO esmdd.wellness_services (category, title, location, municipality, latitude, longitude, starts_at, ends_at, remarks)
    VALUES (
      v_category,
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
    -- A new category drops the demonstrators of the old one first
    DELETE FROM esmdd.wellness_service_demonstrators sd
    WHERE sd.service_id = v_id AND NOT (sd.demonstrator_id = ANY (v_ids));

    UPDATE esmdd.wellness_services s
    SET category = v_category,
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
