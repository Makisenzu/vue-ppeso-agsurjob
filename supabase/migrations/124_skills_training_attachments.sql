-- ════════════════════════════════════════════════════════════════════════════
-- 124 · Skills Training: attachments (pictures / PDFs) on a training, like job fairs (009)
-- ════════════════════════════════════════════════════════════════════════════
-- Provincial PESO attaches files to a training it conducted: photos, the attendance sheet, certificates, the
-- agency's report. Picked when adding a training (uploaded right after it is saved) and managed when editing.
--
--   esmdd.skills_trainings ──< esmdd.skills_training_attachments (file metadata)
--   storage bucket 'skills-training-attachments'   path: <training_id>/<random>-<filename>
--
-- Unlike the job fair bucket (public: its pictures go on the public job fair post), this bucket is PRIVATE:
-- attendance sheets and certificates name participants (PRIVACY.md), so files are opened with short-lived
-- signed URLs by the same staff who can read the training. The first folder must be an existing training id,
-- so paths can never be built from arbitrary input; files are grouped by training, not by uploader, so any
-- Provincial PESO staff member can clean up a training they delete.
--
-- Access Matrix (mirrors skills_trainings, 118):
--   Resource                         | provincial_peso / admin | municipal_peso / dole | others
--   ---------------------------------|-------------------------|-----------------------|-------
--   skills_training_attachments      | full CRUD               | read                  | none
--   skills-training-attachments      | full CRUD               | read                  | none
--
-- Images or PDF, 20MB each (enforced by the bucket); up to 10 per training (enforced by the page).
-- Rows go with their training (ON DELETE CASCADE); the page removes the files. Depends on 118. Safe to re-run.

BEGIN;

-- ─── 1. Storage bucket (private) ────────────────────────────────────────────

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'skills-training-attachments',
  'skills-training-attachments',
  false,
  20971520, -- 20MB
  ARRAY['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;


-- ─── 2. Storage policies ────────────────────────────────────────────────────

DROP POLICY IF EXISTS "skills_training_attachments_staff_select" ON storage.objects;
CREATE POLICY "skills_training_attachments_staff_select"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'skills-training-attachments'
    AND (SELECT core.has_role('provincial_peso', 'admin', 'municipal_peso', 'dole'))
  );

-- Uploads only under an existing training's folder
DROP POLICY IF EXISTS "skills_training_attachments_provincial_peso_insert" ON storage.objects;
CREATE POLICY "skills_training_attachments_provincial_peso_insert"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'skills-training-attachments'
    AND (SELECT core.has_role('provincial_peso', 'admin'))
    AND EXISTS (
      SELECT 1 FROM esmdd.skills_trainings t
      WHERE t.id::TEXT = (storage.foldername(name))[1]
    )
  );

DROP POLICY IF EXISTS "skills_training_attachments_provincial_peso_update" ON storage.objects;
CREATE POLICY "skills_training_attachments_provincial_peso_update"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (bucket_id = 'skills-training-attachments' AND (SELECT core.has_role('provincial_peso', 'admin')))
  WITH CHECK (bucket_id = 'skills-training-attachments' AND (SELECT core.has_role('provincial_peso', 'admin')));

DROP POLICY IF EXISTS "skills_training_attachments_provincial_peso_delete" ON storage.objects;
CREATE POLICY "skills_training_attachments_provincial_peso_delete"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'skills-training-attachments' AND (SELECT core.has_role('provincial_peso', 'admin')));


-- ─── 3. Table ───────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS esmdd.skills_training_attachments (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  training_id  UUID        NOT NULL REFERENCES esmdd.skills_trainings (id) ON DELETE CASCADE,
  uploaded_by  UUID        DEFAULT auth.uid() REFERENCES core.profiles (id) ON DELETE SET NULL,
  filename     TEXT        NOT NULL CHECK (char_length(filename) BETWEEN 1 AND 255),
  path         TEXT        NOT NULL UNIQUE,
  mime_type    TEXT,
  size         BIGINT      CHECK (size IS NULL OR size >= 0),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE esmdd.skills_training_attachments IS
  'Pictures / PDFs attached to a skills training (photos, attendance sheet, certificates). Files are in the private skills-training-attachments bucket under <training_id>/.';

CREATE INDEX IF NOT EXISTS idx_skills_training_attachments_training
  ON esmdd.skills_training_attachments (training_id, created_at);

CREATE OR REPLACE FUNCTION esmdd.set_skills_training_attachments_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_skills_training_attachments_updated_at ON esmdd.skills_training_attachments;
CREATE TRIGGER trg_skills_training_attachments_updated_at
  BEFORE UPDATE ON esmdd.skills_training_attachments
  FOR EACH ROW
  EXECUTE FUNCTION esmdd.set_skills_training_attachments_updated_at();


-- ─── 4. Access ──────────────────────────────────────────────────────────────

GRANT SELECT, INSERT, UPDATE, DELETE ON esmdd.skills_training_attachments TO authenticated;
GRANT ALL ON esmdd.skills_training_attachments TO service_role;

ALTER TABLE esmdd.skills_training_attachments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "provincial_peso_all" ON esmdd.skills_training_attachments;
CREATE POLICY "provincial_peso_all"
  ON esmdd.skills_training_attachments
  FOR ALL
  TO authenticated
  USING ((SELECT core.has_role('provincial_peso', 'admin')))
  WITH CHECK ((SELECT core.has_role('provincial_peso', 'admin')));

DROP POLICY IF EXISTS "oversight_select" ON esmdd.skills_training_attachments;
CREATE POLICY "oversight_select"
  ON esmdd.skills_training_attachments
  FOR SELECT
  TO authenticated
  USING ((SELECT core.has_role('municipal_peso', 'dole')));

COMMIT;
