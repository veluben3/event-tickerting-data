import { useState, useRef, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { format, isToday, isYesterday } from 'date-fns';
import {
  Sparkles, Send, MapPin, CalendarDays, RefreshCw,
  CheckCircle, Music, Trophy, Briefcase, Mic2, PartyPopper,
  Smile, BookOpen, Search, Check, Star, Tag, Zap, Lightbulb,
  MessageCircle, Plus, Trash2, PanelLeft, ShoppingCart,
  CheckCircle2, Clock, XCircle, Ticket,
} from 'lucide-react';
import { eventsApi, chatApi, ticketsApi, aiChatApi } from '../api/endpoints';
import type { AiChatApiEvent, AiChatApiMessage } from '../api/endpoints';
import { useInterestProfile } from '../hooks/useInterestProfile';
import { useAuth } from '../context/AuthContext';
import type { AiSearchEventDto, EventCategory, EventTicketType, ChatSessionDto, ChatMessageDto, TicketDto } from '../types';

// ── Constants ─────────────────────────────────────────────────────────────────

const CATEGORY_OPTIONS: Array<{ value: EventCategory; label: string; icon: React.ReactNode }> = [
  { value: 'MUSIC',      label: 'Music',       icon: <Music size={13} /> },
  { value: 'SPORTS',     label: 'Sports',      icon: <Trophy size={13} /> },
  { value: 'CONFERENCE', label: 'Conferences', icon: <Briefcase size={13} /> },
  { value: 'THEATRE',    label: 'Theatre',     icon: <Mic2 size={13} /> },
  { value: 'FESTIVAL',   label: 'Festivals',   icon: <PartyPopper size={13} /> },
  { value: 'COMEDY',     label: 'Comedy',      icon: <Smile size={13} /> },
  { value: 'WORKSHOP',   label: 'Workshops',   icon: <BookOpen size={13} /> },
  { value: 'OTHER',      label: 'Other',       icon: <Sparkles size={13} /> },
];

const VIBE_OPTIONS  = [
  { label: 'Energetic & fun',        value: 'energetic' },
  { label: 'Thoughtful & learning',  value: 'thoughtful' },
  { label: 'Social & networking',    value: 'social' },
  { label: 'Everything',             value: 'any' },
];

const BUDGET_OPTIONS: Array<{ label: string; value: string; maxCents: number | null }> = [
  { label: 'Free only',    value: 'free', maxCents: 0 },
  { label: 'Under ₹500',  value: 'low',  maxCents: 50000 },
  { label: '₹500 – ₹2k', value: 'mid',  maxCents: 200000 },
  { label: 'No limit',     value: 'any',  maxCents: null },
];

const PLACEHOLDER =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 220'><rect width='400' height='220' fill='%231d4e8c'/><text x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' font-family='sans-serif' font-size='22' fill='white' opacity='0.6'>EventHub</text></svg>";

// ── Types ─────────────────────────────────────────────────────────────────────

interface QuickReply { label: string; value: string }

interface BookingCtx {
  event: AiSearchEventDto;
  step: 'select_ticket' | 'select_qty' | 'confirm' | 'processing' | 'done' | 'failed';
  ticketType?: EventTicketType;
  quantity?: number;
  ticketId?: string;
  orderRef?: string;
  ticketStatus?: string;
}

interface ChatMessage {
  id: string;
  role: 'ai' | 'user';
  text: string;
  events?: AiSearchEventDto[];
  quickReplies?: QuickReply[];
  multiSelect?: boolean;
  bookingCtxSnapshot?: BookingCtx;
  timestamp: Date;
  fromDb?: boolean;
}

type ChatStep =
  | 'welcome' | 'ask_categories' | 'ask_vibe' | 'ask_budget' | 'ask_city' | 'idle';

// ── Helpers ───────────────────────────────────────────────────────────────────

function mapAiChatEvent(e: AiChatApiEvent): AiSearchEventDto {
  return {
    id: e.id,
    organizerId: e.organizer_id ?? '',
    title: e.title,
    description: '',
    category: e.category as EventCategory,
    venue: e.venue,
    city: e.city,
    country: 'IN',
    startAt: e.start_at,
    endAt: e.end_at,
    priceCents: e.price_cents,
    currency: e.currency,
    capacity: 0,
    ticketsSold: 0,
    bannerUrl: e.banner_url ?? undefined,
    status: e.status as AiSearchEventDto['status'],
    createdAt: '',
    updatedAt: '',
    ticketTypes: (e.ticket_types ?? []).map((t, i) => ({
      id: t.id,
      name: t.name,
      description: t.description ?? null,
      priceCents: t.priceCents,
      position: t.position ?? i,
    })),
    score: e.score,
    sentiment: '',
    categorySummary: '',
    semanticTags: [],
    aiExplanation: e.ai_explanation ?? undefined,
  } as AiSearchEventDto;
}

function fmtPrice(cents: number, currency: string) {
  if (cents === 0) return 'Free';
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(cents / 100);
  } catch { return `₹${(cents / 100).toFixed(0)}`; }
}

function sessionDateLabel(dateStr: string) {
  const d = new Date(dateStr);
  if (isToday(d)) return 'Today';
  if (isYesterday(d)) return 'Yesterday';
  return format(d, 'MMM d');
}

// ── Sub-components ────────────────────────────────────────────────────────────

