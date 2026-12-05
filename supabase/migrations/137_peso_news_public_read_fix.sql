-- =============================================================================
-- Migration: 137_peso_news_public_read_fix.sql
-- Purpose:   Logged-out visitors could not read the News & Updates. 136's read policy on
--            system.peso_news_posts was "published OR core.has_role(...)" for anon too, but anon has
--            no EXECUTE on core.has_role (034), so every anon read failed with
--            "permission denied for function has_role" and the section stayed hidden.
--            The policy is split like 046: published rows for everyone, all rows for staff.
--            Photos need no change: their policy reads through the posts policies.
-- Schema:    system
-- =============================================================================

BEGIN;

-- Everyone, signed in or not: published posts whose date has passed
DROP POLICY IF EXISTS public_select ON system.peso_news_posts;
CREATE POLICY public_select ON system.peso_news_posts
FOR SELECT TO authenticated, anon
USING (status = 'published' AND published_at <= now());

-- PESO staff: drafts and scheduled posts too
DROP POLICY IF EXISTS staff_select ON system.peso_news_posts;
CREATE POLICY staff_select ON system.peso_news_posts
FOR SELECT TO authenticated
USING ((SELECT core.has_role('provincial_peso', 'admin')));

COMMIT;
