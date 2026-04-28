import { createClient, SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/**
 * Anon (public) Supabase client used for:
 * - Real-time notification subscriptions
 * - Marking notifications read
 * - Group chat messages (insert + subscribe)
 *
 * Null when env vars are not set — all consumers should guard with `if (!supabase)`.
 */
export const supabase: SupabaseClient | null =
  url && key ? createClient(url, key) : null;

// ── Shared types ──────────────────────────────────────────────────────────────

export interface AppNotification {
  id:         string;
  user_id:    string;
  type:       string;
  title:      string;
  body:       string;
  data:       Record<string, unknown>;
  read:       boolean;
  created_at: string;
}

export interface ChatMessage {
  id:           string;
  event_id:     string;
  user_id:      string;
  user_name:    string;
  user_initial: string;
  text:         string;
  created_at:   string;
}