function TypingDots() {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8 }}>
      <div style={{
        display: 'flex',
        width: 30,
        height: 30,
        flexShrink: 0,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: '50%',
        background: 'var(--primary)',
        color: '#fff',
      }}>
        <Sparkles size={13} />
      </div>
      <div style={{
        borderRadius: 'var(--radius-lg)',
        border: '1px solid var(--border-1)',
        background: '#fff',
        padding: '10px 14px',
        boxShadow: 'var(--shadow-1)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          {[0, 150, 300].map((d) => (
            <span
              key={d}
              style={{
                width: 7,
                height: 7,
                borderRadius: '50%',
                background: 'var(--fg-4)',
                display: 'inline-block',
                animation: 'bounce 1s ease-in-out infinite',
                animationDelay: `${d}ms`,
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function BubbleText({ text }: { text: string }) {
  return (
    <>
      {text.split('\n').map((line, i) => (
        <p key={i} className={i > 0 ? 'mt-1' : ''}>
          {line.split(/\*\*(.*?)\*\*/).map((chunk, j) =>
            j % 2 === 1 ? <strong key={j}>{chunk}</strong> : chunk,
          )}
        </p>
      ))}
    </>
  );
}

function BookingResultCard({ ctx }: { ctx: BookingCtx }) {
  const statusMap = {
    done: { icon: <CheckCircle2 size={20} className="text-emerald-500" />, color: 'border-emerald-200 bg-emerald-50', label: 'Booking confirmed!' },
    failed: { icon: <XCircle size={20} className="text-red-500" />, color: 'border-red-200 bg-red-50', label: 'Booking failed' },
    processing: { icon: <Clock size={20} className="text-amber-500 animate-spin" />, color: 'border-amber-200 bg-amber-50', label: 'Processing…' },
  } as const;

  const s = statusMap[ctx.step as keyof typeof statusMap] ?? statusMap.processing;
  const colorMap = {
    done: { bg: 'var(--status-success-bg)', border: 'var(--status-success-bd)' },
    failed: { bg: 'var(--status-danger-bg)', border: 'var(--status-danger-bd)' },
    processing: { bg: 'var(--status-warning-bg)', border: 'var(--status-warning-bd)' },
  };
  const colors = colorMap[ctx.step as keyof typeof colorMap] ?? colorMap.processing;

  return (
    <div style={{
      borderRadius: 'var(--radius-md)',
      border: `1px solid ${colors.border}`,
      background: colors.bg,
      padding: '14px 16px',
      fontSize: 13,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, color: 'var(--fg-1)', marginBottom: 8 }}>
        {s.icon} {s.label}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: 'var(--fg-2)' }}>
        <div><span style={{ color: 'var(--fg-3)' }}>Event:</span> {ctx.event.title}</div>
        {ctx.ticketType && <div><span style={{ color: 'var(--fg-3)' }}>Ticket:</span> {ctx.ticketType.name} × {ctx.quantity ?? 1}</div>}
        {ctx.orderRef && (
          <div>
            <span style={{ color: 'var(--fg-3)' }}>Order ref:</span>{' '}
            <code style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>{ctx.orderRef}</code>
          </div>
        )}
        {ctx.step === 'done' && (
          <div style={{ marginTop: 10 }}>
            <Link
              to="/my-tickets"
              className="btn-secondary"
              style={{ height: 28, padding: '0 12px', fontSize: 12, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <Ticket size={11} /> View ticket
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

function EventMiniCard({
  event,
  onBook,
}: {
  event: AiSearchEventDto;
  onBook?: (event: AiSearchEventDto) => void;
}) {
  return (
    <div style={{
      display: 'flex',
      gap: 12,
      borderRadius: 'var(--radius-md)',
      border: '1px solid var(--border-1)',
      background: '#fff',
      padding: 10,
      transition: 'border-color 120ms, box-shadow 120ms',
    }}>
      <Link
        to={`/events/${event.id}`}
        style={{
          height: 60,
          width: 68,
          flexShrink: 0,
          overflow: 'hidden',
          borderRadius: 'var(--radius-sm)',
          background: 'var(--bg-sunken)',
          display: 'block',
          textDecoration: 'none',
        }}
      >
        <img
          src={event.bannerUrl ?? event.images?.[0]?.url ?? PLACEHOLDER}
          alt={event.title}
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          onError={(e) => ((e.target as HTMLImageElement).src = PLACEHOLDER)}
        />
      </Link>
      <div style={{ minWidth: 0, flex: 1 }}>
        <Link
          to={`/events/${event.id}`}
          style={{
            display: 'block',
            fontSize: 13,
            fontWeight: 600,
            color: 'var(--fg-1)',
            textDecoration: 'none',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {event.title}
        </Link>
        <div style={{ marginTop: 2, display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--fg-3)' }}>
          <MapPin size={10} style={{ flexShrink: 0 }} />
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {event.venue}, {event.city}
          </span>
        </div>
        <div style={{ marginTop: 4, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--fg-3)' }}>
            <CalendarDays size={10} />{format(new Date(event.startAt), 'MMM d, h:mm a')}
          </span>
          <span style={{
            fontFamily: 'var(--font-mono)',
            fontSize: 12,
            fontWeight: 600,
            color: 'var(--primary)',
            fontVariantNumeric: 'tabular-nums',
          }}>
            {fmtPrice(event.priceCents, event.currency)}
          </span>
        </div>
        {event.aiExplanation && (
          <p style={{
            marginTop: 3,
            fontSize: 11,
            color: 'var(--green-600)',
            fontStyle: 'italic',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}>
            {event.aiExplanation}
          </p>
        )}
      </div>
      {onBook && (
        <button
          onClick={() => onBook(event)}
          style={{
            flexShrink: 0,
            alignSelf: 'center',
            borderRadius: 'var(--radius-md)',
            background: 'var(--primary)',
            color: '#fff',
            border: 'none',
            padding: '6px 12px',
            fontSize: 12,
            fontWeight: 600,
            cursor: 'pointer',
            fontFamily: 'inherit',
          }}
        >
          Book
        </button>
      )}
    </div>
  );
}

// ── Sessions sidebar ──────────────────────────────────────────────────────────

function SessionsSidebar({
  sessions,
  activeId,
  onSelect,
  onNew,
  onDelete,
  onRename,
  isLoggedIn,
}: {
  sessions: ChatSessionDto[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
  onRename: (id: string, title: string) => void;
  isLoggedIn: boolean;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editVal, setEditVal] = useState('');

  return (
    <div style={{ display: 'flex', height: '100%', flexDirection: 'column' }}>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '10px 12px',
        borderBottom: '1px solid var(--border-1)',
      }}>
        <span className="eh-label">Chats</span>
        {isLoggedIn && (
          <button
            onClick={onNew}
            title="New chat"
            style={{
              display: 'flex',
              width: 26,
              height: 26,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 'var(--radius-md)',
              background: 'var(--primary)',
              color: '#fff',
              border: 'none',
              cursor: 'pointer',
            }}
          >
            <Plus size={13} />
          </button>
        )}
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '4px 0' }}>
        {!isLoggedIn ? (
          <div style={{ padding: '16px 12px', textAlign: 'center' }}>
            <MessageCircle size={22} style={{ color: 'var(--fg-4)', marginBottom: 8, display: 'block', margin: '0 auto 8px' }} />
            <p style={{ fontSize: 11, color: 'var(--fg-3)', marginBottom: 10 }}>
              Sign in to save and revisit your chat history
            </p>
            <Link
              to="/login"
              className="btn-primary"
              style={{ width: '100%', justifyContent: 'center', fontSize: 12, height: 30, textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}
            >
              Sign in
            </Link>
          </div>
        ) : sessions.length === 0 ? (
          <p style={{ padding: '16px 12px', fontSize: 11, color: 'var(--fg-4)', textAlign: 'center' }}>
            No saved chats yet
          </p>
        ) : (
          sessions.map((s) => (
            <div
              key={s.id}
              style={{
                position: 'relative',
                margin: '1px 4px',
                display: 'flex',
                cursor: 'pointer',
                alignItems: 'flex-start',
                gap: 8,
                borderRadius: 'var(--radius-sm)',
                padding: '8px 10px',
                background: s.id === activeId ? 'var(--primary-tint)' : 'transparent',
                color: s.id === activeId ? 'var(--primary)' : 'var(--fg-2)',
                transition: 'background 120ms',
              }}
              onClick={() => { if (editingId !== s.id) onSelect(s.id); }}
            >
              {editingId === s.id ? (
                <input
                  autoFocus
                  value={editVal}
                  onChange={(e) => setEditVal(e.target.value)}
                  onBlur={() => { onRename(s.id, editVal); setEditingId(null); }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') { onRename(s.id, editVal); setEditingId(null); }
                    if (e.key === 'Escape') setEditingId(null);
                  }}
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    width: '100%',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-focus)',
                    background: '#fff',
                    padding: '2px 6px',
                    fontSize: 12,
                    color: 'var(--fg-1)',
                    outline: 'none',
                    fontFamily: 'inherit',
                  }}
                />
              ) : (
                <>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <p
                      style={{
                        fontSize: 12,
                        fontWeight: 500,
                        margin: 0,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                      onDoubleClick={(e) => { e.stopPropagation(); setEditingId(s.id); setEditVal(s.title); }}
                    >
                      {s.title}
                    </p>
                    <p style={{ fontSize: 10, color: 'var(--fg-4)', margin: '2px 0 0' }}>
                      {sessionDateLabel(s.updatedAt)}
                    </p>
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); onDelete(s.id); }}
                    style={{
                      flexShrink: 0,
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      padding: 2,
                      color: 'var(--fg-4)',
                      borderRadius: 3,
                      display: 'none',
                    }}
                    className="group-hover-show"
                  >
                    <Trash2 size={11} />
                  </button>
                </>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function AiChatPage() {
  const { user } = useAuth();
  const { profile, updateProfile, resetProfile } = useInterestProfile();

  // ── Sessions state ──────────────────────────────────────────────────────────
  const [sessions, setSessions]       = useState<ChatSessionDto[]>([]);
  const [sessionId, setSessionId]     = useState<string | null>(null);
  const [mobileSessionsOpen, setMobileSessionsOpen] = useState(false);

  // ── Chat state ──────────────────────────────────────────────────────────────
  const [messages, setMessages]               = useState<ChatMessage[]>([]);
  const [step, setStep]                       = useState<ChatStep>('welcome');
  const [selectedCategories, setSelectedCategories] = useState<EventCategory[]>([]);
  const [isTyping, setIsTyping]               = useState(false);
  const isSearching = false;
  const [inputValue, setInputValue]           = useState('');

  // ── Right sidebar ───────────────────────────────────────────────────────────
  const [sidebarEvents, setSidebarEvents] = useState<AiSearchEventDto[]>([]);
  const [aiSummary, setAiSummary]         = useState<string | null>(null);

  // ── Booking state ───────────────────────────────────────────────────────────
  const [bookingCtx, setBookingCtx] = useState<BookingCtx | null>(null);

  const scrollRef  = useRef<HTMLDivElement>(null);
  const inputRef   = useRef<HTMLInputElement>(null);
  const idRef      = useRef(0);
  const initRef    = useRef(false);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // queue of messages to save; flushed after AI responds
  const saveQueue  = useRef<Array<{ role: 'ai' | 'user'; text: string; metadata?: unknown }>>([]);

  // ── Cleanup polling on unmount ──────────────────────────────────────────────
  useEffect(() => () => { if (pollingRef.current) clearInterval(pollingRef.current); }, []);

  // ── Load sessions on mount ──────────────────────────────────────────────────
  useEffect(() => {
    if (!user) return;
    chatApi.listSessions().then(setSessions).catch(() => {});
  }, [user]);

  function nextId() { idRef.current += 1; return `m${idRef.current}`; }

  const scrollBottom = useCallback(() => {
    requestAnimationFrame(() => { if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight; });
  }, []);

  // ── Message helpers ─────────────────────────────────────────────────────────

  const pushMessage = useCallback((msg: Omit<ChatMessage, 'id' | 'timestamp'>) => {
    setMessages((prev) => [...prev, { ...msg, id: nextId(), timestamp: new Date() }]);
    scrollBottom();
  }, [scrollBottom]);

  const aiSay = useCallback((
    text: string,
    opts?: { events?: AiSearchEventDto[]; quickReplies?: QuickReply[]; multiSelect?: boolean; delay?: number; meta?: unknown },
  ) => {
    setIsTyping(true);
    scrollBottom();
    setTimeout(() => {
      setIsTyping(false);
      pushMessage({ role: 'ai', text, events: opts?.events, quickReplies: opts?.quickReplies, multiSelect: opts?.multiSelect });
      saveQueue.current.push({ role: 'ai', text, metadata: opts?.meta });
    }, opts?.delay ?? 900);
  }, [pushMessage, scrollBottom]);

  // ── Persist messages to DB ──────────────────────────────────────────────────

  const flushSave = useCallback(async (sid: string) => {
    if (!user || saveQueue.current.length === 0) return;
    const batch = [...saveQueue.current];
    saveQueue.current = [];
    try {
      await chatApi.appendMessages(sid, batch);
    } catch { /* silent – chat works without persistence */ }
  }, [user]);

  // Ensure a session exists; create one if needed and return its id
  const ensureSession = useCallback(async (firstUserText: string): Promise<string> => {
    if (sessionId) return sessionId;
    if (!user) return '';
    const title = firstUserText.slice(0, 60) || 'New chat';
    const s = await chatApi.createSession(title);
    setSessions((prev) => [s, ...prev]);
    setSessionId(s.id);
    return s.id;
  }, [sessionId, user]);

  // ── Booking flow ────────────────────────────────────────────────────────────

  const startBooking = useCallback(async (event: AiSearchEventDto) => {
    // Always fetch the latest event data so we have accurate ticket types
    // (the AI chat response may have stale or missing ticket_types)
    aiSay('Looking up ticket options…', { delay: 200 });
    let richEvent = event;
    try {
      const fetched = await eventsApi.get(event.id);
      richEvent = { ...event, ticketTypes: fetched.ticketTypes ?? [], priceCents: fetched.priceCents, currency: fetched.currency };
    } catch {
      // fall back to whatever the AI response gave us
    }

    const types = richEvent.ticketTypes ?? [];
    if (types.length === 0) {
      // Don't set bookingCtx — no valid booking path exists
      aiSay(
        `Sorry, **${richEvent.title}** doesn't have any ticket types configured yet.`,
        {
          quickReplies: [
            { label: 'View event page', value: `__goto_event__${richEvent.id}` },
            { label: 'Search other events', value: '__free__' },
          ],
          delay: 300,
        },
      );
      return;
    }

    setBookingCtx({ event: richEvent, step: 'select_ticket' });
    const qr: QuickReply[] = types.map((t) => ({
      label: `${t.name} — ${fmtPrice(t.priceCents, richEvent.currency)}`,
      value: `__book_ticket__${t.id}`,
    }));
    qr.push({ label: 'Cancel', value: '__cancel_booking__' });
    aiSay(`Let's book **${richEvent.title}**! Choose a ticket type:`, { quickReplies: qr, delay: 400 });
  }, [aiSay]);

  const stopPolling = () => { if (pollingRef.current) { clearInterval(pollingRef.current); pollingRef.current = null; } };

  const startPolling = useCallback((ticketId: string, ctxSnapshot: BookingCtx) => {
    stopPolling();
    let attempts = 0;
    const MAX_ATTEMPTS = 30; // 60 seconds max
    pollingRef.current = setInterval(async () => {
      attempts += 1;
      try {
        const ticket: TicketDto = await ticketsApi.get(ticketId);
        if (ticket.status === 'PAID' || ticket.status === 'FAILED') {
          stopPolling();
          const finalCtx: BookingCtx = {
            ...ctxSnapshot,
            step: ticket.status === 'PAID' ? 'done' : 'failed',
            ticketId,
            orderRef: ticket.orderRef,
            ticketStatus: ticket.status,
          };
          setBookingCtx(finalCtx);
          const text = ticket.status === 'PAID'
            ? `**Booking confirmed!** Your order ref is \`${ticket.orderRef}\`. Check **My Tickets** for your e-ticket.`
            : `Payment failed for order \`${ticket.orderRef}\`. Please try again.`;
          pushMessage({
            role: 'ai',
            text,
            bookingCtxSnapshot: finalCtx,
            quickReplies: ticket.status === 'PAID'
              ? [{ label: 'View my tickets', value: '__my_tickets__' }, { label: 'Search more events', value: '__free__' }]
              : [{ label: 'Try again', value: `__rebook__${finalCtx.event.id}` }, { label: 'Search other events', value: '__free__' }],
          });
          saveQueue.current.push({ role: 'ai', text, metadata: { type: 'booking_result', ticketId, orderRef: ticket.orderRef, status: ticket.status } });
        } else if (attempts >= MAX_ATTEMPTS) {
          // Timed out — direct user to checkout page
          stopPolling();
          setBookingCtx(null);
          const text = `Payment is taking longer than expected. [Open checkout page](/checkout/${ticketId}) to track your order status.`;
          pushMessage({
            role: 'ai',
            text,
            quickReplies: [{ label: 'View checkout page', value: `__checkout__${ticketId}` }, { label: 'Search more events', value: '__free__' }],
          });
          saveQueue.current.push({ role: 'ai', text, metadata: { type: 'booking_timeout', ticketId } });
        }
      } catch {
        stopPolling();
        setBookingCtx(null);
        pushMessage({
          role: 'ai',
          text: `Couldn't check payment status. [View checkout page](/checkout/${ticketId}) to see your order.`,
          quickReplies: [{ label: 'View checkout page', value: `__checkout__${ticketId}` }, { label: 'Search more events', value: '__free__' }],
        });
      }
    }, 2000);
  }, [pushMessage]);

  // ── LLM chat (gpt-4o) ──────────────────────────────────────────────────────

  const callLlmChat = useCallback(async (userText: string) => {
    const history: AiChatApiMessage[] = messages
      .slice(-12)
      .filter((m) => !m.events || m.role === 'user')
      .map((m) => ({ role: m.role === 'ai' ? 'assistant' : 'user', content: m.text }));
    history.push({ role: 'user', content: userText });

    setIsTyping(true);
    scrollBottom();
    try {
      const res = await aiChatApi.send(history, {
        categories: profile.categories,
        vibe: profile.vibe ?? undefined,
        budget_max: profile.budgetMax,
        city: profile.city,
        lat: profile.lat,
        lng: profile.lng,
      });
      setIsTyping(false);
      const mapped = res.events.map(mapAiChatEvent);
      if (mapped.length > 0) {
        setSidebarEvents(mapped);
        setAiSummary(res.text);
      }
      pushMessage({
        role: 'ai',
        text: res.text,
        events: mapped.length > 0 ? mapped : undefined,
        quickReplies: mapped.length > 0
          ? [{ label: 'Refine search', value: '__free__' }, { label: 'Update interests', value: '__reset__' }]
          : undefined,
      });
      saveQueue.current.push({
        role: 'ai',
        text: res.text,
        metadata: mapped.length > 0
          ? { type: 'llm_search_results', eventIds: mapped.map((e) => e.id) }
          : { type: 'llm_chat' },
      });
    } catch {
      setIsTyping(false);
      aiSay("Couldn't reach the AI chat service. Please try again.", { delay: 300 });
    }
  }, [messages, profile, pushMessage, scrollBottom, aiSay]);

  // ── Quick reply handler ─────────────────────────────────────────────────────

  const handleQuickReply = useCallback((value: string, label: string) => {
    if (value === '__start_profile__') {
      pushMessage({ role: 'user', text: label });
      saveQueue.current.push({ role: 'user', text: label });
      setSelectedCategories([]);
      aiSay('Great! Which types of events get you excited? **(Pick all that apply)**', { multiSelect: true, delay: 600 });
      setStep('ask_categories');
      return;
    }
    if (value === '__reset__') {
      pushMessage({ role: 'user', text: 'Update my preferences' });
      saveQueue.current.push({ role: 'user', text: 'Update my preferences' });
      resetProfile(); setSelectedCategories([]);
      aiSay("Let's refresh your profile. Which event types do you enjoy?", { multiSelect: true, delay: 600 });
      setStep('ask_categories');
      return;
    }
    if (value === '__free__') {
      pushMessage({ role: 'user', text: 'Search directly' });
      saveQueue.current.push({ role: 'user', text: 'Search directly' });
      aiSay("Sure! Type anything below and I'll find matching events.", { delay: 500 });
      setStep('idle');
      setTimeout(() => inputRef.current?.focus(), 700);
      return;
    }
    if (value === '__recommendations__') {
      pushMessage({ role: 'user', text: 'Show my recommendations' });
      saveQueue.current.push({ role: 'user', text: 'Show my recommendations' });
      setStep('idle');
      setTimeout(() => callLlmChat('Show me top event recommendations based on my interests.'), 400);
      return;
    }
    if (value === '__skip_city__') {
      pushMessage({ role: 'user', text: 'Any city' });
      saveQueue.current.push({ role: 'user', text: 'Any city' });
      updateProfile({ city: null });
      setStep('idle');
      setTimeout(() => callLlmChat('Recommend events that match my interests.'), 500);
      return;
    }
    if (value === '__cancel_booking__') {
      pushMessage({ role: 'user', text: 'Cancel' });
      saveQueue.current.push({ role: 'user', text: 'Cancel booking' });
      setBookingCtx(null);
      aiSay('Booking cancelled. Anything else I can help with?', {
        quickReplies: [{ label: 'Keep searching', value: '__free__' }], delay: 400,
      });
      return;
    }
    if (value.startsWith('__book_ticket__')) {
      const ticketTypeId = value.replace('__book_ticket__', '');
      const types = bookingCtx?.event.ticketTypes as unknown as EventTicketType[] | undefined;
      const tt = types?.find((t) => t.id === ticketTypeId);
      if (!tt || !bookingCtx) return;
      pushMessage({ role: 'user', text: `${tt.name} — ${fmtPrice(tt.priceCents, bookingCtx.event.currency)}` });
      saveQueue.current.push({ role: 'user', text: `Selected ticket: ${tt.name}` });
      setBookingCtx((prev) => prev ? { ...prev, ticketType: tt, step: 'select_qty' } : null);
      aiSay('How many tickets would you like?', {
        quickReplies: [1, 2, 3, 4, 5].map((n) => ({ label: String(n), value: `__book_qty__${n}` })).concat({ label: 'Cancel', value: '__cancel_booking__' }),
        delay: 500,
      });
      return;
    }
    if (value.startsWith('__book_qty__')) {
      const qty = parseInt(value.replace('__book_qty__', ''), 10);
      if (!bookingCtx?.ticketType) return;
      const total = bookingCtx.ticketType.priceCents * qty;
      pushMessage({ role: 'user', text: `${qty} ticket${qty > 1 ? 's' : ''}` });
      saveQueue.current.push({ role: 'user', text: `Quantity: ${qty}` });
      setBookingCtx((prev) => prev ? { ...prev, quantity: qty, step: 'confirm' } : null);
      aiSay(
        `Here's your order summary:\n\n**${qty} × ${bookingCtx.ticketType.name}** — ${fmtPrice(total, bookingCtx.event.currency)}\nEvent: ${bookingCtx.event.title}\n\nShall I confirm this booking?`,
        { quickReplies: [{ label: 'Confirm booking', value: '__confirm_booking__' }, { label: 'Cancel', value: '__cancel_booking__' }], delay: 600 },
      );
      return;
    }
    if (value === '__confirm_booking__') {
      if (!bookingCtx?.ticketType || !bookingCtx.quantity) return;
      const ctxAtConfirm = { ...bookingCtx };
      pushMessage({ role: 'user', text: 'Confirm booking' });
      saveQueue.current.push({ role: 'user', text: 'Confirmed booking' });
      setBookingCtx((prev) => prev ? { ...prev, step: 'processing' } : null);
      aiSay('Processing your booking…', { delay: 200 });
      ticketsApi
        .purchase({ eventId: ctxAtConfirm.event.id, ticketTypeId: ctxAtConfirm.ticketType!.id, quantity: ctxAtConfirm.quantity! })
        .then((ticket) => {
          setBookingCtx((prev) => prev ? { ...prev, ticketId: ticket.id, orderRef: ticket.orderRef } : null);
          // Show immediate fallback link so the user is never stuck
          pushMessage({
            role: 'ai',
            text: `Order **${ticket.orderRef}** created — waiting for payment confirmation…\nIf this takes too long, you can [open the checkout page](/checkout/${ticket.id}) directly.`,
            quickReplies: [{ label: 'Open checkout page', value: `__checkout__${ticket.id}` }, { label: 'Cancel', value: '__cancel_booking__' }],
          });
          startPolling(ticket.id, { ...ctxAtConfirm, ticketId: ticket.id, orderRef: ticket.orderRef });
        })
        .catch((err: unknown) => {
          setBookingCtx(null);
          const msg = (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message ?? 'The server rejected the request.';
          aiSay(`Booking failed: ${msg}`, {
            quickReplies: [{ label: 'Try again', value: `__rebook__${ctxAtConfirm.event.id}` }, { label: 'Search other events', value: '__free__' }],
            delay: 300,
          });
        });
      return;
    }
    if (value.startsWith('__rebook__')) {
      const eventId = value.replace('__rebook__', '');
      const event = sidebarEvents.find((e) => e.id === eventId) ?? bookingCtx?.event;
      if (event) { pushMessage({ role: 'user', text: 'Try again' }); startBooking(event); }
      return;
    }
    if (value.startsWith('__goto_event__')) {
      const eventId = value.replace('__goto_event__', '');
      window.location.href = `/events/${eventId}`;
      return;
    }
    if (value.startsWith('__checkout__')) {
      const ticketId = value.replace('__checkout__', '');
      window.location.href = `/checkout/${ticketId}`;
      return;
    }
    if (value === '__my_tickets__') {
      window.location.href = '/my-tickets';
      return;
    }
    if (step === 'ask_vibe') {
      pushMessage({ role: 'user', text: label });
      saveQueue.current.push({ role: 'user', text: label });
      updateProfile({ vibe: value });
      aiSay("What's your typical budget per event?", { quickReplies: BUDGET_OPTIONS.map((b) => ({ label: b.label, value: b.value })), delay: 600 });
      setStep('ask_budget');
      return;
    }
    if (step === 'ask_budget') {
      pushMessage({ role: 'user', text: label });
      saveQueue.current.push({ role: 'user', text: label });
      updateProfile({ budgetMax: BUDGET_OPTIONS.find((b) => b.value === value)?.maxCents ?? null });
      aiSay("Which city are you based in? *(Type below, or skip to search everywhere)*", {
        quickReplies: [{ label: 'Skip — any city', value: '__skip_city__' }], delay: 600,
      });
      setStep('ask_city');
      return;
    }
  }, [step, bookingCtx, pushMessage, aiSay, updateProfile, resetProfile, startBooking, startPolling, sidebarEvents, callLlmChat]);

  // ── Category done ───────────────────────────────────────────────────────────

  const handleCategoriesDone = useCallback(() => {
    const cats = selectedCategories.length > 0 ? selectedCategories : (['OTHER'] as EventCategory[]);
    const labels = cats.map((c) => CATEGORY_OPTIONS.find((o) => o.value === c)?.label ?? c).join(', ');
    pushMessage({ role: 'user', text: `I enjoy: ${labels}` });
    saveQueue.current.push({ role: 'user', text: `Interests: ${labels}` });
    updateProfile({ categories: cats });
    aiSay('Nice choices! What vibe are you usually looking for?', { quickReplies: VIBE_OPTIONS, delay: 600 });
    setStep('ask_vibe');
  }, [selectedCategories, pushMessage, aiSay, updateProfile]);

  // ── Text input submit ───────────────────────────────────────────────────────

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    const val = inputValue.trim();
    if (!val || isSearching || isTyping) return;
    setInputValue('');
    pushMessage({ role: 'user', text: val });
    saveQueue.current.push({ role: 'user', text: val });

    if (step === 'ask_city') {
      updateProfile({ city: val });
      aiSay(`Got it — **${val}**! Finding events for you...`, { delay: 400 });
      setStep('idle');
      setTimeout(() => callLlmChat(`I'm in ${val}. Show me some great events here.`), 900);
      setTimeout(async () => {
        const sid = await ensureSession(val);
        if (sid) flushSave(sid);
      }, 1800);
      return;
    }

    // Default (idle) → real LLM chat powered by gpt-4o
    await callLlmChat(val);

    const sid = await ensureSession(val);
    if (sid) setTimeout(() => flushSave(sid), 1200);
  }, [inputValue, isSearching, isTyping, step, pushMessage, aiSay, updateProfile, callLlmChat, ensureSession, flushSave]);

  // ── Session management ──────────────────────────────────────────────────────

  const loadSession = useCallback(async (id: string) => {
    try {
      const s = await chatApi.getSession(id);
      setSessionId(id);
      setMessages(
        s.messages.map((m: ChatMessageDto) => ({
          id: m.id,
          role: m.role as 'ai' | 'user',
          text: m.text,
          timestamp: new Date(m.createdAt),
          fromDb: true,
          bookingCtxSnapshot: m.metadata?.type === 'booking_result'
            ? { event: {} as AiSearchEventDto, step: m.metadata.status === 'PAID' ? 'done' : 'failed', orderRef: m.metadata.orderRef as string, ticketId: m.metadata.ticketId as string }
            : undefined,
        })),
      );
      setStep('idle');
      setBookingCtx(null);
      setMobileSessionsOpen(false);
      setTimeout(scrollBottom, 100);
    } catch { /* ignore */ }
  }, [scrollBottom]);

  const newChat = useCallback(() => {
    setSessionId(null);
    setMessages([]);
    setStep('welcome');
    setBookingCtx(null);
    setSidebarEvents([]);
    setAiSummary(null);
    saveQueue.current = [];
    idRef.current = 0;
    initRef.current = false;
    setMobileSessionsOpen(false);
    setTimeout(() => { initRef.current = true; runInit(); }, 50);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const deleteSession = useCallback(async (id: string) => {
    await chatApi.deleteSession(id).catch(() => {});
    setSessions((prev) => prev.filter((s) => s.id !== id));
    if (sessionId === id) newChat();
  }, [sessionId, newChat]);

  const renameSession = useCallback(async (id: string, title: string) => {
    if (!title.trim()) return;
    await chatApi.updateTitle(id, title).catch(() => {});
    setSessions((prev) => prev.map((s) => s.id === id ? { ...s, title: title.trim() } : s));
  }, []);

  // ── Init welcome message ────────────────────────────────────────────────────

  const runInit = useCallback(() => {
    const hasProfile = profile.savedAt && profile.categories.length > 0;
    if (hasProfile) {
      const cats = profile.categories.map((c) => c.charAt(0) + c.slice(1).toLowerCase()).join(', ');
      aiSay(
        `Welcome back! Your saved interests: **${cats}**${profile.city ? ` in **${profile.city}**` : ''}. What would you like to do?`,
        { quickReplies: [{ label: 'Show recommendations', value: '__recommendations__' }, { label: 'Update preferences', value: '__reset__' }, { label: 'Free search', value: '__free__' }], delay: 700 },
      );
      setStep('idle');
    } else {
      aiSay(
        "Hi! I'm your **EventHub AI Assistant**. I find events tailored to your interests using semantic vector search.\n\nI can also help you **book tickets** right here in the chat.\n\nShall I ask a few questions to personalise your recommendations?",
        { quickReplies: [{ label: 'Personalise for me', value: '__start_profile__' }, { label: 'Search directly', value: '__free__' }], delay: 1000 },
      );
      setStep('welcome');
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;
    runInit();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Derived UI state ────────────────────────────────────────────────────────

  const lastAiMsg      = [...messages].reverse().find((m) => m.role === 'ai');
  const activeQRs      = (!isTyping && !isSearching && lastAiMsg?.quickReplies) ? lastAiMsg.quickReplies : [];
  const isMultiSelect  = (!isTyping && !isSearching && lastAiMsg?.multiSelect) ?? false;
  const showReplies    = activeQRs.length > 0 || isMultiSelect;
  const inputDisabled  = isTyping || isSearching || step === 'ask_categories' || step === 'ask_vibe' || step === 'ask_budget';

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div style={{ display: 'flex', flex: 1, overflow: 'hidden', background: 'var(--bg-app)' }}>

      {/* Sessions sidebar — left */}
      <div style={{
        display: mobileSessionsOpen ? 'flex' : 'none',
        width: 220,
        flexShrink: 0,
        flexDirection: 'column',
        borderRight: '1px solid var(--border-1)',
        background: '#fff',
      }} className="md-flex">
        <SessionsSidebar
          sessions={sessions}
          activeId={sessionId}
          onSelect={loadSession}
          onNew={newChat}
          onDelete={deleteSession}
          onRename={renameSession}
          isLoggedIn={!!user}
        />
      </div>

      {/* Mobile sessions backdrop */}
      {mobileSessionsOpen && (
        <div
          style={{ position: 'fixed', inset: 0, zIndex: 30, background: 'var(--bg-overlay)' }}
          onClick={() => setMobileSessionsOpen(false)}
        />
      )}

      {/* Chat panel */}
      <div style={{ display: 'flex', flex: 1, flexDirection: 'column', overflow: 'hidden' }}>

        {/* Top bar */}
        <div style={{
          flexShrink: 0,
          borderBottom: '1px solid var(--border-1)',
          background: '#fff',
          boxShadow: 'var(--shadow-1)',
        }}>
          <div style={{ display: 'flex', height: 52, alignItems: 'center', justifyContent: 'space-between', padding: '0 16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <button
                onClick={() => setMobileSessionsOpen(true)}
                style={{
                  display: 'flex',
                  width: 30,
                  height: 30,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 'var(--radius-md)',
                  color: 'var(--fg-3)',
                  border: 'none',
                  background: 'transparent',
                  cursor: 'pointer',
                }}
              >
                <PanelLeft size={15} />
              </button>
              <div style={{
                display: 'flex',
                width: 32,
                height: 32,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 'var(--radius-md)',
                background: 'var(--primary)',
                color: '#fff',
              }}>
                <Sparkles size={15} />
              </div>
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--fg-1)' }}>AI event assistant</div>
                <div style={{ fontSize: 11, color: 'var(--fg-4)' }}>Semantic search · profiling · booking</div>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {profile.savedAt && (
                <span className="pill pill-success">
                  <CheckCircle size={10} /> Interests saved
                </span>
              )}
              <button
                onClick={newChat}
                className="btn-secondary"
                style={{ height: 28, padding: '0 10px', fontSize: 12, gap: 5 }}
              >
                <RefreshCw size={11} /> New chat
              </button>
            </div>
          </div>
        </div>

        {/* Messages */}
        <div ref={scrollRef} style={{ flex: 1, overflowY: 'auto', padding: '20px 16px' }}>
          <div style={{ maxWidth: 640, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>

            {messages.map((msg) => (
              <div
                key={msg.id}
                style={{
                  display: 'flex',
                  alignItems: 'flex-end',
                  gap: 8,
                  flexDirection: msg.role === 'user' ? 'row-reverse' : 'row',
                }}
              >
                {msg.role === 'ai' && (
                  <div style={{
                    display: 'flex',
                    width: 28,
                    height: 28,
                    flexShrink: 0,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: '50%',
                    background: 'var(--primary)',
                    color: '#fff',
                  }}>
                    <Sparkles size={12} />
                  </div>
                )}
                <div style={{
                  display: 'flex',
                  maxWidth: '85%',
                  flexDirection: 'column',
                  gap: 6,
                  alignItems: msg.role === 'user' ? 'flex-end' : 'flex-start',
                }}>
                  <div style={{
                    borderRadius: msg.role === 'ai' ? 'var(--radius-lg)' : 'var(--radius-lg)',
                    padding: '10px 14px',
                    fontSize: 14,
                    lineHeight: 1.5,
                    boxShadow: 'var(--shadow-1)',
                    ...(msg.role === 'ai'
                      ? {
                          border: '1px solid var(--border-1)',
                          background: '#fff',
                          color: 'var(--fg-2)',
                        }
                      : {
                          background: 'var(--primary-tint)',
                          color: 'var(--blue-800)',
                          border: '1px solid var(--blue-200)',
                        }
                    ),
                  }}>
                    <BubbleText text={msg.text} />
                  </div>
                  {msg.events && msg.events.length > 0 && (
                    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {msg.events.map((ev) => (
                        <EventMiniCard key={ev.id} event={ev} onBook={user ? startBooking : undefined} />
                      ))}
                    </div>
                  )}
                  {msg.bookingCtxSnapshot && (msg.bookingCtxSnapshot.step === 'done' || msg.bookingCtxSnapshot.step === 'failed') && (
                    <BookingResultCard ctx={msg.bookingCtxSnapshot} />
                  )}
                  {msg.fromDb && (
                    <span style={{ fontSize: 9, color: 'var(--fg-4)', paddingLeft: 4 }}>History</span>
                  )}
                </div>
              </div>
            ))}

            {(isTyping || isSearching) && <TypingDots />}

            {/* Booking processing indicator */}
            {bookingCtx?.step === 'processing' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingLeft: 36 }}>
                <div style={{
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--status-warning-bd)',
                  background: 'var(--status-warning-bg)',
                  padding: '10px 14px',
                  fontSize: 13,
                  color: 'var(--status-warning-fg)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}>
                  <Clock size={13} style={{ animation: 'spin 1s linear infinite' }} />
                  Processing your payment...
                </div>
              </div>
            )}

            {/* Quick replies */}
            {showReplies && !isTyping && !isSearching && (
              <div style={{ paddingLeft: 36 }}>
                {isMultiSelect ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
                      {CATEGORY_OPTIONS.map((opt) => {
                        const active = selectedCategories.includes(opt.value);
                        return (
                          <button
                            key={opt.value}
                            onClick={() => setSelectedCategories((prev) => prev.includes(opt.value) ? prev.filter((c) => c !== opt.value) : [...prev, opt.value])}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 5,
                              borderRadius: 'var(--radius-full)',
                              border: `1px solid ${active ? 'var(--primary)' : 'var(--border-2)'}`,
                              background: active ? 'var(--primary)' : '#fff',
                              color: active ? '#fff' : 'var(--fg-2)',
                              padding: '6px 12px',
                              fontSize: 13,
                              fontWeight: 500,
                              cursor: 'pointer',
                              transition: 'all 120ms',
                              fontFamily: 'inherit',
                            }}
                          >
                            {opt.icon} {opt.label} {active && <Check size={10} />}
                          </button>
                        );
                      })}
                    </div>
                    <button
                      onClick={handleCategoriesDone}
                      disabled={selectedCategories.length === 0}
                      className="btn-primary"
                      style={{ height: 32, padding: '0 16px', fontSize: 13, alignSelf: 'flex-start' }}
                    >
                      <Check size={12} /> Done {selectedCategories.length > 0 && `(${selectedCategories.length})`}
                    </button>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
                    {activeQRs.map((qr) => (
                      <button
                        key={qr.value}
                        onClick={() => handleQuickReply(qr.value, qr.label)}
                        style={{
                          borderRadius: 'var(--radius-full)',
                          border: '1px solid var(--border-2)',
                          background: '#fff',
                          padding: '6px 14px',
                          fontSize: 13,
                          fontWeight: 500,
                          color: 'var(--fg-2)',
                          cursor: 'pointer',
                          boxShadow: 'var(--shadow-1)',
                          transition: 'border-color 120ms, background 120ms',
                          fontFamily: 'inherit',
                        }}
                      >
                        {qr.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Input bar */}
        <div style={{
          flexShrink: 0,
          borderTop: '1px solid var(--border-1)',
          background: '#fff',
          padding: '12px 16px',
        }}>
          <form onSubmit={handleSubmit} style={{ maxWidth: 640, margin: '0 auto', display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <span style={{
                position: 'absolute',
                left: 12,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--fg-4)',
                display: 'flex',
                pointerEvents: 'none',
              }}>
                <Search size={14} />
              </span>
              <input
                ref={inputRef}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder={
                  step === 'ask_city' ? 'Enter a city name...'
                  : inputDisabled ? 'Use the options above...'
                  : 'Search events or ask to book — "cricket this weekend", "book 2 VIP tickets"'
                }
                disabled={inputDisabled}
                style={{
                  width: '100%',
                  height: 36,
                  padding: '0 12px 0 34px',
                  fontSize: 13,
                  border: '1px solid var(--border-2)',
                  borderRadius: 'var(--radius-md)',
                  background: '#fff',
                  color: 'var(--fg-1)',
                  fontFamily: 'inherit',
                  outline: 'none',
                  boxSizing: 'border-box',
                  opacity: inputDisabled ? 0.5 : 1,
                  cursor: inputDisabled ? 'not-allowed' : 'text',
                }}
              />
            </div>
            <button
              type="submit"
              disabled={!inputValue.trim() || inputDisabled}
              className="btn-primary"
              style={{ width: 36, height: 36, padding: 0, flexShrink: 0 }}
            >
              <Send size={14} />
            </button>
          </form>
          <p style={{
            maxWidth: 640,
            margin: '6px auto 0',
            textAlign: 'center',
            fontSize: 10,
            color: 'var(--fg-4)',
          }}>
            Powered by Qdrant semantic vector search · chat history saved to your account
          </p>
        </div>
      </div>

      {/* Interests sidebar — right */}
      <aside style={{
        display: 'none',
        width: 320,
        flexShrink: 0,
        flexDirection: 'column',
        gap: 14,
        overflowY: 'auto',
        borderLeft: '1px solid var(--border-1)',
        background: '#fff',
        padding: 18,
      }} className="xl-flex">

        {/* Profile card */}
        <div style={{
          borderRadius: 'var(--radius-md)',
          border: '1px solid var(--border-1)',
          background: 'var(--primary-tint)',
          padding: 16,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 12 }}>
            <Star size={13} style={{ color: 'var(--primary)' }} />
            <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--fg-1)' }}>Your interests</span>
          </div>
          {profile.savedAt ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12 }}>
              {profile.categories.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                  {profile.categories.map((c) => (
                    <span key={c} className="pill pill-brand" style={{ fontSize: 11 }}>
                      {c.charAt(0) + c.slice(1).toLowerCase()}
                    </span>
                  ))}
                </div>
              )}
              {profile.vibe && profile.vibe !== 'any' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 5, color: 'var(--fg-2)' }}>
                  <Zap size={11} style={{ color: 'var(--amber-500)' }} />
                  <span style={{ fontWeight: 500, textTransform: 'capitalize' }}>{profile.vibe}</span>
                </div>
              )}
              {profile.city && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 5, color: 'var(--fg-2)' }}>
                  <MapPin size={11} style={{ color: 'var(--fg-3)' }} /> {profile.city}
                </div>
              )}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 4 }}>
                <span style={{ fontSize: 10, color: 'var(--fg-4)' }}>
                  Saved {format(new Date(profile.savedAt), 'MMM d, h:mm a')}
                </span>
                <button
                  onClick={() => handleQuickReply('__reset__', 'Update preferences')}
                  style={{ fontSize: 12, fontWeight: 500, color: 'var(--primary)', background: 'none', border: 'none', cursor: 'pointer', padding: 0, fontFamily: 'inherit' }}
                >
                  Edit
                </button>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <p style={{ margin: 0, fontSize: 12, color: 'var(--fg-3)' }}>
                Answer a few questions to save your preferences for personalised picks.
              </p>
              <button
                onClick={() => handleQuickReply('__start_profile__', 'Personalise for me')}
                className="btn-primary"
                style={{ height: 30, width: '100%', justifyContent: 'center', fontSize: 12 }}
              >
                <Sparkles size={11} /> Start profiling
              </button>
            </div>
          )}
        </div>

        {/* Booking status */}
        {bookingCtx && bookingCtx.step !== 'select_ticket' && bookingCtx.step !== 'select_qty' && bookingCtx.step !== 'confirm' && (
          <div style={{
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border-1)',
            background: '#fff',
            padding: 14,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 8 }}>
              <ShoppingCart size={13} style={{ color: 'var(--primary)' }} />
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--fg-1)' }}>Active booking</span>
            </div>
            <p style={{ margin: '0 0 4px', fontSize: 12, fontWeight: 500, color: 'var(--fg-1)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {bookingCtx.event.title}
            </p>
            {bookingCtx.ticketType && (
              <p style={{ margin: 0, fontSize: 11, color: 'var(--fg-3)' }}>
                {bookingCtx.quantity} × {bookingCtx.ticketType.name}
              </p>
            )}
            <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 5, fontSize: 11 }}>
              {bookingCtx.step === 'processing' && (
                <><Clock size={11} style={{ color: 'var(--amber-500)', animation: 'spin 1s linear infinite' }} /> <span style={{ color: 'var(--amber-600)' }}>Processing...</span></>
              )}
              {bookingCtx.step === 'done' && (
                <><CheckCircle2 size={11} style={{ color: 'var(--green-500)' }} /> <span style={{ color: 'var(--green-600)' }}>Confirmed!</span></>
              )}
              {bookingCtx.step === 'failed' && (
                <><XCircle size={11} style={{ color: 'var(--red-500)' }} /> <span style={{ color: 'var(--red-600)' }}>Failed</span></>
              )}
            </div>
          </div>
        )}

        {/* AI summary */}
        {aiSummary && (
          <div style={{
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--status-success-bd)',
            background: 'var(--status-success-bg)',
            padding: 14,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
              <Sparkles size={12} style={{ color: 'var(--green-600)' }} />
              <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--green-700)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                AI summary
              </span>
            </div>
            <p style={{ margin: 0, fontSize: 12, lineHeight: 1.5, color: 'var(--green-700)' }}>{aiSummary}</p>
          </div>
        )}

        {/* How it works */}
        {sidebarEvents.length === 0 && !bookingCtx && (
          <div style={{
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border-1)',
            background: 'var(--bg-subtle)',
            padding: 14,
          }}>
            <p className="eh-label" style={{ marginBottom: 12, display: 'block' }}>How it works</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[
                { icon: <MessageCircle size={13} style={{ color: 'var(--primary)' }} />, text: 'Answer interest questions' },
                { icon: <Search size={13} style={{ color: 'var(--blue-500)' }} />, text: 'AI builds a semantic query' },
                { icon: <Zap size={13} style={{ color: 'var(--amber-500)' }} />, text: 'Vector search finds best matches' },
                { icon: <ShoppingCart size={13} style={{ color: 'var(--green-500)' }} />, text: 'Book tickets inline in chat' },
                { icon: <Lightbulb size={13} style={{ color: 'var(--primary)' }} />, text: 'History saved to your account' },
              ].map(({ icon, text }, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                  <span style={{ marginTop: 1, flexShrink: 0 }}>{icon}</span>
                  <p style={{ margin: 0, fontSize: 12, color: 'var(--fg-2)' }}>{text}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Sidebar event list */}
        {sidebarEvents.length > 0 && (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Tag size={12} style={{ color: 'var(--fg-3)' }} />
                <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--fg-1)' }}>Matches</span>
              </div>
              <span className="pill pill-brand" style={{ fontSize: 11 }}>{sidebarEvents.length}</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {sidebarEvents.map((ev) => (
                <div key={ev.id} style={{
                  display: 'flex',
                  gap: 8,
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-1)',
                  padding: 8,
                  transition: 'border-color 120ms',
                }}>
                  <Link to={`/events/${ev.id}`} style={{
                    height: 44,
                    width: 52,
                    flexShrink: 0,
                    overflow: 'hidden',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--bg-sunken)',
                    display: 'block',
                    textDecoration: 'none',
                  }}>
                    <img
                      src={ev.bannerUrl ?? ev.images?.[0]?.url ?? PLACEHOLDER}
                      alt={ev.title}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      onError={(e) => ((e.target as HTMLImageElement).src = PLACEHOLDER)}
                    />
                  </Link>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <Link
                      to={`/events/${ev.id}`}
                      style={{ fontSize: 12, fontWeight: 600, color: 'var(--fg-1)', textDecoration: 'none', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                    >
                      {ev.title}
                    </Link>
                    <p style={{ margin: '2px 0', fontSize: 11, color: 'var(--fg-3)' }}>{ev.city}</p>
                    <p style={{ margin: 0, fontFamily: 'var(--font-mono)', fontSize: 11, fontWeight: 600, color: 'var(--primary)', fontVariantNumeric: 'tabular-nums' }}>
                      {fmtPrice(ev.priceCents, ev.currency)}
                    </p>
                  </div>
                  {user && (
                    <button
                      onClick={() => startBooking(ev)}
                      title="Book"
                      style={{
                        flexShrink: 0,
                        alignSelf: 'center',
                        borderRadius: 'var(--radius-sm)',
                        background: 'var(--primary-tint)',
                        color: 'var(--primary)',
                        border: 'none',
                        padding: 5,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                      }}
                    >
                      <ShoppingCart size={11} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Suggested searches */}
        {step === 'idle' && (
          <div>
            <p className="eh-label" style={{ marginBottom: 8, display: 'block' }}>Try asking</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
              {['free events near me', 'workshops this weekend', 'live music tonight', 'cricket match', 'comedy show'].map((q) => (
                <button
                  key={q}
                  onClick={() => { setInputValue(q); setTimeout(() => inputRef.current?.focus(), 100); }}
                  style={{
                    borderRadius: 'var(--radius-full)',
                    border: '1px solid var(--border-2)',
                    background: '#fff',
                    padding: '4px 10px',
                    fontSize: 11,
                    color: 'var(--fg-2)',
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    transition: 'border-color 120ms',
                  }}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}
      </aside>

      <style>{`
        @media (min-width: 768px) {
          .md-flex { display: flex !important; }
        }
        @media (min-width: 1280px) {
          .xl-flex { display: flex !important; }
        }
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes bounce {
          0%, 80%, 100% { transform: translateY(0); }
          40% { transform: translateY(-6px); }
        }
      `}</style>
    </div>
  );
}
