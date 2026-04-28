import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Inbox, CalendarDays, MapPin, ThumbsUp, ThumbsDown,
  CheckCircle2, XCircle, Clock, ExternalLink, ArrowLeft,
  Loader2, Lock, RefreshCw, MessageCircle, type LucideIcon,
} from 'lucide-react';
import { privateEventsApi } from '../api/endpoints';
import type { MyInviteDto, InviteStatus } from '../types';

// ── Helpers ────────────────────────────────────────────────────────────────────

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-IN', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
  });
}
function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

const STATUS_CFG: Record<InviteStatus, { label: string; bg: string; color: string; border: string; Icon: LucideIcon }> = {
  ACCEPTED: { label: 'Going',     bg: '#f0fdf4', color: '#15803d', border: '#bbf7d0', Icon: CheckCircle2 },
  DECLINED: { label: 'Not going', bg: '#fff1f1', color: '#b91c1c', border: '#fecaca', Icon: XCircle },
  PENDING:  { label: 'Pending',   bg: '#f8fafc', color: '#475569', border: '#e2e8f0', Icon: Clock },
};

// ── Invite card ────────────────────────────────────────────────────────────────

function InviteCard({ invite, onRsvp, busy }: {
  invite: MyInviteDto;
  onRsvp: (id: string, status: 'ACCEPTED' | 'DECLINED') => void;
  busy: boolean;
}) {
  const navigate   = useNavigate();
  const ev         = invite.event;
  const isPast     = new Date(ev.startAt) < new Date();
  const cfg        = STATUS_CFG[invite.status];
  const StatusIcon = cfg.Icon;
  const [hover, setHover] = useState<'accept' | 'decline' | null>(null);

  return (
    <div style={{
      background: '#fff',
      border: `1px solid ${invite.status === 'ACCEPTED' ? '#bbf7d0' : invite.status === 'DECLINED' ? '#fecaca' : '#e2e8f0'}`,
      borderRadius: 16,
      overflow: 'hidden',
      boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
      transition: 'box-shadow 150ms',
      display: 'flex',
      flexDirection: 'column',
    }}>

      {/* Cover image / colour block */}
      <div style={{ position: 'relative', height: 130, background: ev.imageUrl ? '#000' : 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)', flexShrink: 0, overflow: 'hidden' }}>
        {ev.imageUrl
          ? <img src={ev.imageUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.75 }} />
          : <Lock size={28} style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)', color: 'rgba(255,255,255,0.25)' }} />
        }
        {/* Status ribbon */}
        <div style={{
          position: 'absolute', top: 10, right: 10,
          display: 'inline-flex', alignItems: 'center', gap: 4,
          padding: '3px 10px', borderRadius: 99, fontSize: 10, fontWeight: 700,
          background: cfg.bg, color: cfg.color, border: `1px solid ${cfg.border}`,
          backdropFilter: 'blur(6px)',
        }}>
          <StatusIcon size={10} /> {cfg.label}
        </div>
        {isPast && (
          <div style={{ position: 'absolute', top: 10, left: 10, fontSize: 10, fontWeight: 700, background: 'rgba(0,0,0,0.5)', color: '#fbbf24', padding: '3px 9px', borderRadius: 99, backdropFilter: 'blur(4px)', letterSpacing: '0.05em' }}>
            PAST
          </div>
        )}
      </div>

      {/* Content */}
      <div style={{ padding: '14px 16px 12px', flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div>
          <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: '#0f172a', lineHeight: 1.25 }}>{ev.title}</h3>
          <p style={{ margin: '3px 0 0', fontSize: 11, color: '#94a3b8' }}>
            Invited by <strong style={{ color: '#64748b' }}>{ev.host.name}</strong>
          </p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#475569' }}>
            <CalendarDays size={12} style={{ flexShrink: 0, color: '#94a3b8' }} />
            {fmtDate(ev.startAt)} · {fmtTime(ev.startAt)}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#475569', overflow: 'hidden' }}>
            <MapPin size={12} style={{ flexShrink: 0, color: '#94a3b8' }} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ev.location}</span>
          </div>
        </div>
      </div>

      {/* Action footer */}
      <div style={{ borderTop: '1px solid #f1f5f9', padding: '10px 16px 14px', display: 'flex', flexDirection: 'column', gap: 8 }}>

        {/* RSVP buttons — always shown so user can change their mind */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <button
            disabled={busy}
            onClick={() => onRsvp(invite.id, 'DECLINED')}
            onMouseEnter={() => setHover('decline')}
            onMouseLeave={() => setHover(null)}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
              height: 36, fontSize: 12, fontWeight: 600,
              border: `1.5px solid ${hover === 'decline' ? '#ef4444' : invite.status === 'DECLINED' ? '#fca5a5' : '#e2e8f0'}`,
              borderRadius: 9, cursor: busy ? 'not-allowed' : 'pointer',
              background: invite.status === 'DECLINED' ? '#fff1f1' : '#fff',
              color: invite.status === 'DECLINED' ? '#b91c1c' : hover === 'decline' ? '#ef4444' : '#475569',
              fontFamily: 'inherit', transition: 'all 150ms', opacity: busy ? 0.6 : 1,
            }}
          >
            {busy ? <Loader2 size={12} style={{ animation: 'spin 0.8s linear infinite' }} /> : <ThumbsDown size={12} />}
            Can't go
          </button>

          <button
            disabled={busy}
            onClick={() => onRsvp(invite.id, 'ACCEPTED')}
            onMouseEnter={() => setHover('accept')}
            onMouseLeave={() => setHover(null)}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
              height: 36, fontSize: 12, fontWeight: 600,
              border: `1.5px solid ${invite.status === 'ACCEPTED' ? '#86efac' : hover === 'accept' ? '#22c55e' : '#e2e8f0'}`,
              borderRadius: 9, cursor: busy ? 'not-allowed' : 'pointer',
              background: invite.status === 'ACCEPTED'
                ? 'linear-gradient(135deg, #16a34a, #22c55e)'
                : hover === 'accept' ? 'linear-gradient(135deg, #16a34a, #22c55e)' : '#fff',
              color: invite.status === 'ACCEPTED' || hover === 'accept' ? '#fff' : '#475569',
              fontFamily: 'inherit', transition: 'all 150ms', opacity: busy ? 0.6 : 1,
              boxShadow: invite.status === 'ACCEPTED' ? '0 2px 10px rgba(34,197,94,0.3)' : 'none',
            }}
          >
            {busy ? <Loader2 size={12} style={{ animation: 'spin 0.8s linear infinite' }} /> : <ThumbsUp size={12} />}
            I'll go!
          </button>
        </div>

        {/* View invite page + join chat */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          <button
            onClick={() => navigate(`/invite/${ev.inviteCode}`)}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
              height: 32, fontSize: 11, fontWeight: 500,
              border: '1px solid #e2e8f0', borderRadius: 8, cursor: 'pointer',
              background: '#f8fafc', color: '#64748b', fontFamily: 'inherit',
            }}
          >
            <ExternalLink size={11} /> Event page
          </button>
          <button
            onClick={() => navigate(`/invite/${ev.inviteCode}#chat`)}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
              height: 32, fontSize: 11, fontWeight: 600,
              border: '1px solid rgba(139,92,246,0.35)', borderRadius: 8, cursor: 'pointer',
              background: 'rgba(139,92,246,0.07)', color: '#7c3aed', fontFamily: 'inherit',
              transition: 'all 150ms',
            }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = 'rgba(139,92,246,0.15)'; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = 'rgba(139,92,246,0.07)'; }}
          >
            <MessageCircle size={11} /> Join chat
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Page ───────────────────────────────────────────────────────────────────────

