-- =============================================================================
-- Migration: 192_public_skill_list.sql
-- Purpose:   Signed-out visitors can read the active skills and their other wordings (core.skills,
--            core.skill_aliases, 099), so the skill dropdown also works on the registration links,
--            like religions, courses, eligibilities and occupations.
--
-- RLS: anon reads active skills and their wordings only. No personal data. Signed-in access unchanged.
-- Notified events: none. Depends on 099. Safe to re-run.
-- =============================================================================

BEGIN;

DROP POLICY IF EXISTS anon_select_active ON core.skills;
CREATE POLICY anon_select_active ON core.skills
FOR SELECT TO anon
USING (is_active);

DROP POLICY IF EXISTS anon_select_active ON core.skill_aliases;
CREATE POLICY anon_select_active ON core.skill_aliases
FOR SELECT TO anon
USING (EXISTS (SELECT 1 FROM core.skills s WHERE s.id = skill_id AND s.is_active));

GRANT SELECT ON core.skills, core.skill_aliases TO anon;

COMMIT;
