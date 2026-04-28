import { supabaseAdmin } from '../config/supabase';
import { logger } from '../utils/logger';

export type NotificationType =
  | 'rsvp_accepted'
  | 'rsvp_declined'
  | 'new_invite'
  | 'chat_message';

export interface NotificationPayload {
  user_id:  string;
  type:     NotificationType;
  title:    string;
  body:     string;
  data?:    Record<string, unknown>;
}

/**
 * Send one or more real-time notifications via Supabase.
 * Failures are non-fatal — the notification is best-effort.
 */
export const notificationService = {
  async send(payload: NotificationPayload): Promise<void> {
    if (!supabaseAdmin) return; // Supabase not configured — skip silently
    try {
      const { error } = await supabaseAdmin
        .from('notifications')
        .insert({ ...payload, data: payload.data ?? {} });
      if (error) logger.warn({ error }, 'notification insert error');
    } catch (err) {
      logger.warn({ err }, 'notification send failed (non-fatal)');
    }
  },

  async sendMany(payloads: NotificationPayload[]): Promise<void> {
    if (!supabaseAdmin || payloads.length === 0) return;
    try {
      const rows = payloads.map((p) => ({ ...p, data: p.data ?? {} }));
      const { error } = await supabaseAdmin.from('notifications').insert(rows);
      if (error) logger.warn({ error }, 'notifications batch insert error');
    } catch (err) {
      logger.warn({ err }, 'notifications sendMany failed (non-fatal)');
    }
  },
};
