import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Lock, Plus, Pencil, Trash2, Users, Link2, Check,
  X, CalendarDays, MapPin, Loader2, ImagePlus, ChevronRight, ArrowLeft,
  Mail, Phone, UserPlus, CheckCircle2, XCircle, Clock, MessageCircle,
} from 'lucide-react';
import { privateEventsApi } from '../api/endpoints';
import type { PrivateEventDto, PrivateEventInvite } from '../types';
import { useAuth } from '../context/AuthContext';
import GroupChat from '../components/GroupChat';

// ── Helpers ────────────────────────────────────────────────────────────────────

function fmt(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) +
    '  ·  ' + d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

function buildInviteUrl(code: string) {
  return `${window.location.origin}/invite/${code}`;
}

// ── Shared input styles ────────────────────────────────────────────────────────

const INPUT: React.CSSProperties = {
  height: 36, padding: '0 12px', fontSize: 13,
  border: '1px solid #e2e8f0', borderRadius: 8,
  background: '#fff', outline: 'none', fontFamily: 'inherit',
  color: '#0f172a', width: '100%', boxSizing: 'border-box',
};

// ── Event Form Modal ───────────────────────────────────────────────────────────

interface EventFormProps {
  initial?: PrivateEventDto;
  onClose: () => void;
  onSaved: (evt: PrivateEventDto) => void;
}

