import { useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck, Lock, Inbox } from 'lucide-react';
import { useNotifications } from '../hooks/useNotifications';
import type { AppNotification } from '../lib/supabase';

// ── Helpers ───────────────────────────────────────────────────────────────────

function timeAgo(iso: string): string {
  const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (diff < 60)  return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

const TYPE_COLORS: Record<string, { bg: string; color: string; border: string }> = {
  rsvp_accepted: { bg: '#f0fdf4', color: '#15803d', border: '#bbf7d0' },
  rsvp_declined: { bg: '#fff1f2', color: '#b91c1c', border: '#fecdd3' },
  new_invite:    { bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe' },
  chat_message:  { bg: '#f5f3ff', color: '#6d28d9', border: '#ddd6fe' },
};

function typeIcon(type: string) {
  if (type === 'rsvp_accepted') return '✅';
  if (type === 'rsvp_declined') return '❌';
  if (type === 'new_invite')    return '💌';
  if (type === 'chat_message')  return '💬';
  return '🔔';
}

// ── NotificationItem ──────────────────────────────────────────────────────────

function NotificationItem({
  n,
  onRead,
}: {
  n: AppNotification;
  onRead: (id: string) => void;
}) {
  const colors = TYPE_COLORS[n.type] ?? TYPE_COLORS.new_invite;
  return (
    <button
      onClick={() => !n.read && onRead(n.id)}
      style={{
        display:    'flex',
        width:      '100%',
        gap:        10,
        padding:    '12px 14px',
        background: n.read ? 'transparent' : 'var(--primary-tint)',
        border:     'none',
        borderBottom: '1px solid var(--border-1)',
        cursor:     n.read ? 'default' : 'pointer',
        textAlign:  'left',
        transition: 'background 120ms',
        alignItems: 'flex-start',
      }}
    >
      {/* Icon chip */}
      <span style={{
        flexShrink: 0,
        width:   32,
        height:  32,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: '50%',
        fontSize: 14,
        background: colors.bg,
        border: `1px solid ${colors.border}`,
      }}>
        {typeIcon(n.type)}
      </span>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          fontSize:   12,
          fontWeight: n.read ? 500 : 700,
          color:      'var(--fg-1)',
          marginBottom: 2,
          overflow:   'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}>
          {n.title}
        </div>
        <div style={{
          fontSize:  11,
          color:     'var(--fg-3)',
          lineHeight: 1.4,
          overflow:  'hidden',
          display:   '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
        }}>
          {n.body}
        </div>
        <div style={{ marginTop: 4, fontSize: 10, color: 'var(--fg-4)' }}>
          {timeAgo(n.created_at)}
        </div>
      </div>

      {/* Unread dot */}
      {!n.read && (
        <span style={{
          flexShrink: 0,
          width:  8,
          height: 8,
          borderRadius: '50%',
          background: 'var(--primary)',
          marginTop: 4,
        }} />
      )}
    </button>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────

interface NotificationBellProps {
  userId: string;
}

export default function NotificationBell({ userId }: NotificationBellProps) {
  const [open, setOpen] = useState(false);
  const ref             = useRef<HTMLDivElement>(null);
  const { notifications, unreadCount, loading, refetch, markAllRead, markOneRead } =
    useNotifications(userId);

  // Close on outside click / Escape
  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  // Re-fetch + mark all read when panel opens
  useEffect(() => {
    if (!open) return;
    void refetch();
    if (unreadCount > 0) markAllRead();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      {/* Bell button */}
      <button
        onClick={() => setOpen((v) => !v)}
        title="Notifications"
        style={{
          position:   'relative',
          display:    'flex',
          width:      36,
          height:     36,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 'var(--radius-md)',
          background: open ? 'var(--bg-sunken)' : '#fff',
          border:     '1px solid var(--border-2)',
          cursor:     'pointer',
          color:      'var(--fg-2)',
          transition: 'background 120ms',
        }}
      >
        <Bell size={15} />
        {unreadCount > 0 && (
          <span style={{
            position:   'absolute',
            top:        -4,
            right:      -4,
            minWidth:   17,
            height:     17,
            padding:    '0 4px',
            borderRadius: 99,
            background: '#ef4444',
            color:      '#fff',
            fontSize:   9,
            fontWeight: 800,
            display:    'flex',
            alignItems: 'center',
            justifyContent: 'center',
            lineHeight: 1,
            border:     '2px solid #fff',
            animation:  'notif-pop 0.3s cubic-bezier(.34,1.56,.64,1) both',
          }}>
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown panel */}
      {open && (
        <div style={{
          position:   'absolute',
          right:      0,
          top:        'calc(100% + 6px)',
          zIndex:     100,
          width:      340,
          maxHeight:  420,
          background: '#fff',
          border:     '1px solid var(--border-1)',
          borderRadius: 'var(--radius-lg)',
          boxShadow:  'var(--shadow-4)',
          display:    'flex',
          flexDirection: 'column',
          overflow:   'hidden',
        }}>
          {/* Header */}
          <div style={{
            display:    'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding:    '12px 14px',
            borderBottom: '1px solid var(--border-1)',
            flexShrink: 0,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Bell size={13} style={{ color: 'var(--fg-3)' }} />
              <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--fg-1)' }}>
                Notifications
              </span>
              {unreadCount > 0 && (
                <span style={{
                  padding:    '1px 6px',
                  borderRadius: 99,
                  background: '#ef4444',
                  color:      '#fff',
                  fontSize:   10,
                  fontWeight: 700,
                }}>
                  {unreadCount}
                </span>
              )}
            </div>
            {notifications.some((n) => !n.read) && (
              <button
                onClick={markAllRead}
                style={{
                  display:    'flex',
                  alignItems: 'center',
                  gap:        4,
                  fontSize:   11,
                  fontWeight: 600,
                  color:      'var(--primary)',
                  background: 'none',
                  border:     'none',
                  cursor:     'pointer',
                  padding:    0,
                  fontFamily: 'inherit',
                }}
              >
                <CheckCheck size={12} /> Mark all read
              </button>
            )}
          </div>

          {/* List */}
          <div style={{ overflowY: 'auto', flex: 1 }}>
            {loading ? (
              <div style={{ padding: 24, textAlign: 'center', color: 'var(--fg-4)', fontSize: 13 }}>
                Loading…
              </div>
            ) : notifications.length === 0 ? (
              <div style={{ padding: '32px 16px', textAlign: 'center' }}>
                <Inbox size={28} style={{ color: 'var(--fg-4)', marginBottom: 8 }} />
                <p style={{ margin: 0, fontSize: 12, color: 'var(--fg-3)' }}>
                  No notifications yet
                </p>
              </div>
            ) : (
              notifications.map((n) => (
                <NotificationItem key={n.id} n={n} onRead={markOneRead} />
              ))
            )}
          </div>

          {/* Footer */}
          {notifications.length > 0 && (
            <div style={{
              padding:    '8px 14px',
              borderTop:  '1px solid var(--border-1)',
              flexShrink: 0,
              display:    'flex',
              alignItems: 'center',
              gap:        6,
            }}>
              <Lock size={10} style={{ color: 'var(--fg-4)' }} />
              <span style={{ fontSize: 10, color: 'var(--fg-4)' }}>
                Powered by Supabase Realtime
              </span>
            </div>
          )}
        </div>
      )}

      <style>{`
        @keyframes notif-pop {
          from { transform: scale(0.4); opacity: 0; }
          to   { transform: scale(1);   opacity: 1; }
        }
      `}</style>
    </div>
  );
}
