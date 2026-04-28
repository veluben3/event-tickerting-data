import { useCallback, useEffect, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase, AppNotification } from '../lib/supabase';

interface UseNotificationsReturn {
  notifications: AppNotification[];
  unreadCount:   number;
  loading:       boolean;
  refetch:       () => Promise<void>;
  markAllRead:   () => Promise<void>;
  markOneRead:   (id: string) => Promise<void>;
}

export function useNotifications(userId: string | null | undefined): UseNotificationsReturn {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading]             = useState(false);
  const channelRef = useRef<RealtimeChannel | null>(null);

  // ── Fetch (and re-fetch) initial notifications ────────────────────────────
  const fetchAll = useCallback(async () => {
    if (!userId || !supabase) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(60);

      if (error) {
        console.warn('[useNotifications] fetch error:', error.message);
      } else {
        setNotifications((data ?? []) as AppNotification[]);
      }
    } catch (err) {
      console.warn('[useNotifications] fetch exception:', err);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  // ── Real-time subscription ────────────────────────────────────────────────
  useEffect(() => {
    if (!userId || !supabase) return;

    // Clean up any previous channel
    if (channelRef.current) {
      supabase.removeChannel(channelRef.current);
      channelRef.current = null;
    }

    const channel = supabase
      .channel(`notifications:${userId}:${Date.now()}`)
      .on(
        'postgres_changes',
        {
          event:  'INSERT',
          schema: 'public',
          table:  'notifications',
          // Server-side filter: only rows for this user
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const n = payload.new as AppNotification;
          // Client-side guard as well (belt-and-suspenders for local Supabase)
          if (n.user_id !== userId) return;
          setNotifications((prev) => {
            // Deduplicate
            if (prev.some((x) => x.id === n.id)) return prev;
            return [n, ...prev];
          });
        },
      )
      .subscribe((status, err) => {
        if (err) {
          console.warn('[useNotifications] subscription error:', err.message);
          // Fallback: re-fetch once so at least new rows appear on next open
          void fetchAll();
        }
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.warn('[useNotifications] channel status:', status, '— falling back to polling');
        }
      });

    channelRef.current = channel;

    return () => {
      if (channelRef.current) {
        supabase!.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [userId, fetchAll]);

  // ── Mark all read ─────────────────────────────────────────────────────────
  const markAllRead = useCallback(async () => {
    if (!userId || !supabase) return;
    // Optimistic update
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    const { error } = await supabase
      .from('notifications')
      .update({ read: true })
      .eq('user_id', userId)
      .eq('read', false);
    if (error) console.warn('[useNotifications] markAllRead error:', error.message);
  }, [userId]);

  // ── Mark one read ─────────────────────────────────────────────────────────
  const markOneRead = useCallback(async (id: string) => {
    if (!supabase) return;
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    const { error } = await supabase
      .from('notifications').update({ read: true }).eq('id', id);
    if (error) console.warn('[useNotifications] markOneRead error:', error.message);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return { notifications, unreadCount, loading, refetch: fetchAll, markAllRead, markOneRead };
}
