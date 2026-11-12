import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabaseClient'
import { SKILLS_TRAINING_ATTACHMENT_BUCKET, type SkillsTrainingAttachmentRow } from '@/types/peso/provincialPeso/skillsTraining'

/** esmdd.skills_training_attachments (migration 124) is not in database.types.ts until `npm run types:gen` */
const attachmentsTable = () => (supabase as unknown as SupabaseClient).schema('esmdd').from('skills_training_attachments')
const bucket = () => supabase.storage.from(SKILLS_TRAINING_ATTACHMENT_BUCKET)

/** How long an opened file's link works: long enough to view it, short enough not to leak */
const SIGNED_URL_SECONDS = 60 * 60

/** Keeps storage keys to safe characters; the random prefix makes each path unique */
function buildAttachmentPath(trainingId: string, file: File) {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]+/g, '_').replace(/^_+|_+$/g, '') || 'file'
  return `${trainingId}/${crypto.randomUUID()}-${safeName}`
}

/** A training's pictures / PDFs, in the private skills-training-attachments bucket */
export const skillsTrainingAttachmentService = {
  async fetchAttachments(trainingId: string): Promise<SkillsTrainingAttachmentRow[]> {
    const { data, error } = await attachmentsTable().select('*').eq('training_id', trainingId).order('created_at', { ascending: true })
    if (error) throw new Error(error.message || 'Could not load the attachments.')
    return (data ?? []) as SkillsTrainingAttachmentRow[]
  },

  async uploadAttachment(trainingId: string, file: File): Promise<SkillsTrainingAttachmentRow> {
    const path = buildAttachmentPath(trainingId, file)
    const { error: uploadError } = await bucket().upload(path, file, { contentType: file.type, upsert: false })
    if (uploadError) throw new Error(uploadError.message || `Could not upload ${file.name}.`)

    const { data, error } = await attachmentsTable()
      .insert({ training_id: trainingId, filename: file.name, path, mime_type: file.type || null, size: file.size })
      .select()
      .single()
    if (error) {
      // Don't leave an orphaned file behind when the record can't be saved
      await bucket().remove([path])
      throw new Error(error.message || `Could not save ${file.name}.`)
    }
    return data as SkillsTrainingAttachmentRow
  },

  /** Uploads every file on its own so one failure doesn't block the rest */
  async uploadAttachments(trainingId: string, files: File[]) {
    const results = await Promise.allSettled(files.map((file) => this.uploadAttachment(trainingId, file)))
    const uploaded: SkillsTrainingAttachmentRow[] = []
    const failed: { name: string; reason: string }[] = []
    results.forEach((result, index) => {
      if (result.status === 'fulfilled') uploaded.push(result.value)
      else failed.push({ name: files[index]!.name, reason: result.reason?.message ?? String(result.reason) })
    })
    return { uploaded, failed }
  },

  async deleteAttachment(attachment: SkillsTrainingAttachmentRow): Promise<void> {
    const { error } = await attachmentsTable().delete().eq('id', attachment.id)
    if (error) throw new Error(error.message || `Could not delete ${attachment.filename}.`)
    // Best effort: the record is already gone, so an orphaned file is harmless
    await this.removeFiles([attachment.path]).catch(() => {})
  },

  /** Swaps the file behind an attachment, keeping the same record */
  async replaceAttachment(attachment: SkillsTrainingAttachmentRow, file: File): Promise<SkillsTrainingAttachmentRow> {
    const path = buildAttachmentPath(attachment.training_id, file)
    const { error: uploadError } = await bucket().upload(path, file, { contentType: file.type, upsert: false })
    if (uploadError) throw new Error(uploadError.message || `Could not upload ${file.name}.`)

    const { data, error } = await attachmentsTable()
      .update({ filename: file.name, path, mime_type: file.type || null, size: file.size })
      .eq('id', attachment.id)
      .select()
      .single()
    if (error) {
      await bucket().remove([path])
      throw new Error(error.message || `Could not replace ${attachment.filename}.`)
    }
    await this.removeFiles([attachment.path]).catch(() => {})
    return data as SkillsTrainingAttachmentRow
  },

  /** The files of trainings about to be deleted (their rows go with the training) */
  async fetchPathsForTrainings(trainingIds: string[]): Promise<string[]> {
    if (trainingIds.length === 0) return []
    const { data, error } = await attachmentsTable().select('path').in('training_id', trainingIds)
    if (error) throw new Error(error.message || 'Could not load the attachments.')
    return ((data ?? []) as { path: string }[]).map((row) => row.path)
  },

  async removeFiles(paths: string[]): Promise<void> {
    if (paths.length === 0) return
    const { error } = await bucket().remove(paths)
    if (error) throw new Error(error.message || 'Could not remove the attachment files.')
  },

  /** Signed links for the given paths (the bucket is private); a path that fails maps to '' */
  async signedUrls(paths: string[]): Promise<Record<string, string>> {
    if (paths.length === 0) return {}
    const { data, error } = await bucket().createSignedUrls(paths, SIGNED_URL_SECONDS)
    if (error) throw new Error(error.message || 'Could not open the attachments.')
    return Object.fromEntries((data ?? []).map((entry) => [entry.path ?? '', entry.signedUrl ?? '']))
  },
}
