import { supabase } from '@/lib/supabaseClient'
import type { NotificationRow, NotificationUpdate } from '@/types/common/notification'

// RLS already limits system.notifications to the recipient's own rows (034); the recipient_id
// filters keep each query on that user's rows explicitly
export const notificationService = {
  /** The user's notifications, newest first */
  async fetchNotifications(userId: string, limit: number): Promise<NotificationRow[]> {
    const { data, error } = await supabase
      .schema('system')
      .from('notifications')
      .select('*')
      .eq('recipient_id', userId)
      .order('created_at', { ascending: false })
      .limit(limit)

    if (error) throw new Error(error.message || 'Failed to load notifications')
    return data ?? []
  },

  /** Unread rows of every type, for the bell badge */
  async countUnread(userId: string): Promise<number> {
    const { count, error } = await supabase
      .schema('system')
      .from('notifications')
      .select('id', { head: true, count: 'exact' })
      .eq('recipient_id', userId)
      .eq('is_read', false)

    if (error) throw new Error(error.message || 'Failed to load unread notifications')
    return count ?? 0
  },

  async setRead(ids: number[], isRead: boolean): Promise<NotificationRow[]> {
    const { data, error } = await supabase
      .schema('system')
      .from('notifications')
      .update({ is_read: isRead })
      .in('id', ids)
      .select()

    if (error) throw new Error(error.message || 'Failed to update notifications')
    return data ?? []
  },

  async markAllRead(userId: string): Promise<NotificationRow[]> {
    const { data, error } = await supabase
      .schema('system')
      .from('notifications')
      .update({ is_read: true })
      .eq('recipient_id', userId)
      .eq('is_read', false)
      .select()

    if (error) throw new Error(error.message || 'Failed to mark notifications as read')
    return data ?? []
  },

  async setStarred(id: number, isStarred: boolean): Promise<NotificationRow> {
    const { data, error } = await supabase
      .schema('system')
      .from('notifications')
      // is_starred (migration 056) is not in the generated Update type yet
      .update({ is_starred: isStarred } as NotificationUpdate)
      .eq('id', id)
      .select()
      .single()

    if (error) throw new Error(error.message || 'Failed to star notification')
    return data
  },

  async deleteNotifications(ids: number[]): Promise<void> {
    const { error } = await supabase.schema('system').from('notifications').delete().in('id', ids)
    if (error) throw new Error(error.message || 'Failed to delete notifications')
  },

  /**
   * Live INSERT / UPDATE events for the user's notifications: a private Broadcast topic per recipient
   * (migration 158 sends each written row once; only the recipient may join). Returns the unsubscribe function.
   */
  subscribe(
    userId: string,
    handlers: { onInsert: (row: NotificationRow) => void; onUpdate: (row: NotificationRow) => void },
  ): () => void {
    const channel = supabase
      .channel(`notifications:${userId}`, { config: { private: true } })
      .on('broadcast', { event: 'INSERT' }, ({ payload }) => handlers.onInsert(payload as NotificationRow))
      .on('broadcast', { event: 'UPDATE' }, ({ payload }) => handlers.onUpdate(payload as NotificationRow))

    // Private topics are authorized with the user's JWT (realtime.messages policy, 158)
    let closed = false
    void supabase.realtime.setAuth().then(() => {
      if (!closed) channel.subscribe()
    })

    return () => {
      closed = true
      void supabase.removeChannel(channel)
    }
  },
}
