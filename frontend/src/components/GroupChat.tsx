import { useEffect, useRef, useState } from 'react';
import { Send, MessageCircle, Wifi, WifiOff, SmilePlus } from 'lucide-react';
import { supabase, ChatMessage } from '../lib/supabase';
import type { RealtimeChannel } from '@supabase/supabase-js';

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmtTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-IN', {
    hour: '2-digit', minute: '2-digit',
  });
}

function fmtDay(iso: string): string {
  const d   = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return 'Today';
  const yest = new Date(now);
  yest.setDate(now.getDate() - 1);
  if (d.toDateString() === yest.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function groupByDay(messages: ChatMessage[]): Array<{ day: string; items: ChatMessage[] }> {
  const map = new Map<string, ChatMessage[]>();
  for (const m of messages) {
    const key = new Date(m.created_at).toDateString();
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(m);
  }
  return Array.from(map.entries()).map(([, items]) => ({
    day:   fmtDay(items[0].created_at),
    items,
  }));
}

// ── Avatar colour (deterministic from userId) ─────────────────────────────────

const AVATAR_PALETTE = [
  { bg: '#ede9fe', text: '#5b21b6' },
  { bg: '#fce7f3', text: '#9d174d' },
  { bg: '#dcfce7', text: '#166534' },
  { bg: '#dbeafe', text: '#1e40af' },
  { bg: '#ffedd5', text: '#9a3412' },
  { bg: '#e0f2fe', text: '#075985' },
  { bg: '#fef9c3', text: '#713f12' },
  { bg: '#f3e8ff', text: '#6b21a8' },
];

function avatarStyle(userId: string) {
  let h = 0;
  for (let i = 0; i < userId.length; i++) h = (h * 31 + userId.charCodeAt(i)) & 0xffffffff;
  return AVATAR_PALETTE[Math.abs(h) % AVATAR_PALETTE.length];
}

// ── GroupChat ─────────────────────────────────────────────────────────────────

interface GroupChatProps {
  eventId:     string;
  userId:      string;
  userName:    string;
  eventTitle?: string;
}

export default function GroupChat({ eventId, userId, userName, eventTitle }: GroupChatProps) {
  const [messages,   setMessages]   = useState<ChatMessage[]>([]);
  const [input,      setInput]      = useState('');
  const [sending,    setSending]    = useState(false);
  const [connected,  setConnected]  = useState(false);
  const [error,      setError]      = useState<string | null>(null);
  const bottomRef  = useRef<HTMLDivElement>(null);
  const inputRef   = useRef<HTMLInputElement>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);

  // ── Load history ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (!supabase) return;
    void supabase
      .from('private_event_messages')
      .select('*')
      .eq('event_id', eventId)
      .order('created_at', { ascending: true })
      .limit(200)
      .then(({ data }) => { if (data) setMessages(data as ChatMessage[]); });
  }, [eventId]);

  // ── Real-time subscription ────────────────────────────────────────────────
  useEffect(() => {
    if (!supabase) return;
    if (channelRef.current) supabase.removeChannel(channelRef.current);

    const channel = supabase
      .channel(`chat:${eventId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'private_event_messages', filter: `event_id=eq.${eventId}` },
        (payload) => {
          const msg = payload.new as ChatMessage;
          setMessages((prev) => prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]);
        },
      )
      .subscribe((status) => setConnected(status === 'SUBSCRIBED'));

    channelRef.current = channel;
    return () => {
      if (channelRef.current) { supabase!.removeChannel(channelRef.current); channelRef.current = null; }
    };
  }, [eventId]);

  // ── Auto-scroll ───────────────────────────────────────────────────────────
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // ── Send ──────────────────────────────────────────────────────────────────
  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || sending || !supabase) return;

    setSending(true);
    setError(null);
    setInput('');
    inputRef.current?.focus();

    const optimistic: ChatMessage = {
      id:           `opt-${Date.now()}`,
      event_id:     eventId,
      user_id:      userId,
      user_name:    userName,
      user_initial: userName.charAt(0).toUpperCase(),
      text,
      created_at:   new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimistic]);

    const { error: err } = await supabase.from('private_event_messages').insert({
      event_id:     eventId,
      user_id:      userId,
      user_name:    userName,
      user_initial: userName.charAt(0).toUpperCase(),
      text,
    });

    if (err) {
      setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
      setError('Failed to send. Please try again.');
      setInput(text);
    }
    setSending(false);
  }

  // ── Not configured ────────────────────────────────────────────────────────
  if (!supabase) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '40px 24px', color: '#94a3b8' }}>
        <div style={{ width: 48, height: 48, borderRadius: 14, background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <MessageCircle size={22} style={{ color: '#cbd5e1' }} />
        </div>
        <p style={{ margin: 0, fontSize: 13, color: '#94a3b8', textAlign: 'center', lineHeight: 1.6 }}>
          Group chat is not configured.<br />Add Supabase credentials to enable it.
        </p>
      </div>
    );
  }

  const grouped = groupByDay(messages);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 460, background: '#fff' }}>

      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '10px 16px', borderBottom: '1px solid #f1f5f9',
        background: '#fafafa', flexShrink: 0,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ width: 32, height: 32, borderRadius: 10, background: '#ede9fe', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <MessageCircle size={15} style={{ color: '#6d28d9' }} />
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#0f172a', lineHeight: 1.2 }}>
              {eventTitle ? `${eventTitle}` : 'Group Chat'}
            </div>
            <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 1 }}>
              {messages.length > 0 ? `${messages.length} message${messages.length === 1 ? '' : 's'}` : 'Group chat'}
            </div>
          </div>
        </div>
        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: 5,
          padding: '4px 10px', borderRadius: 99, fontSize: 10, fontWeight: 600,
          background: connected ? '#f0fdf4' : '#f8fafc',
          color:      connected ? '#16a34a' : '#94a3b8',
          border:     `1px solid ${connected ? '#bbf7d0' : '#e2e8f0'}`,
        }}>
          {connected
            ? <><Wifi    size={10} />Live</>
            : <><WifiOff size={10} />Connecting…</>
          }
        </div>
      </div>

      {/* ── Messages ────────────────────────────────────────────────────── */}
      <div style={{
        flex: 1, overflowY: 'auto', padding: '16px 16px 8px',
        background: '#f8fafc',
        display: 'flex', flexDirection: 'column', gap: 0,
      }}>
        {messages.length === 0 ? (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '24px 0' }}>
            <div style={{ width: 52, height: 52, borderRadius: 16, background: '#ede9fe', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <SmilePlus size={24} style={{ color: '#7c3aed' }} />
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: '#475569', marginBottom: 4 }}>No messages yet</div>
              <div style={{ fontSize: 12, color: '#94a3b8', lineHeight: 1.5 }}>Be the first to say hi to the group! 👋</div>
            </div>
          </div>
        ) : (
          grouped.map(({ day, items }) => (
            <div key={day}>
              {/* Day separator */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '12px 0 14px' }}>
                <div style={{ flex: 1, height: 1, background: '#e2e8f0' }} />
                <span style={{
                  fontSize: 10, fontWeight: 700, color: '#94a3b8',
                  background: '#f1f5f9', padding: '3px 10px', borderRadius: 99,
                  border: '1px solid #e2e8f0', letterSpacing: '0.04em',
                }}>
                  {day}
                </span>
                <div style={{ flex: 1, height: 1, background: '#e2e8f0' }} />
              </div>

              {items.map((msg, i) => {
                const isMe         = msg.user_id === userId;
                const prevSame     = i > 0 && items[i - 1].user_id === msg.user_id;
                const nextSame     = i < items.length - 1 && items[i + 1].user_id === msg.user_id;
                const isOptimistic = msg.id.startsWith('opt-');
                const av           = avatarStyle(msg.user_id);

                return (
                  <div
                    key={msg.id}
                    style={{
                      display: 'flex',
                      flexDirection: isMe ? 'row-reverse' : 'row',
                      alignItems: 'flex-end',
                      gap: 8,
                      marginBottom: nextSame ? 2 : 10,
                      marginTop: !prevSame ? 4 : 0,
                    }}
                  >
                    {/* Avatar — left side, only for others, hidden when stacked */}
                    {!isMe && (
                      <div style={{
                        width: 32, height: 32, borderRadius: '50%', flexShrink: 0,
                        background: prevSame ? 'transparent' : av.bg,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: 12, fontWeight: 800, color: av.text,
                        border: prevSame ? 'none' : `1.5px solid ${av.bg}`,
                        boxShadow: prevSame ? 'none' : '0 1px 3px rgba(0,0,0,0.08)',
                      }}>
                        {!prevSame && msg.user_initial}
                      </div>
                    )}

                    {/* Message column */}
                    <div style={{ maxWidth: '68%', display: 'flex', flexDirection: 'column', alignItems: isMe ? 'flex-end' : 'flex-start', gap: 2 }}>
                      {/* Sender name */}
                      {!isMe && !prevSame && (
                        <span style={{ fontSize: 11, fontWeight: 700, color: av.text, paddingLeft: 2, marginBottom: 1 }}>
                          {msg.user_name}
                        </span>
                      )}

                      {/* Bubble */}
                      <div style={{
                        padding: '9px 13px',
                        borderRadius: isMe
                          ? (prevSame ? '16px 6px 6px 16px' : '16px 6px 16px 16px')
                          : (prevSame ? '6px 16px 16px 6px' : '6px 16px 16px 16px'),
                        background: isMe
                          ? (isOptimistic ? 'rgba(109,40,217,0.6)' : 'linear-gradient(135deg, #6d28d9, #8b5cf6)')
                          : '#fff',
                        color:      isMe ? '#fff' : '#1e293b',
                        fontSize:   13.5,
                        lineHeight: 1.5,
                        wordBreak:  'break-word',
                        boxShadow:  isMe
                          ? '0 2px 8px rgba(109,40,217,0.25)'
                          : '0 1px 3px rgba(0,0,0,0.08), 0 0 0 1px rgba(0,0,0,0.04)',
                        transition: 'opacity 300ms',
                      }}>
                        {msg.text}
                      </div>

                      {/* Timestamp (shown on last in group) */}
                      {!nextSame && (
                        <span style={{
                          fontSize: 10, color: '#94a3b8',
                          paddingLeft: isMe ? 0 : 2,
                          paddingRight: isMe ? 2 : 0,
                        }}>
                          {fmtTime(msg.created_at)}
                          {isOptimistic && ' · sending…'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      {/* ── Error banner ────────────────────────────────────────────────── */}
      {error && (
        <div style={{
          padding: '7px 16px', background: '#fef2f2',
          borderTop: '1px solid #fecaca',
          fontSize: 11, color: '#dc2626', flexShrink: 0,
          display: 'flex', alignItems: 'center', gap: 6,
        }}>
          <span style={{ fontSize: 13 }}>⚠</span> {error}
          <button
            onClick={() => setError(null)}
            style={{ marginLeft: 'auto', background: 'none', border: 'none', cursor: 'pointer', fontSize: 11, color: '#dc2626', textDecoration: 'underline', padding: 0, fontFamily: 'inherit' }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ── Input ───────────────────────────────────────────────────────── */}
      <form
        onSubmit={handleSend}
        style={{
          display: 'flex', alignItems: 'center', gap: 8,
          padding: '10px 14px 12px',
          borderTop: '1px solid #f1f5f9',
          background: '#fff', flexShrink: 0,
        }}
      >
        {/* Current user avatar */}
        <div style={{
          width: 30, height: 30, borderRadius: '50%', flexShrink: 0,
          background: avatarStyle(userId).bg,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 11, fontWeight: 800, color: avatarStyle(userId).text,
        }}>
          {userName.charAt(0).toUpperCase()}
        </div>

        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Write a message…"
          maxLength={500}
          style={{
            flex: 1,
            height: 38,
            padding: '0 14px',
            fontSize: 13,
            color: '#0f172a',
            background: '#f8fafc',
            border: '1.5px solid #e2e8f0',
            borderRadius: 20,
            outline: 'none',
            fontFamily: 'inherit',
            transition: 'border-color 150ms',
          }}
          onFocus={(e)  => { (e.target as HTMLElement).style.borderColor = '#8b5cf6'; }}
          onBlur={(e)   => { (e.target as HTMLElement).style.borderColor = '#e2e8f0'; }}
        />

        <button
          type="submit"
          disabled={!input.trim() || sending}
          style={{
            flexShrink: 0,
            width: 38, height: 38, borderRadius: '50%',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            border: 'none',
            background: input.trim() && !sending
              ? 'linear-gradient(135deg, #6d28d9, #8b5cf6)'
              : '#e2e8f0',
            color:  input.trim() && !sending ? '#fff' : '#94a3b8',
            cursor: input.trim() && !sending ? 'pointer' : 'not-allowed',
            transition: 'all 150ms',
            boxShadow: input.trim() && !sending ? '0 2px 8px rgba(109,40,217,0.35)' : 'none',
          }}
        >
          <Send size={15} />
        </button>
      </form>
    </div>
  );
}
