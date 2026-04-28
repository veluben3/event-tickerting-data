import { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Lock, CalendarDays, MapPin, Users, Copy, Check,
  AlertTriangle, ArrowRight, ThumbsUp, ThumbsDown,
  Loader2, PartyPopper, XCircle, Mail, Phone, MessageCircle,
} from 'lucide-react';
import { privateEventsApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import GroupChat from '../components/GroupChat';
import type { InviteStatus } from '../types';

// ── Helpers ────────────────────────────────────────────────────────────────────

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-IN', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });
}
function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString('en-IN', {
    hour: '2-digit', minute: '2-digit',
  });
}

function detectInputType(v: string): 'email' | 'phone' | null {
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return 'email';
  if (/^\+?[\d\s\-]{7,15}$/.test(v)) return 'phone';
  return null;
}

// ── RSVP section component ─────────────────────────────────────────────────────

interface RsvpSectionProps {
  code: string;
}

type RsvpState =
  | { stage: 'idle' }
  | { stage: 'confirming'; pendingStatus: 'ACCEPTED' | 'DECLINED' }
  | { stage: 'loading' }
  | { stage: 'done'; status: InviteStatus; name?: string | null }
  | { stage: 'error'; message: string };

function RsvpSection({ code }: RsvpSectionProps) {
  const [identifier, setIdentifier] = useState('');
  const [state, setState]           = useState<RsvpState>({ stage: 'idle' });

  function startRsvp(status: 'ACCEPTED' | 'DECLINED') {
    setState({ stage: 'confirming', pendingStatus: status });
  }

  async function submitRsvp() {
    if (state.stage !== 'confirming') return;
    const val  = identifier.trim();
    const type = detectInputType(val);
    if (!type) {
      setState({ stage: 'error', message: 'Enter a valid email address or phone number.' });
      return;
    }
    const { pendingStatus } = state;
    setState({ stage: 'loading' });
    try {
      const invite = await privateEventsApi.rsvp(code, {
        ...(type === 'email' ? { email: val } : { phone: val }),
        status: pendingStatus,
      });
      setState({ stage: 'done', status: invite.status, name: invite.name });
    } catch (e: unknown) {
      const msg =
        (e as { response?: { data?: { error?: { message?: string } } } })
          ?.response?.data?.error?.message ??
        'Something went wrong. Please try again.';
      setState({ stage: 'error', message: msg });
    }
  }

  // ── Done state ───────────────────────────────────────────────────────────
  if (state.stage === 'done') {
    const accepted = state.status === 'ACCEPTED';
    return (
      <div style={{
        textAlign: 'center', padding: '32px 28px',
        background: accepted ? 'rgba(34,197,94,0.08)' : 'rgba(239,68,68,0.08)',
        border: `1px solid ${accepted ? 'rgba(34,197,94,0.25)' : 'rgba(239,68,68,0.25)'}`,
        borderRadius: 16, margin: '0 28px 28px', animation: 'fadeUp 0.35s ease both',
      }}>
        <div style={{ width: 60, height: 60, borderRadius: '50%', background: accepted ? 'rgba(34,197,94,0.15)' : 'rgba(239,68,68,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
          {accepted
            ? <PartyPopper size={28} style={{ color: '#22c55e' }} />
            : <XCircle     size={28} style={{ color: '#ef4444' }} />
          }
        </div>
        <div style={{ fontSize: 18, fontWeight: 800, color: '#fff', marginBottom: 6 }}>
          {accepted ? "You're going! 🎉" : "Can't make it"}
        </div>
        <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.55)', lineHeight: 1.6 }}>
          {state.name && <><strong style={{ color: 'rgba(255,255,255,0.8)' }}>{state.name}</strong>, </>}
          {accepted
            ? 'Your RSVP has been confirmed. The host will see your response.'
            : 'Your response has been sent to the host.'}
        </div>
        {/* Allow changing mind */}
        <button
          onClick={() => setState({ stage: 'idle' })}
          style={{ marginTop: 16, fontSize: 11, color: 'rgba(255,255,255,0.35)', background: 'none', border: 'none', cursor: 'pointer', textDecoration: 'underline', fontFamily: 'inherit' }}
        >
          Change my response
        </button>
      </div>
    );
  }

  // ── Confirming / loading / error / idle ──────────────────────────────────
  const isPending = state.stage === 'confirming';
  const isLoading = state.stage === 'loading';

  return (
    <div style={{ padding: '0 28px 28px' }}>
      {/* Section title */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
        <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,0.08)' }} />
        <span style={{ fontSize: 11, fontWeight: 700, color: 'rgba(255,255,255,0.35)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
          Your RSVP
        </span>
        <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,0.08)' }} />
      </div>

      {/* Error banner */}
      {state.stage === 'error' && (
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '10px 14px', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)', borderRadius: 10, marginBottom: 14, fontSize: 13, color: '#fca5a5', lineHeight: 1.5 }}>
          <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 1, color: '#f87171' }} />
          <div>
            <div style={{ fontWeight: 600, color: '#fca5a5', marginBottom: 2 }}>Could not process RSVP</div>
            {state.message}
            <button onClick={() => setState({ stage: 'idle' })} style={{ display: 'block', marginTop: 6, fontSize: 11, color: 'rgba(255,255,255,0.4)', background: 'none', border: 'none', cursor: 'pointer', textDecoration: 'underline', fontFamily: 'inherit', padding: 0 }}>Try again</button>
          </div>
        </div>
      )}

      {/* Identity input — shows once a button is clicked */}
      {isPending && (
        <div style={{ marginBottom: 14, animation: 'fadeUp 0.25s ease both' }}>
          <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.6)', marginBottom: 8, lineHeight: 1.5 }}>
            Enter your <strong style={{ color: '#fff' }}>email</strong> or <strong style={{ color: '#fff' }}>phone number</strong> so we can find your invite:
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 10, background: 'rgba(255,255,255,0.07)', border: `1px solid ${identifier.trim() ? 'rgba(139,92,246,0.6)' : 'rgba(255,255,255,0.12)'}`, borderRadius: 10, padding: '0 14px', height: 44, transition: 'border-color 150ms' }}>
              {detectInputType(identifier) === 'phone'
                ? <Phone size={13} style={{ color: 'rgba(255,255,255,0.3)', flexShrink: 0 }} />
                : <Mail  size={13} style={{ color: 'rgba(255,255,255,0.3)', flexShrink: 0 }} />
              }
              <input
                autoFocus
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && submitRsvp()}
                placeholder="email@example.com  or  +91 98765 43210"
                style={{ flex: 1, background: 'none', border: 'none', outline: 'none', fontSize: 13, color: '#fff', fontFamily: 'inherit', minWidth: 0 }}
              />
            </div>
            <button
              onClick={submitRsvp}
              disabled={!identifier.trim() || isLoading}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '0 18px', height: 44, fontSize: 12, fontWeight: 700, border: 'none', background: state.pendingStatus === 'ACCEPTED' ? '#16a34a' : '#dc2626', color: '#fff', borderRadius: 10, cursor: !identifier.trim() ? 'not-allowed' : 'pointer', opacity: !identifier.trim() ? 0.5 : 1, fontFamily: 'inherit', flexShrink: 0, transition: 'opacity 150ms' }}
            >
              {isLoading
                ? <Loader2 size={14} style={{ animation: 'spin 0.8s linear infinite' }} />
                : state.pendingStatus === 'ACCEPTED' ? 'Confirm' : 'Confirm'
              }
            </button>
          </div>
          <button
            onClick={() => { setState({ stage: 'idle' }); setIdentifier(''); }}
            style={{ marginTop: 8, fontSize: 11, color: 'rgba(255,255,255,0.3)', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit', padding: 0 }}
          >
            ← Cancel
          </button>
        </div>
      )}

      {/* Accept / Decline buttons */}
      {!isPending && !isLoading && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <button
            onClick={() => startRsvp('DECLINED')}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              height: 52, fontSize: 14, fontWeight: 700,
              background: 'rgba(239,68,68,0.1)',
              border: '1.5px solid rgba(239,68,68,0.35)',
              borderRadius: 12, cursor: 'pointer', color: '#fca5a5',
              fontFamily: 'inherit', transition: 'all 160ms',
            }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = 'rgba(239,68,68,0.2)'; (e.currentTarget as HTMLElement).style.borderColor = 'rgba(239,68,68,0.6)'; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = 'rgba(239,68,68,0.1)'; (e.currentTarget as HTMLElement).style.borderColor = 'rgba(239,68,68,0.35)'; }}
          >
            <ThumbsDown size={16} /> Can't make it
          </button>

          <button
            onClick={() => startRsvp('ACCEPTED')}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              height: 52, fontSize: 14, fontWeight: 700,
              background: 'linear-gradient(135deg, #16a34a, #22c55e)',
              border: '1.5px solid rgba(34,197,94,0.5)',
              borderRadius: 12, cursor: 'pointer', color: '#fff',
              fontFamily: 'inherit', transition: 'all 160ms',
              boxShadow: '0 4px 20px rgba(34,197,94,0.25)',
            }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.boxShadow = '0 6px 28px rgba(34,197,94,0.4)'; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.boxShadow = '0 4px 20px rgba(34,197,94,0.25)'; }}
          >
            <ThumbsUp size={16} /> I'll be there!
          </button>
        </div>
      )}

      <p style={{ margin: '10px 0 0', fontSize: 11, color: 'rgba(255,255,255,0.25)', textAlign: 'center', lineHeight: 1.5 }}>
        Your response will be visible to the event host.
      </p>
    </div>
  );
}

