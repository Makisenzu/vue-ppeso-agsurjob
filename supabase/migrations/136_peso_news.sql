-- =============================================================================
-- Migration: 136_peso_news.sql
-- Purpose:   News & Updates of the Provincial PESO: the latest posts show as cards on the public
--            "What is PESO?" page, each opens its own article page (/news/:slug), and /news lists
--            them all. Managed by PESO in Site Contents → News & Updates:
--              - Table system.peso_news_posts   (one row per post)
--              - Table system.peso_news_photos  (the post's body photos, shown in pairs)
--              - Storage policy: uploads under site-content-media/news/
-- Schema:    system, storage
--
-- Access Matrix:
--   Resource                 | admin / provincial_peso | other authenticated   | anon
--   -------------------------|-------------------------|-----------------------|----------------------
--   peso_news_posts          | full CRUD               | read published        | read published
--   peso_news_photos         | full CRUD               | read, published posts | read, published posts
--   site-content-media/news/ | full CRUD               | read (public bucket)  | read (public bucket)
--
-- anon exception: like 036, 046, 049–052 and 059, a deliberate exception to 034's "no anon table
-- access", so logged-out visitors read the published news. Rows hold public article text and photo
-- paths only. A post is published when status = 'published' and published_at has passed, so a post
-- can be scheduled.
--
-- The slug (the article's URL) is made from the title when the post is created, with a short suffix
-- so two posts with the same title don't clash. It does not change when the title is edited, so
-- shared links keep working.
--
-- Body text is plain text; a blank line starts a new paragraph. No HTML is stored or rendered.
-- =============================================================================

BEGIN;


-- ─── 1. Tables ─────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS system.peso_news_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL,
  title TEXT NOT NULL CHECK (btrim(title) <> '' AND char_length(title) <= 200),
  -- Short text under the title on the cards
  summary TEXT CHECK (summary IS NULL OR char_length(summary) <= 300),
  body TEXT NOT NULL DEFAULT '' CHECK (char_length(body) <= 20000),
  -- Path in 'site-content-media' at news/<filename>
  cover_path TEXT CHECK (cover_path IS NULL OR cover_path LIKE 'news/%'),
  cover_width INTEGER CHECK (cover_width IS NULL OR cover_width > 0),
  cover_height INTEGER CHECK (cover_height IS NULL OR cover_height > 0),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  published_at TIMESTAMPTZ,
  created_by UUID DEFAULT auth.uid()
    REFERENCES core.profiles (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT peso_news_posts_slug_key UNIQUE (slug),
  CONSTRAINT peso_news_posts_published_date CHECK (status = 'draft' OR published_at IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS peso_news_posts_published_idx
  ON system.peso_news_posts (published_at DESC) WHERE status = 'published';

CREATE TABLE IF NOT EXISTS system.peso_news_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES system.peso_news_posts (id) ON DELETE CASCADE,
  image_path TEXT NOT NULL CHECK (image_path LIKE 'news/%'),
  width INTEGER CHECK (width IS NULL OR width > 0),
  height INTEGER CHECK (height IS NULL OR height > 0),
  sort_order SMALLINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS peso_news_photos_post_idx ON system.peso_news_photos (post_id, sort_order);


-- ─── 2. Slug and updated_at ────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION system.peso_news_posts_before_write()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    -- "PESO Holds Job Fair in Bayugan!" → "peso-holds-job-fair-in-bayugan-3f9a1c"
    NEW.slug := concat_ws('-',
      nullif(left(btrim(regexp_replace(lower(NEW.title), '[^a-z0-9]+', '-', 'g'), '-'), 80), ''),
      left(replace(NEW.id::TEXT, '-', ''), 6));
  ELSE
    NEW.slug := OLD.slug;
    NEW.updated_at := now();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_peso_news_posts_before_write ON system.peso_news_posts;
CREATE TRIGGER trg_peso_news_posts_before_write
BEFORE INSERT OR UPDATE ON system.peso_news_posts
FOR EACH ROW EXECUTE FUNCTION system.peso_news_posts_before_write();


-- ─── 3. Row Level Security ─────────────────────────────────────────────────

ALTER TABLE system.peso_news_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE system.peso_news_photos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS public_select ON system.peso_news_posts;
CREATE POLICY public_select ON system.peso_news_posts
FOR SELECT TO authenticated, anon
USING (
  (status = 'published' AND published_at <= now())
  OR (SELECT core.has_role('provincial_peso', 'admin'))
);

DROP POLICY IF EXISTS staff_insert ON system.peso_news_posts;
CREATE POLICY staff_insert ON system.peso_news_posts
FOR INSERT TO authenticated
WITH CHECK ((SELECT core.has_role('provincial_peso', 'admin')));

DROP POLICY IF EXISTS staff_update ON system.peso_news_posts;
CREATE POLICY staff_update ON system.peso_news_posts
FOR UPDATE TO authenticated
USING ((SELECT core.has_role('provincial_peso', 'admin')))
WITH CHECK ((SELECT core.has_role('provincial_peso', 'admin')));

DROP POLICY IF EXISTS staff_delete ON system.peso_news_posts;
CREATE POLICY staff_delete ON system.peso_news_posts
FOR DELETE TO authenticated
USING ((SELECT core.has_role('provincial_peso', 'admin')));

-- Photos follow their post: visible when the post is (the posts policy above applies inside EXISTS)
DROP POLICY IF EXISTS public_select ON system.peso_news_photos;
CREATE POLICY public_select ON system.peso_news_photos
FOR SELECT TO authenticated, anon
USING (EXISTS (SELECT 1 FROM system.peso_news_posts p WHERE p.id = post_id));

DROP POLICY IF EXISTS staff_insert ON system.peso_news_photos;
CREATE POLICY staff_insert ON system.peso_news_photos
FOR INSERT TO authenticated
WITH CHECK ((SELECT core.has_role('provincial_peso', 'admin')));

DROP POLICY IF EXISTS staff_update ON system.peso_news_photos;
CREATE POLICY staff_update ON system.peso_news_photos
FOR UPDATE TO authenticated
USING ((SELECT core.has_role('provincial_peso', 'admin')))
WITH CHECK ((SELECT core.has_role('provincial_peso', 'admin')));

DROP POLICY IF EXISTS staff_delete ON system.peso_news_photos;
CREATE POLICY staff_delete ON system.peso_news_photos
FOR DELETE TO authenticated
USING ((SELECT core.has_role('provincial_peso', 'admin')));


-- ─── 4. Grants ─────────────────────────────────────────────────────────────

GRANT USAGE ON SCHEMA system TO anon, authenticated;
GRANT SELECT ON system.peso_news_posts, system.peso_news_photos TO anon, authenticated;
GRANT INSERT (title, summary, body, cover_path, cover_width, cover_height, status, published_at)
  ON system.peso_news_posts TO authenticated;
GRANT UPDATE (title, summary, body, cover_path, cover_width, cover_height, status, published_at)
  ON system.peso_news_posts TO authenticated;
GRANT DELETE ON system.peso_news_posts TO authenticated;
GRANT INSERT (post_id, image_path, width, height, sort_order) ON system.peso_news_photos TO authenticated;
GRANT UPDATE (sort_order) ON system.peso_news_photos TO authenticated;
GRANT DELETE ON system.peso_news_photos TO authenticated;
GRANT ALL ON system.peso_news_posts, system.peso_news_photos TO service_role;


-- ─── 5. Storage: photos in 'site-content-media' ────────────────────────────
-- Permissive policies are OR'ed, so this only adds the news/ folder to 046's rule

DROP POLICY IF EXISTS site_content_media_news_insert ON storage.objects;
CREATE POLICY site_content_media_news_insert ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'site-content-media'
  AND (SELECT core.has_role('provincial_peso', 'admin'))
  AND (storage.foldername(name))[1] = 'news'
);

COMMIT;
