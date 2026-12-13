-- ════════════════════════════════════════════════════════════════════════════
-- 158 · Live notifications over Realtime Broadcast (replaces Postgres Changes, 054)
-- ════════════════════════════════════════════════════════════════════════════
-- Postgres Changes runs the table's RLS once per signed-in subscriber for every written row, on a single
-- thread: with thousands of users online, one notification write means thousands of permission checks, and
-- the bell falls behind. Broadcast sends each row once, to one topic, and only its recipient may join it.
--
--   topic    notifications:<recipient profile id>   (private channel)
--   events   INSERT / UPDATE, payload = the notifications row (same as the old postgres_changes payload.new)
--   who      realtime.messages policy below: a signed-in user receives only their own topic
--
-- The app subscribes in notificationService.subscribe. DELETE is still not sent (the bell removes the rows
-- it deletes itself). system.notifications leaves the supabase_realtime publication, so Realtime no longer
-- decodes its WAL at all. Safe to re-run.
-- ════════════════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION system.broadcast_notification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  BEGIN
    PERFORM realtime.send(to_jsonb(NEW), TG_OP, 'notifications:' || NEW.recipient_id::text, true);
  EXCEPTION WHEN OTHERS THEN
    -- A live update is a nicety: never let Realtime fail the write itself (the bell reloads on next open)
    RAISE WARNING 'broadcast_notification: %', SQLERRM;
  END;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION system.broadcast_notification() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_broadcast_notification ON system.notifications;
CREATE TRIGGER trg_broadcast_notification
  AFTER INSERT OR UPDATE ON system.notifications
  FOR EACH ROW
  WHEN (NEW.recipient_id IS NOT NULL)
  EXECUTE FUNCTION system.broadcast_notification();

-- Only the recipient can join notifications:<their id>
DROP POLICY IF EXISTS notifications_recipient_receive ON realtime.messages;
CREATE POLICY notifications_recipient_receive
  ON realtime.messages
  FOR SELECT
  TO authenticated
  USING (
    realtime.messages.extension = 'broadcast'
    AND (SELECT realtime.topic()) = 'notifications:' || (SELECT auth.uid())::text
  );

-- Stop Postgres Changes for the table (054)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'system' AND tablename = 'notifications'
  ) THEN
    ALTER PUBLICATION supabase_realtime DROP TABLE system.notifications;
  END IF;
END;
$$;