// ── Main Page ──────────────────────────────────────────────────────────────────

export default function PrivateEventInvitePage() {
  const { code }            = useParams<{ code: string }>();
  const navigate            = useNavigate();
  const location            = useLocation();
  const { user, ready }     = useAuth();
  const [copied, setCopied] = useState(false);

  // Auto-scroll to chat when navigated with #chat hash (e.g. from My Invites)
  useEffect(() => {
    if (location.hash === '#chat') {
      // Delay slightly so the page finishes rendering before scrolling
      const t = setTimeout(() => {
        document.getElementById('chat')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 400);
      return () => clearTimeout(t);
    }
  }, [location.hash]);

  const { data: event, isLoading, isError } = useQuery({
    queryKey: ['invite', code],
    queryFn:  () => privateEventsApi.getPublic(code!),
    enabled:  !!code,
    retry:    false,
  });

  function handleCopy() {
    navigator.clipboard.writeText(window.location.href).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  }

  // ── Loading ──────────────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div style={{ minHeight: '100vh', background: '#0f0a1e', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 44, height: 44, borderRadius: '50%', border: '3px solid rgba(139,92,246,0.25)', borderTopColor: '#8b5cf6', animation: 'spin 0.8s linear infinite' }} />
          <span style={{ fontSize: 14, color: 'rgba(255,255,255,0.4)', letterSpacing: '0.04em' }}>Opening invite…</span>
        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  // ── Error ────────────────────────────────────────────────────────────────
  if (isError || !event) {
    return (
      <div style={{ minHeight: '100vh', background: '#0f0a1e', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <div style={{ textAlign: 'center', maxWidth: 380 }}>
          <div style={{ width: 64, height: 64, borderRadius: 20, background: 'rgba(239,68,68,0.15)', border: '1px solid rgba(239,68,68,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}>
            <AlertTriangle size={28} style={{ color: '#ef4444' }} />
          </div>
          <h2 style={{ margin: '0 0 10px', fontSize: 22, fontWeight: 800, color: '#fff' }}>Invite not found</h2>
          <p style={{ margin: '0 0 28px', fontSize: 14, color: 'rgba(255,255,255,0.5)', lineHeight: 1.7 }}>
            This link is invalid or the event has been removed.
          </p>
          <button
            onClick={() => navigate('/')}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '12px 24px', fontSize: 13, fontWeight: 600, background: '#8b5cf6', color: '#fff', border: 'none', borderRadius: 10, cursor: 'pointer', fontFamily: 'inherit' }}
          >
            Go to EventHub <ArrowRight size={14} />
          </button>
        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  const isPast     = new Date(event.startAt) < new Date();
  const guestCount = event._count?.invites ?? 0;

  return (
    <div style={{ minHeight: '100vh', background: '#0f0a1e', fontFamily: 'inherit' }}>
      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(18px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>

      {/* ── Minimal top bar ──────────────────────────────────────────────── */}
      <div style={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 20, padding: '0 24px', height: 52, display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'rgba(15,10,30,0.6)', backdropFilter: 'blur(12px)', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
        <button onClick={() => navigate('/')} style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
          <span style={{ width: 28, height: 28, borderRadius: 8, background: '#8b5cf6', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 800, color: '#fff', flexShrink: 0 }}>E</span>
          <span style={{ fontSize: 15, fontWeight: 700, color: '#fff', letterSpacing: '-0.01em' }}>EventHub</span>
        </button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 12px', borderRadius: 99, border: '1px solid rgba(139,92,246,0.4)', background: 'rgba(139,92,246,0.12)' }}>
          <Lock size={10} style={{ color: '#a78bfa' }} />
          <span style={{ fontSize: 11, fontWeight: 700, color: '#a78bfa', letterSpacing: '0.08em', textTransform: 'uppercase' }}>Private Event</span>
        </div>
      </div>

      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <div style={{ position: 'relative', width: '100%', height: 460, overflow: 'hidden' }}>
        {event.imageUrl
          ? <img src={event.imageUrl} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', filter: 'brightness(0.45) saturate(1.2)' }} />
          : <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(135deg, #1e1040 0%, #2d1b69 35%, #4c1d95 65%, #1a0533 100%)' }} />
        }
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to bottom, rgba(15,10,30,0.15) 0%, rgba(15,10,30,0) 25%, rgba(15,10,30,0.85) 75%, #0f0a1e 100%)' }} />
        <div style={{ position: 'absolute', bottom: 48, left: '50%', transform: 'translateX(-50%)', width: '100%', maxWidth: 680, padding: '0 24px' }}>
          {isPast && (
            <span style={{ display: 'inline-block', marginBottom: 10, fontSize: 11, fontWeight: 700, background: 'rgba(251,191,36,0.18)', color: '#fbbf24', padding: '4px 12px', borderRadius: 99, border: '1px solid rgba(251,191,36,0.3)', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              Past event
            </span>
          )}
          <h1 style={{ margin: '0 0 8px', fontSize: 'clamp(26px, 5vw, 44px)', fontWeight: 900, color: '#fff', lineHeight: 1.1, letterSpacing: '-0.02em', textShadow: '0 4px 24px rgba(0,0,0,0.5)' }}>
            {event.title}
          </h1>
          {event.host && (
            <p style={{ margin: 0, fontSize: 14, color: 'rgba(255,255,255,0.55)', fontWeight: 500 }}>
              Hosted by <span style={{ color: '#fff', fontWeight: 700 }}>{event.host.name}</span>
            </p>
          )}
        </div>
      </div>

      {/* ── Main card ────────────────────────────────────────────────────── */}
      <div style={{ maxWidth: 680, margin: '-28px auto 0', padding: '0 20px 60px', position: 'relative', zIndex: 2 }}>
        <div style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 20, overflow: 'hidden', backdropFilter: 'blur(20px)', animation: 'fadeUp 0.4s ease both' }}>

          {/* ── Event details ────────────────────────────────────────────── */}
          <div style={{ padding: '28px 28px 4px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 0 }}>
              <InfoRow icon={<CalendarDays size={16} style={{ color: '#a78bfa' }} />} label="Date & time"
                main={fmtDate(event.startAt)}
                sub={fmtTime(event.startAt) + (event.endAt ? ` → ${fmtTime(event.endAt)}` : '')}
              />
              <InfoRow icon={<MapPin size={16} style={{ color: '#a78bfa' }} />} label="Location"
                main={event.location}
              />
              <InfoRow icon={<Users size={16} style={{ color: '#a78bfa' }} />} label="Guests"
                main={guestCount > 0 ? `${guestCount} invited` : 'Invite only'}
                sub="Access by invitation"
              />
              {event.host && (
                <InfoRow icon={<Lock size={16} style={{ color: '#a78bfa' }} />} label="Hosted by"
                  main={event.host.name}
                  sub="Private event"
                />
              )}
            </div>
          </div>

          {/* ── Divider ──────────────────────────────────────────────────── */}
          <div style={{ height: 1, background: 'rgba(255,255,255,0.08)', margin: '8px 0 0' }} />

          {/* ── RSVP section ─────────────────────────────────────────────── */}
          <div style={{ paddingTop: 24 }}>
            <RsvpSection code={code!} />
          </div>

          {/* ── Divider ──────────────────────────────────────────────────── */}
          <div style={{ height: 1, background: 'rgba(255,255,255,0.06)', margin: '0 28px' }} />

          {/* ── Share link section ───────────────────────────────────────── */}
          <div style={{ padding: '20px 28px 28px' }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'rgba(255,255,255,0.3)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 10 }}>
              Share this invite
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 10, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, padding: '0 14px', height: 42, overflow: 'hidden' }}>
                <Lock size={11} style={{ color: 'rgba(255,255,255,0.25)', flexShrink: 0 }} />
                <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: 'monospace', flex: 1 }}>
                  {window.location.href}
                </span>
              </div>
              <button
                onClick={handleCopy}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: '0 18px', height: 42, flexShrink: 0, fontSize: 12, fontWeight: 700, background: copied ? '#22c55e' : 'linear-gradient(135deg, #7c3aed, #8b5cf6)', color: '#fff', border: 'none', borderRadius: 10, cursor: 'pointer', fontFamily: 'inherit', boxShadow: copied ? '0 4px 16px rgba(34,197,94,0.3)' : '0 4px 16px rgba(139,92,246,0.3)', transition: 'all 220ms ease' }}
              >
                {copied ? <><Check size={13} /> Copied!</> : <><Copy size={13} /> Copy</>}
              </button>
            </div>
            <p style={{ margin: '8px 0 0', fontSize: 11, color: 'rgba(255,255,255,0.25)', lineHeight: 1.5 }}>
              Only people with this link can view the event. Don't share it publicly.
            </p>
          </div>

          {/* ── Group chat ───────────────────────────────────────────────── */}
          <div id="chat" style={{ borderTop: '1px solid rgba(255,255,255,0.08)' }}>
            {!ready ? (
              /* Auth still resolving — don't flash "Sign in" for logged-in users */
              <div style={{ padding: '20px 28px', display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 16, height: 16, borderRadius: '50%', border: '2px solid rgba(139,92,246,0.3)', borderTopColor: '#8b5cf6', animation: 'spin 0.8s linear infinite', flexShrink: 0 }} />
                <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.3)' }}>Loading chat…</span>
              </div>
            ) : user ? (
              <GroupChat
                eventId={event.id}
                userId={user.id}
                userName={user.name}
                eventTitle={event.title}
              />
            ) : (
              <div style={{ padding: '20px 28px', display: 'flex', alignItems: 'center', gap: 12 }}>
                <MessageCircle size={18} style={{ color: 'rgba(255,255,255,0.25)', flexShrink: 0 }} />
                <p style={{ margin: 0, fontSize: 12, color: 'rgba(255,255,255,0.35)', lineHeight: 1.6 }}>
                  <Link
                    to="/login"
                    state={{ from: location }}
                    style={{ color: '#a78bfa', textDecoration: 'none', fontWeight: 700 }}
                  >
                    Sign in
                  </Link>{' '}
                  to join the group chat and talk to other guests.
                </p>
              </div>
            )}
          </div>
        </div>

        <div style={{ textAlign: 'center', marginTop: 24 }}>
          <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.18)' }}>
            Powered by <span style={{ color: 'rgba(139,92,246,0.6)', fontWeight: 600 }}>EventHub</span>
          </span>
        </div>
      </div>
    </div>
  );
}

// ── InfoRow ────────────────────────────────────────────────────────────────────

function InfoRow({ icon, label, main, sub }: { icon: React.ReactNode; label: string; main: string; sub?: string }) {
  return (
    <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', padding: '14px 0' }}>
      <span style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(139,92,246,0.15)', border: '1px solid rgba(139,92,246,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        {icon}
      </span>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 10, fontWeight: 700, color: 'rgba(255,255,255,0.3)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 3 }}>{label}</div>
        <div style={{ fontSize: 13, fontWeight: 700, color: '#fff', lineHeight: 1.3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{main}</div>
        {sub && <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)', marginTop: 2 }}>{sub}</div>}
      </div>
    </div>
  );
}
