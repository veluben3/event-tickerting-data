import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { env } from './env';

/**
 * Server-side Supabase client using the SERVICE ROLE key.
 * Bypasses Row-Level Security so the backend can write notifications freely.
 * Null when SUPABASE_URL / SUPABASE_SERVICE_KEY are not configured.
 */
export let supabaseAdmin: SupabaseClient | null = null;

if (env.supabase.url && env.supabase.serviceKey) {
  supabaseAdmin = createClient(env.supabase.url, env.supabase.serviceKey, {
    auth: { persistSession: false },
  });
}