function EventFormModal({ initial, onClose, onSaved }: EventFormProps) {
  const isEdit = !!initial;
  const [title, setTitle]       = useState(initial?.title ?? '');
  const [location, setLocation] = useState(initial?.location ?? '');
  const [startAt, setStartAt]   = useState(
    initial?.startAt ? initial.startAt.slice(0, 16) : '',
  );
  const [endAt, setEndAt]       = useState(
    initial?.endAt ? initial.endAt.slice(0, 16) : '',
  );
  const [imageUrl, setImageUrl] = useState(initial?.imageUrl ?? '');
  const [busy, setBusy]         = useState(false);
  const [err, setErr]           = useState<string | null>(null);

  const imageInputRef = useRef<HTMLInputElement>(null);

  const valid = title.trim().length >= 1 && location.trim().length >= 1 && startAt !== '';

  async function handleSubmit() {
    if (!valid) return;
    setBusy(true);
    setErr(null);
    try {
      let saved: PrivateEventDto;
      if (isEdit) {
        saved = await privateEventsApi.update(initial!.id, {
          title:    title.trim(),
          location: location.trim(),
          startAt:  new Date(startAt).toISOString(),
          endAt:    endAt ? new Date(endAt).toISOString() : null,
          imageUrl: imageUrl.trim() || null,
        });
      } else {
        saved = await privateEventsApi.create({
          title:    title.trim(),
          location: location.trim(),
          startAt:  new Date(startAt).toISOString(),
          endAt:    endAt ? new Date(endAt).toISOString() : undefined,
          imageUrl: imageUrl.trim() || undefined,
        });
      }
      onSaved(saved);
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { error?: { message?: string } } } })
        ?.response?.data?.error?.message ?? 'Something went wrong';
      setErr(msg);
    } finally {
      setBusy(false);
    }
  }

  async function handleImageFile(file: File) {
    if (!isEdit) { setErr('Save the event first, then upload an image.'); return; }
    setBusy(true);
    try {
      const res = await privateEventsApi.uploadImage(initial!.id, file);
      setImageUrl(res.url);
    } catch { setErr('Image upload failed'); }
    finally { setBusy(false); }
  }

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 1000,
      background: 'rgba(15,23,42,0.65)', backdropFilter: 'blur(4px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20,
    }}>
      <div style={{
        background: '#fff', borderRadius: 16, width: '100%', maxWidth: 480,
        boxShadow: '0 24px 56px rgba(0,0,0,0.35)',
        display: 'flex', flexDirection: 'column', maxHeight: '90vh', overflow: 'hidden',
      }}>
        {/* Header */}
        <div style={{ padding: '18px 22px 14px', borderBottom: '1px solid #f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ width: 32, height: 32, borderRadius: 8, background: '#f0f4ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Lock size={15} style={{ color: '#4f46e5' }} />
            </span>
            <span style={{ fontSize: 15, fontWeight: 700, color: '#0f172a' }}>
              {isEdit ? 'Edit event' : 'New private event'}
            </span>
          </div>
          <button onClick={onClose} style={{ width: 28, height: 28, borderRadius: '50%', background: '#f1f5f9', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b' }}>
            <X size={14} />
          </button>
        </div>

        {/* Body */}
        <div style={{ padding: '20px 22px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Image preview */}
          <div
            onClick={() => imageInputRef.current?.click()}
            style={{
              width: '100%', height: 140, borderRadius: 10, overflow: 'hidden',
              border: '2px dashed #e2e8f0', cursor: 'pointer', position: 'relative',
              background: imageUrl ? '#000' : '#f8fafc', display: 'flex',
              alignItems: 'center', justifyContent: 'center', flexShrink: 0,
            }}
          >
            {imageUrl
              ? <img src={imageUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.92 }} />
              : <div style={{ textAlign: 'center', color: '#94a3b8' }}>
                  <ImagePlus size={22} style={{ margin: '0 auto 6px', display: 'block' }} />
                  <span style={{ fontSize: 12 }}>{isEdit ? 'Upload cover photo' : 'Add cover photo after saving'}</span>
                </div>
            }
            {imageUrl && (
              <div style={{ position: 'absolute', bottom: 8, right: 8, background: 'rgba(0,0,0,0.55)', borderRadius: 6, padding: '3px 8px', fontSize: 10, color: '#fff', backdropFilter: 'blur(4px)' }}>
                Click to change
              </div>
            )}
          </div>
          <input ref={imageInputRef} type="file" accept="image/*" style={{ display: 'none' }}
            onChange={(e) => e.target.files?.[0] && handleImageFile(e.target.files[0])} />

          {/* Or paste URL */}
          <div>
            <label style={{ fontSize: 11, fontWeight: 600, color: '#64748b', display: 'block', marginBottom: 4 }}>Image URL (optional)</label>
            <input style={INPUT} placeholder="https://…" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} />
          </div>

          <div>
            <label style={{ fontSize: 11, fontWeight: 600, color: '#64748b', display: 'block', marginBottom: 4 }}>Event title *</label>
            <input style={INPUT} placeholder="Rooftop Birthday Party" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>

          <div>
            <label style={{ fontSize: 11, fontWeight: 600, color: '#64748b', display: 'block', marginBottom: 4 }}>Location *</label>
            <input style={INPUT} placeholder="Skyline Terrace, MG Road, Bengaluru" value={location} onChange={(e) => setLocation(e.target.value)} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <label style={{ fontSize: 11, fontWeight: 600, color: '#64748b', display: 'block', marginBottom: 4 }}>Starts *</label>
              <input type="datetime-local" style={INPUT} value={startAt} onChange={(e) => setStartAt(e.target.value)} />
            </div>
            <div>
              <label style={{ fontSize: 11, fontWeight: 600, color: '#64748b', display: 'block', marginBottom: 4 }}>Ends</label>
              <input type="datetime-local" style={INPUT} value={endAt} onChange={(e) => setEndAt(e.target.value)} />
            </div>
          </div>

          {err && (
            <div style={{ padding: '8px 12px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, fontSize: 12, color: '#991b1b' }}>{err}</div>
          )}
        </div>

        {/* Footer */}
        <div style={{ padding: '12px 22px 18px', borderTop: '1px solid #f1f5f9', display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button onClick={onClose} style={{ padding: '8px 16px', fontSize: 12, fontWeight: 500, border: '1px solid #e2e8f0', background: '#fff', borderRadius: 8, cursor: 'pointer', color: '#475569', fontFamily: 'inherit' }}>
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={!valid || busy}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 22px', fontSize: 12, fontWeight: 600, border: 'none', background: '#4f46e5', color: '#fff', borderRadius: 8, cursor: (!valid || busy) ? 'not-allowed' : 'pointer', opacity: (!valid || busy) ? 0.6 : 1, fontFamily: 'inherit' }}
          >
            {busy ? <><Loader2 size={12} style={{ animation: 'spin 0.8s linear infinite' }} /> Saving…</> : isEdit ? 'Save changes' : 'Create event'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Invite Manager Panel ───────────────────────────────────────────────────────

interface InvitePanelProps {
  event: PrivateEventDto;
  onClose: () => void;
  onUpdated: () => void;
  initialTab?: 'invites' | 'chat';
}

function InvitePanel({ event, onClose, onUpdated, initialTab = 'invites' }: InvitePanelProps) {
  const [input, setInput]   = useState('');
  const [name, setName]     = useState('');
  const [busy, setBusy]     = useState(false);
  const [err, setErr]       = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [tab, setTab]       = useState<'invites' | 'chat'>(initialTab);
  const { user }            = useAuth();

  const inviteUrl = buildInviteUrl(event.inviteCode);

  function detectType(v: string): 'email' | 'phone' | null {
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return 'email';
    if (/^\+?[\d\s\-]{7,15}$/.test(v)) return 'phone';
    return null;
  }

  async function handleAdd() {
    const val = input.trim();
    if (!val) return;
    const type = detectType(val);
    if (!type) { setErr('Enter a valid email address or phone number'); return; }
    setBusy(true); setErr(null);
    try {
      await privateEventsApi.addInvites(event.id, [{
        name: name.trim() || undefined,
        ...(type === 'email' ? { email: val } : { phone: val }),
      }]);
      setInput(''); setName(''); onUpdated();
    } catch { setErr('Could not add invitee. They may already be on the list.'); }
    finally { setBusy(false); }
  }

  async function handleRemove(inv: PrivateEventInvite) {
    try { await privateEventsApi.removeInvite(event.id, inv.id); onUpdated(); }
    catch { /* silently retry on next render */ }
  }

  function handleCopy() {
    navigator.clipboard.writeText(inviteUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  const invites = event.invites ?? [];

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 1000,
      background: 'rgba(15,23,42,0.65)', backdropFilter: 'blur(4px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20,
    }}>
      <div style={{
        background: '#fff', borderRadius: 16, width: '100%', maxWidth: 520,
        boxShadow: '0 24px 56px rgba(0,0,0,0.35)',
        display: 'flex', flexDirection: 'column', maxHeight: '90vh',
      }}>
        {/* Header */}
        <div style={{ padding: '18px 22px 0', borderBottom: '1px solid #f1f5f9', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Lock size={15} style={{ color: '#4f46e5' }} />
                <span style={{ fontSize: 15, fontWeight: 700, color: '#0f172a' }}>{event.title}</span>
              </div>
              <p style={{ margin: '2px 0 0 23px', fontSize: 11, color: '#94a3b8' }}>Private event — host view</p>
            </div>
            <button onClick={onClose} style={{ width: 28, height: 28, borderRadius: '50%', background: '#f1f5f9', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b' }}>
              <X size={14} />
            </button>
          </div>
          {/* Tab bar */}
          <div style={{ display: 'flex', gap: 2 }}>
            {([
              { key: 'invites', label: 'Invites',    Icon: Users          },
              { key: 'chat',    label: 'Group Chat', Icon: MessageCircle  },
            ] as const).map(({ key, label, Icon }) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 5,
                  padding: '8px 16px', fontSize: 12, fontWeight: 600,
                  border: 'none', borderRadius: '8px 8px 0 0', cursor: 'pointer',
                  fontFamily: 'inherit', transition: 'all 150ms',
                  background: tab === key ? '#fff' : 'transparent',
                  color:      tab === key ? '#4f46e5' : '#94a3b8',
                  borderBottom: tab === key ? '2px solid #4f46e5' : '2px solid transparent',
                  marginBottom: tab === key ? -1 : 0,
                }}
              >
                <Icon size={12} /> {label}
              </button>
            ))}
          </div>
        </div>

        {/* ── INVITES TAB ──────────────────────────────────────────────────── */}
        {tab === 'invites' && (
        <div style={{ padding: '18px 22px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* Shareable link */}
          <div style={{ background: '#f8faff', border: '1px solid #e0e7ff', borderRadius: 10, padding: '12px 14px' }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#4f46e5', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>
              Shareable invite link
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <div style={{ flex: 1, fontSize: 12, color: '#334155', background: '#fff', border: '1px solid #e2e8f0', borderRadius: 6, padding: '7px 10px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: 'monospace' }}>
                {inviteUrl}
              </div>
              <button
                onClick={handleCopy}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '7px 14px', fontSize: 12, fontWeight: 600, border: 'none', background: copied ? '#dcfce7' : '#4f46e5', color: copied ? '#166534' : '#fff', borderRadius: 6, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0, transition: 'all 200ms' }}
              >
                {copied ? <><Check size={12} /> Copied!</> : <><Link2 size={12} /> Copy link</>}
              </button>
            </div>
            <p style={{ margin: '6px 0 0', fontSize: 11, color: '#64748b' }}>
              Anyone with this link can view the event details. Share it on WhatsApp, SMS, or email.
            </p>
          </div>

          {/* Add invitee */}
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: '#334155', marginBottom: 8 }}>Add invitee by email or phone</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <input
                style={INPUT}
                placeholder="Name (optional)"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  style={{ ...INPUT, flex: 1 }}
                  placeholder="email@example.com  or  +91 98765 43210"
                  value={input}
                  onChange={(e) => { setInput(e.target.value); setErr(null); }}
                  onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
                />
                <button
                  onClick={handleAdd}
                  disabled={busy || !input.trim()}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '0 16px', fontSize: 12, fontWeight: 600, border: 'none', background: '#4f46e5', color: '#fff', borderRadius: 8, cursor: busy || !input.trim() ? 'not-allowed' : 'pointer', opacity: busy || !input.trim() ? 0.5 : 1, fontFamily: 'inherit', flexShrink: 0, height: 36 }}
                >
                  {busy ? <Loader2 size={13} style={{ animation: 'spin 0.8s linear infinite' }} /> : <UserPlus size={13} />}
                  Add
                </button>
              </div>
            </div>
            {err && <div style={{ marginTop: 6, fontSize: 11, color: '#dc2626' }}>{err}</div>}
          </div>

          {/* Invite list */}
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: '#334155', marginBottom: 8 }}>
              Invited ({invites.length})
            </div>
            {invites.length === 0
              ? <div style={{ textAlign: 'center', padding: '24px 0', color: '#94a3b8', fontSize: 13 }}>No invites yet. Add someone above or share the link.</div>
              : (
                <>
                  {/* RSVP summary bar */}
                  <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                    {[
                      { status: 'ACCEPTED', label: 'Going',    bg: '#dcfce7', color: '#166534', icon: <CheckCircle2 size={11} /> },
                      { status: 'DECLINED', label: 'Not going', bg: '#fee2e2', color: '#991b1b', icon: <XCircle      size={11} /> },
                      { status: 'PENDING',  label: 'Pending',  bg: '#f1f5f9', color: '#475569', icon: <Clock        size={11} /> },
                    ].map(({ status, label, bg, color, icon }) => {
                      const count = invites.filter((i) => i.status === status).length;
                      return (
                        <div key={status} style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5, padding: '6px 0', background: bg, borderRadius: 8, fontSize: 11, fontWeight: 700, color }}>
                          {icon} {count} {label}
                        </div>
                      );
                    })}
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5, maxHeight: 280, overflowY: 'auto' }}>
                    {invites.map((inv) => {
                      const statusCfg = inv.status === 'ACCEPTED'
                        ? { bg: '#dcfce7', color: '#166534', icon: <CheckCircle2 size={11} />, label: 'Going' }
                        : inv.status === 'DECLINED'
                        ? { bg: '#fee2e2', color: '#991b1b', icon: <XCircle size={11} />, label: 'Not going' }
                        : { bg: '#f1f5f9', color: '#64748b', icon: <Clock size={11} />, label: 'Pending' };

                      return (
                        <div key={inv.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', background: inv.status === 'ACCEPTED' ? '#f0fdf4' : inv.status === 'DECLINED' ? '#fff1f1' : '#f8fafc', borderRadius: 8, border: `1px solid ${inv.status === 'ACCEPTED' ? '#bbf7d0' : inv.status === 'DECLINED' ? '#fecaca' : '#f1f5f9'}` }}>
                          <span style={{ width: 30, height: 30, borderRadius: '50%', background: inv.status === 'ACCEPTED' ? '#dcfce7' : inv.status === 'DECLINED' ? '#fee2e2' : '#e0e7ff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            {inv.email ? <Mail size={13} style={{ color: '#4f46e5' }} /> : <Phone size={13} style={{ color: '#4f46e5' }} />}
                          </span>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            {inv.name && <div style={{ fontSize: 12, fontWeight: 600, color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{inv.name}</div>}
                            <div style={{ fontSize: 11, color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {inv.email ?? inv.phone}
                            </div>
                          </div>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 10, fontWeight: 700, padding: '3px 8px', borderRadius: 99, background: statusCfg.bg, color: statusCfg.color, flexShrink: 0 }}>
                            {statusCfg.icon} {statusCfg.label}
                          </span>
                          <button onClick={() => handleRemove(inv)} style={{ width: 26, height: 26, borderRadius: 6, background: 'transparent', border: '1px solid #e2e8f0', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#dc2626', flexShrink: 0 }}>
                            <X size={11} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </>
              )
            }
          </div>
        </div>
        )}

        {/* ── CHAT TAB ─────────────────────────────────────────────────────── */}
        {tab === 'chat' && (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            {user ? (
              <GroupChat
                eventId={event.id}
                userId={user.id}
                userName={user.name}
                eventTitle={event.title}
              />
            ) : (
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, padding: 32, color: '#94a3b8' }}>
                <MessageCircle size={28} />
                <p style={{ margin: 0, fontSize: 13, textAlign: 'center', lineHeight: 1.6 }}>
                  Sign in to access the group chat.
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Main Page ──────────────────────────────────────────────────────────────────

export default function PrivateEventsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const qc = useQueryClient();

  const [showForm,     setShowForm]     = useState(false);
  const [editTarget,   setEditTarget]   = useState<PrivateEventDto | undefined>();
  const [inviteTarget, setInviteTarget] = useState<PrivateEventDto | undefined>();
  const [inviteTab,    setInviteTab]    = useState<'invites' | 'chat'>('invites');
  const [deleteId,     setDeleteId]     = useState<string | null>(null);
  const [copiedId,     setCopiedId]     = useState<string | null>(null);

  function openPanel(ev: PrivateEventDto, tab: 'invites' | 'chat' = 'invites') {
    setInviteTab(tab);
    setInviteTarget(ev);
  }

  const { data: events = [], isLoading } = useQuery({
    queryKey: ['private-events'],
    queryFn:  privateEventsApi.list,
  });

  // Fetch full event (with invites) when manage-invites panel is open
  const { data: fullEvent, refetch: refetchFull } = useQuery({
    queryKey: ['private-event', inviteTarget?.id],
    queryFn:  () => privateEventsApi.get(inviteTarget!.id),
    enabled:  !!inviteTarget,
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => privateEventsApi.delete(id),
    onSuccess:  () => { qc.invalidateQueries({ queryKey: ['private-events'] }); setDeleteId(null); },
  });

  function onSaved(saved: PrivateEventDto) {
    qc.invalidateQueries({ queryKey: ['private-events'] });
    setShowForm(false);
    setEditTarget(undefined);
    // If it was a create, auto-open the invite panel immediately
    if (!editTarget) setInviteTarget(saved);
  }

  function copyLink(code: string, id: string) {
    navigator.clipboard.writeText(buildInviteUrl(code)).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    });
  }

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc' }}>

      {/* Top bar */}
      <div style={{ background: '#fff', borderBottom: '1px solid #e2e8f0', padding: '0 24px', height: 56, display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, zIndex: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button onClick={() => navigate(-1)} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, color: '#64748b', background: 'none', border: 'none', cursor: 'pointer', padding: 0, fontFamily: 'inherit' }}>
            <ArrowLeft size={14} /> Back
          </button>
          <div style={{ width: 1, height: 18, background: '#e2e8f0' }} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ width: 28, height: 28, borderRadius: 8, background: '#ede9fe', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Lock size={14} style={{ color: '#4f46e5' }} />
            </span>
            <span style={{ fontSize: 15, fontWeight: 700, color: '#0f172a' }}>My Private Events</span>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {user && <span style={{ fontSize: 12, color: '#64748b' }}>Hi, {user.name.split(' ')[0]}</span>}
          <button
            onClick={() => { setEditTarget(undefined); setShowForm(true); }}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 16px', fontSize: 12, fontWeight: 600, border: 'none', background: '#4f46e5', color: '#fff', borderRadius: 8, cursor: 'pointer', fontFamily: 'inherit' }}
          >
            <Plus size={13} /> New event
          </button>
        </div>
      </div>

      {/* Content */}
      <div style={{ maxWidth: 900, margin: '0 auto', padding: '28px 20px' }}>

        {isLoading && (
          <div style={{ textAlign: 'center', padding: '60px 0', color: '#94a3b8' }}>
            <Loader2 size={24} style={{ animation: 'spin 0.9s linear infinite', margin: '0 auto 10px', display: 'block' }} />
            Loading your events…
          </div>
        )}

        {!isLoading && events.length === 0 && (
          <div style={{ textAlign: 'center', padding: '80px 20px' }}>
            <span style={{ width: 56, height: 56, borderRadius: 16, background: '#ede9fe', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
              <Lock size={24} style={{ color: '#4f46e5' }} />
            </span>
            <h2 style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 700, color: '#0f172a' }}>No private events yet</h2>
            <p style={{ margin: '0 0 20px', fontSize: 13, color: '#64748b', maxWidth: 340, marginLeft: 'auto', marginRight: 'auto', lineHeight: 1.6 }}>
              Create invite-only events for birthdays, reunions, team outings, or anything you want to keep private.
            </p>
            <button
              onClick={() => { setEditTarget(undefined); setShowForm(true); }}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '10px 22px', fontSize: 13, fontWeight: 600, border: 'none', background: '#4f46e5', color: '#fff', borderRadius: 8, cursor: 'pointer', fontFamily: 'inherit' }}
            >
              <Plus size={14} /> Create first event
            </button>
          </div>
        )}

        {!isLoading && events.length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 18 }}>
            {events.map((ev) => (
              <EventCard
                key={ev.id}
                event={ev}
                copied={copiedId === ev.id}
                onEdit={() => { setEditTarget(ev); setShowForm(true); }}
                onDelete={() => setDeleteId(ev.id)}
                onManageInvites={() => openPanel(ev, 'invites')}
                onOpenChat={() => openPanel(ev, 'chat')}
                onCopyLink={() => copyLink(ev.inviteCode, ev.id)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Delete confirmation */}
      {deleteId && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1010, background: 'rgba(15,23,42,0.65)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div style={{ background: '#fff', borderRadius: 14, maxWidth: 380, width: '100%', padding: '24px', boxShadow: '0 20px 48px rgba(0,0,0,0.35)' }}>
            <div style={{ width: 44, height: 44, borderRadius: 12, background: '#fee2e2', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}>
              <Trash2 size={20} style={{ color: '#dc2626' }} />
            </div>
            <h3 style={{ margin: '0 0 6px', fontSize: 16, fontWeight: 700, color: '#0f172a' }}>Delete event?</h3>
            <p style={{ margin: '0 0 20px', fontSize: 13, color: '#64748b', lineHeight: 1.6 }}>
              This will permanently delete the event and remove all {events.find(e => e.id === deleteId)?._count?.invites ?? 0} invites. This cannot be undone.
            </p>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button onClick={() => setDeleteId(null)} style={{ padding: '8px 16px', fontSize: 12, fontWeight: 500, border: '1px solid #e2e8f0', background: '#fff', borderRadius: 8, cursor: 'pointer', color: '#475569', fontFamily: 'inherit' }}>Cancel</button>
              <button
                onClick={() => deleteMut.mutate(deleteId)}
                disabled={deleteMut.isPending}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 18px', fontSize: 12, fontWeight: 600, border: 'none', background: '#dc2626', color: '#fff', borderRadius: 8, cursor: deleteMut.isPending ? 'not-allowed' : 'pointer', opacity: deleteMut.isPending ? 0.7 : 1, fontFamily: 'inherit' }}
              >
                {deleteMut.isPending ? <><Loader2 size={12} style={{ animation: 'spin 0.8s linear infinite' }} /> Deleting…</> : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit modal */}
      {showForm && (
        <EventFormModal
          initial={editTarget}
          onClose={() => { setShowForm(false); setEditTarget(undefined); }}
          onSaved={onSaved}
        />
      )}

      {/* Invite management panel */}
      {inviteTarget && fullEvent && (
        <InvitePanel
          event={fullEvent}
          initialTab={inviteTab}
          onClose={() => setInviteTarget(undefined)}
          onUpdated={() => { void refetchFull(); qc.invalidateQueries({ queryKey: ['private-events'] }); }}
        />
      )}
    </div>
  );
}

// ── Event Card ─────────────────────────────────────────────────────────────────

interface EventCardProps {
  event: PrivateEventDto;
  copied: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onManageInvites: () => void;
  onOpenChat: () => void;
  onCopyLink: () => void;
}

function EventCard({ event, copied, onEdit, onDelete, onManageInvites, onOpenChat, onCopyLink }: EventCardProps) {
  const isPast = new Date(event.startAt) < new Date();

  return (
    <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 14, overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.07)', transition: 'box-shadow 150ms', display: 'flex', flexDirection: 'column' }}>
      {/* Cover image */}
      <div style={{ height: 140, background: event.imageUrl ? '#000' : 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)', position: 'relative', flexShrink: 0 }}>
        {event.imageUrl
          ? <img src={event.imageUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.85 }} />
          : <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Lock size={32} style={{ color: 'rgba(255,255,255,0.35)' }} />
            </div>
        }
        {/* Private badge */}
        <span style={{ position: 'absolute', top: 10, left: 10, fontSize: 10, fontWeight: 700, background: 'rgba(0,0,0,0.55)', color: '#fff', padding: '3px 9px', borderRadius: 99, letterSpacing: '0.05em', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', gap: 4 }}>
          <Lock size={9} /> PRIVATE
        </span>
        {isPast && (
          <span style={{ position: 'absolute', top: 10, right: 10, fontSize: 10, fontWeight: 700, background: 'rgba(0,0,0,0.55)', color: '#fbbf24', padding: '3px 9px', borderRadius: 99, letterSpacing: '0.05em', backdropFilter: 'blur(4px)' }}>PAST</span>
        )}
      </div>

      {/* Body */}
      <div style={{ padding: '14px 16px 10px', flex: 1 }}>
        <h3 style={{ margin: '0 0 8px', fontSize: 14, fontWeight: 700, color: '#0f172a', lineHeight: 1.3 }}>{event.title}</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#475569' }}>
            <CalendarDays size={12} style={{ flexShrink: 0 }} /> {fmt(event.startAt)}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#475569', overflow: 'hidden' }}>
            <MapPin size={12} style={{ flexShrink: 0 }} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{event.location}</span>
          </div>
        </div>
      </div>

      {/* Invite count + actions */}
      <div style={{ padding: '8px 16px 12px', display: 'flex', flexDirection: 'column', gap: 8, borderTop: '1px solid #f1f5f9' }}>
        {/* Top row: invites + copy + edit/delete */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <button
            onClick={onManageInvites}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '5px 10px', fontSize: 11, fontWeight: 600, border: '1px solid #e0e7ff', background: '#f5f3ff', color: '#4f46e5', borderRadius: 7, cursor: 'pointer', fontFamily: 'inherit' }}
          >
            <Users size={11} /> {event._count?.invites ?? 0} invited <ChevronRight size={10} />
          </button>
          <button
            onClick={onCopyLink}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '5px 10px', fontSize: 11, fontWeight: 600, border: '1px solid #e2e8f0', background: copied ? '#dcfce7' : '#f8fafc', color: copied ? '#166534' : '#475569', borderRadius: 7, cursor: 'pointer', fontFamily: 'inherit', transition: 'all 180ms' }}
          >
            {copied ? <><Check size={11} /> Copied!</> : <><Link2 size={11} /> Copy link</>}
          </button>
          <div style={{ flex: 1 }} />
          <button onClick={onEdit} style={{ width: 28, height: 28, borderRadius: 7, border: '1px solid #e2e8f0', background: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#475569' }}>
            <Pencil size={12} />
          </button>
          <button onClick={onDelete} style={{ width: 28, height: 28, borderRadius: 7, border: '1px solid #fecaca', background: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#dc2626' }}>
            <Trash2 size={12} />
          </button>
        </div>
        {/* Chat button — full-width CTA */}
        <button
          onClick={onOpenChat}
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
            width: '100%', height: 34, fontSize: 12, fontWeight: 600,
            border: '1px solid rgba(79,70,229,0.3)',
            background: 'linear-gradient(135deg, rgba(79,70,229,0.08), rgba(124,58,237,0.08))',
            color: '#4f46e5', borderRadius: 8, cursor: 'pointer', fontFamily: 'inherit',
            transition: 'all 150ms',
          }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = 'linear-gradient(135deg, rgba(79,70,229,0.15), rgba(124,58,237,0.15))'; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = 'linear-gradient(135deg, rgba(79,70,229,0.08), rgba(124,58,237,0.08))'; }}
        >
          <MessageCircle size={13} /> Open group chat
        </button>
      </div>
    </div>
  );
}