export default function MyInvitesPage() {
  const navigate = useNavigate();
  const qc       = useQueryClient();
  const [busyId, setBusyId] = useState<string | null>(null);

  const { data: invites = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['my-invites'],
    queryFn:  privateEventsApi.myInvites,
  });

  const rsvpMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'ACCEPTED' | 'DECLINED' }) =>
      privateEventsApi.rsvpAuthenticated(id, status),
    onMutate: ({ id }) => setBusyId(id),
    onSettled: () => {
      setBusyId(null);
      qc.invalidateQueries({ queryKey: ['my-invites'] });
    },
  });

  // Partition into upcoming vs past
  const upcoming = invites.filter((i) => new Date(i.event.startAt) >= new Date());
  const past     = invites.filter((i) => new Date(i.event.startAt) <  new Date());

  // Summary counts
  const accepted = invites.filter((i) => i.status === 'ACCEPTED').length;
  const pending  = invites.filter((i) => i.status === 'PENDING').length;
  const declined = invites.filter((i) => i.status === 'DECLINED').length;

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc' }}>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>

      {/* ── Top bar ────────────────────────────────────────────────────────── */}
      <div style={{ background: '#fff', borderBottom: '1px solid #e2e8f0', padding: '0 24px', height: 56, display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, zIndex: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button onClick={() => navigate(-1)} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, color: '#64748b', background: 'none', border: 'none', cursor: 'pointer', padding: 0, fontFamily: 'inherit' }}>
            <ArrowLeft size={14} /> Back
          </button>
          <div style={{ width: 1, height: 18, background: '#e2e8f0' }} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ width: 28, height: 28, borderRadius: 8, background: '#ede9fe', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Inbox size={14} style={{ color: '#4f46e5' }} />
            </span>
            <span style={{ fontSize: 15, fontWeight: 700, color: '#0f172a' }}>My Invites</span>
          </div>
        </div>
        <button
          onClick={() => refetch()}
          title="Refresh"
          style={{ width: 32, height: 32, borderRadius: 8, border: '1px solid #e2e8f0', background: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b' }}
        >
          <RefreshCw size={13} />
        </button>
      </div>

      <div style={{ maxWidth: 900, margin: '0 auto', padding: '24px 20px 60px' }}>

        {/* ── Loading ──────────────────────────────────────────────────────── */}
        {isLoading && (
          <div style={{ textAlign: 'center', padding: '80px 0', color: '#94a3b8' }}>
            <Loader2 size={26} style={{ animation: 'spin 0.9s linear infinite', margin: '0 auto 12px', display: 'block' }} />
            Loading your invites…
          </div>
        )}

        {/* ── Error ────────────────────────────────────────────────────────── */}
        {isError && (
          <div style={{ textAlign: 'center', padding: '60px 0', color: '#ef4444' }}>
            <p>Failed to load invites.</p>
            <button onClick={() => refetch()} style={{ fontSize: 13, color: '#4f46e5', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit', textDecoration: 'underline' }}>Try again</button>
          </div>
        )}

        {/* ── Empty ────────────────────────────────────────────────────────── */}
        {!isLoading && !isError && invites.length === 0 && (
          <div style={{ textAlign: 'center', padding: '80px 20px' }}>
            <span style={{ width: 56, height: 56, borderRadius: 16, background: '#ede9fe', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
              <Inbox size={24} style={{ color: '#4f46e5' }} />
            </span>
            <h2 style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 700, color: '#0f172a' }}>No invites yet</h2>
            <p style={{ margin: 0, fontSize: 13, color: '#64748b', maxWidth: 320, marginLeft: 'auto', marginRight: 'auto', lineHeight: 1.6 }}>
              When someone invites you to a private event using your email or phone number, it will appear here.
            </p>
          </div>
        )}

        {!isLoading && !isError && invites.length > 0 && (
          <>
            {/* ── Summary bar ────────────────────────────────────────────── */}
            <div style={{ display: 'flex', gap: 10, marginBottom: 24, flexWrap: 'wrap' }}>
              {[
                { label: 'Total invites', value: invites.length, bg: '#f1f5f9',  color: '#334155' },
                { label: 'Going',         value: accepted,       bg: '#f0fdf4',  color: '#15803d' },
                { label: 'Pending',       value: pending,        bg: '#fefce8',  color: '#92400e' },
                { label: 'Not going',     value: declined,       bg: '#fff1f1',  color: '#b91c1c' },
              ].map(({ label, value, bg, color }) => (
                <div key={label} style={{ flex: '1 1 120px', background: bg, borderRadius: 12, padding: '12px 16px', minWidth: 0 }}>
                  <div style={{ fontSize: 22, fontWeight: 800, color, lineHeight: 1 }}>{value}</div>
                  <div style={{ fontSize: 11, color, opacity: 0.75, marginTop: 3, fontWeight: 500 }}>{label}</div>
                </div>
              ))}
            </div>

            {/* ── Upcoming ───────────────────────────────────────────────── */}
            {upcoming.length > 0 && (
              <section style={{ marginBottom: 32 }}>
                <h2 style={{ margin: '0 0 14px', fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#64748b' }}>
                  Upcoming · {upcoming.length}
                </h2>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 16 }}>
                  {upcoming.map((inv) => (
                    <InviteCard
                      key={inv.id}
                      invite={inv}
                      busy={busyId === inv.id}
                      onRsvp={(id, status) => rsvpMut.mutate({ id, status })}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* ── Past ───────────────────────────────────────────────────── */}
            {past.length > 0 && (
              <section>
                <h2 style={{ margin: '0 0 14px', fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#94a3b8' }}>
                  Past · {past.length}
                </h2>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 16, opacity: 0.72 }}>
                  {past.map((inv) => (
                    <InviteCard
                      key={inv.id}
                      invite={inv}
                      busy={busyId === inv.id}
                      onRsvp={(id, status) => rsvpMut.mutate({ id, status })}
                    />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
