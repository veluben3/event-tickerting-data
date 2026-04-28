import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import {
  LayoutDashboard, CalendarDays, CreditCard, Users, BarChart2,
  Plus, Bell, Search, Settings, Download, ChevronRight, LogOut,
} from 'lucide-react';
import { eventsApi, ticketsApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';

// ── Design-system primitives ────────────────────────────────────────────────

type PillTone = 'success' | 'warning' | 'danger' | 'info' | 'brand' | 'neutral';

const PILL_STYLES: Record<PillTone, { bg: string; color: string; border: string; dot: string }> = {
  success: { bg: '#ecf6ef', color: '#1a5230', border: '#d2ecd9', dot: '#2f8a4f' },
  warning: { bg: '#fbf3e4', color: '#6e4f0a', border: '#f5e3bf', dot: '#b5851a' },
  danger:  { bg: '#fbecec', color: '#6e1a16', border: '#f6d0d0', dot: '#b4322b' },
  info:    { bg: '#e9f3fa', color: '#1f5e8f', border: '#c7e1f2', dot: '#2a7bb8' },
  brand:   { bg: '#eef4fb', color: '#173f72', border: '#d6e4f4', dot: '#2563a8' },
  neutral: { bg: '#f1f5f9', color: '#334155', border: '#e2e8f0', dot: '#94a3b8' },
};

function Pill({ tone = 'neutral', dot, children }: { tone?: PillTone; dot?: boolean; children: React.ReactNode }) {
  const s = PILL_STYLES[tone];
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 6,
      padding: '2px 10px', borderRadius: 999, fontSize: 11, fontWeight: 600, lineHeight: '18px',
      background: s.bg, color: s.color, border: `1px solid ${s.border}`,
    }}>
      {dot && <span style={{ width: 6, height: 6, borderRadius: '50%', background: s.dot, flexShrink: 0 }} />}
      {children}
    </span>
  );
}

function statusTone(status: string): PillTone {
  switch (status) {
    case 'PUBLISHED': return 'success';
    case 'DRAFT': return 'neutral';
    case 'CANCELLED': return 'danger';
    case 'SOLD_OUT': return 'info';
    default: return 'neutral';
  }
}
function statusLabel(s: string) {
  if (s === 'PUBLISHED') return 'Published';
  if (s === 'DRAFT') return 'Draft';
  if (s === 'SOLD_OUT') return 'Sold out';
  return s.charAt(0) + s.slice(1).toLowerCase();
}

function ticketTone(status: string): PillTone {
  switch (status) {
    case 'PAID': return 'success';
    case 'PENDING': return 'warning';
    case 'FAILED': return 'danger';
    case 'CANCELLED': return 'neutral';
    case 'REFUNDED': return 'info';
    default: return 'neutral';
  }
}

// ── Sparkline ──────────────────────────────────────────────────────────────

function Sparkline({ points, color = 'var(--primary)' }: { points: number[]; color?: string }) {
  if (points.length < 2) return null;
  const W = 280, H = 56, PAD = 4;
  const max = Math.max(...points), min = Math.min(...points);
  const range = max - min || 1;
  const xs = (i: number) => PAD + (i * (W - PAD * 2)) / (points.length - 1);
  const ys = (v: number) => H - PAD - ((v - min) * (H - PAD * 2)) / range;
  const d = points.map((v, i) => `${i === 0 ? 'M' : 'L'} ${xs(i).toFixed(1)} ${ys(v).toFixed(1)}`).join(' ');
  const dA = `${d} L ${xs(points.length - 1).toFixed(1)} ${(H - PAD).toFixed(1)} L ${xs(0).toFixed(1)} ${(H - PAD).toFixed(1)} Z`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} style={{ display: 'block' }}>
      <defs>
        <linearGradient id="spark-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.18" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={dA} fill="url(#spark-grad)" />
      <path d={d} fill="none" stroke={color} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// ── Stat card ──────────────────────────────────────────────────────────────

function StatCard({ label, value, delta, deltaDir }: {
  label: string; value: string; delta?: string; deltaDir?: 'up' | 'down';
}) {
  return (
    <div style={{
      background: '#fff', border: '1px solid var(--border-1)', borderRadius: 'var(--radius-md)',
      padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 6,
    }}>
      <span style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--fg-3)' }}>
        {label}
      </span>
      <span style={{ fontSize: 28, fontWeight: 600, color: 'var(--fg-1)', fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.01em', lineHeight: 1.1 }}>
        {value}
      </span>
      {delta && (
        <span style={{ fontSize: 11, color: 'var(--fg-3)' }}>
          <span style={{ color: deltaDir === 'up' ? 'var(--green-600)' : 'var(--red-600)', fontWeight: 600 }}>
            {deltaDir === 'up' ? '▲' : '▼'} {delta}
          </span>
          {' '}vs previous 30d
        </span>
      )}
    </div>
  );
}

// ── Table helpers ──────────────────────────────────────────────────────────

const TH_STYLE = (right?: boolean): React.CSSProperties => ({
  textAlign: right ? 'right' : 'left',
  padding: '10px 18px',
  fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em',
  color: 'var(--fg-3)', borderBottom: '1px solid var(--border-1)', whiteSpace: 'nowrap',
  background: 'var(--bg-subtle)',
});
const TD = (right?: boolean, mono?: boolean): React.CSSProperties => ({
  padding: '12px 18px',
  textAlign: right ? 'right' : 'left',
  fontFamily: mono ? 'var(--font-mono)' : 'inherit',
  fontVariantNumeric: right ? 'tabular-nums' : undefined,
  fontSize: mono ? 12 : 13,
  borderBottom: '1px solid var(--border-1)',
  color: mono ? 'var(--fg-2)' : 'var(--fg-1)',
});

// ── Short ID ───────────────────────────────────────────────────────────────

function shortId(id: string) {
  return 'EV-' + id.slice(-6).toUpperCase();
}
function shortOrderId(id: string) {
  return 'EH-' + id.slice(-6).toUpperCase();
}

// ── Views ──────────────────────────────────────────────────────────────────

type View = 'dashboard' | 'events' | 'sales' | 'attendees' | 'reports';

function DashboardView({ onNav }: { onNav: (v: View) => void }) {
  const eventsQ = useQuery({ queryKey: ['org-events'], queryFn: () => eventsApi.mine() });
  const salesQ  = useQuery({ queryKey: ['org-sales'],  queryFn: () => ticketsApi.organizerSales() });

  const events = eventsQ.data?.items ?? [];
  const sales  = salesQ.data ?? [];
  const paid   = sales.filter((t) => t.status === 'PAID');

  const revenue = paid.reduce((s, t) => s + t.totalCents, 0) / 100;
  const tickets = paid.reduce((s, t) => s + t.quantity, 0);
  const liveCount = events.filter((e) => e.status === 'PUBLISHED').length;
  const fillRate = events.length > 0
    ? events.reduce((s, e) => s + (e.capacity > 0 ? e.ticketsSold / e.capacity : 0), 0) / events.length
    : 0;

  // Category breakdown from events
  const categoryMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const e of events) {
      const cat = e.category ?? 'OTHER';
      map[cat] = (map[cat] ?? 0) + e.ticketsSold;
    }
    return map;
  }, [events]);
  const totalSold = Object.values(categoryMap).reduce((s, v) => s + v, 0) || 1;
  const topCategories = Object.entries(categoryMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const topCat = topCategories[0];

  // Sparkline: tickets per event ordered by date (or flat mock if < 2 events)
  const sparkPoints = useMemo(() => {
    const pts = [...events]
      .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime())
      .map((e) => e.ticketsSold);
    return pts.length >= 2 ? pts : [0, 1, 2, 3, 5, 4, 7, 6, 9, 8, 12, 11, 15, 14, 18];
  }, [events]);

  return (
    <div style={{ maxWidth: 1280 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 20 }}>
        <div>
          <span style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--fg-3)' }}>Overview</span>
          <h1 style={{ margin: '2px 0 4px', fontSize: 24, fontWeight: 600, color: 'var(--fg-1)', letterSpacing: '-0.01em' }}>Organizer dashboard</h1>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--fg-3)' }}>Manage your listings and track sales across all live events.</p>
        </div>
        <button
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 6, height: 34, padding: '0 12px',
            fontSize: 13, fontWeight: 500, borderRadius: 'var(--radius-md)', border: '1px solid var(--border-2)',
            background: '#fff', color: 'var(--fg-2)', cursor: 'pointer',
          }}
        >
          <Download size={13} /> Export
        </button>
      </div>

      {/* KPI row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 14, marginBottom: 20 }}>
        <StatCard label="Live events"       value={String(liveCount)}   delta={liveCount > 0 ? String(liveCount) : undefined} deltaDir="up" />
        <StatCard label="Tickets sold (30d)" value={tickets.toLocaleString('en-IN')} />
        <StatCard label="Revenue (30d)"     value={`₹ ${revenue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`} />
        <StatCard label="Avg. fill rate"    value={`${(fillRate * 100).toFixed(1)}%`} />
      </div>

      {/* Chart + category */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 14, marginBottom: 20 }}>
        <div style={{ background: '#fff', border: '1px solid var(--border-1)', borderRadius: 'var(--radius-md)', padding: '16px 18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12 }}>
            <div>
              <span style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--fg-3)' }}>Tickets sold · all events</span>
              <div style={{ fontSize: 20, fontWeight: 600, color: 'var(--fg-1)', fontVariantNumeric: 'tabular-nums', marginTop: 2 }}>
                {tickets.toLocaleString('en-IN')} tickets
              </div>
            </div>
            <Pill tone="brand">By event</Pill>
          </div>
          <Sparkline points={sparkPoints} />
        </div>

        <div style={{ background: '#fff', border: '1px solid var(--border-1)', borderRadius: 'var(--radius-md)', padding: '16px 18px' }}>
          <span style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--fg-3)' }}>Top category</span>
          <div style={{ fontSize: 20, fontWeight: 600, color: 'var(--fg-1)', marginTop: 2 }}>
            {topCat ? topCat[0].charAt(0) + topCat[0].slice(1).toLowerCase() : '—'}
          </div>
          <div style={{ fontSize: 12, color: 'var(--fg-3)', marginTop: 4 }}>
            {topCat ? `${((topCat[1] / totalSold) * 100).toFixed(0)}% of sales · ${events.filter(e => e.category === topCat[0]).length} active events` : 'No data yet'}
          </div>
          <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12 }}>
            {topCategories.map(([cat, count]) => {
              const pct = Math.round((count / totalSold) * 100);
              return (
                <div key={cat} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ flex: '0 0 80px', color: 'var(--fg-2)', textTransform: 'capitalize' }}>
                    {cat.charAt(0) + cat.slice(1).toLowerCase()}
                  </span>
                  <span style={{ flex: 1, height: 6, background: 'var(--bg-sunken)', borderRadius: 3, overflow: 'hidden' }}>
                    <span style={{ display: 'block', width: `${pct}%`, height: '100%', background: 'var(--primary)' }} />
                  </span>
                  <span style={{ width: 32, textAlign: 'right', color: 'var(--fg-2)', fontVariantNumeric: 'tabular-nums' }}>{pct}%</span>
                </div>
              );
            })}
            {topCategories.length === 0 && (
              <span style={{ color: 'var(--fg-3)', fontSize: 12 }}>No events yet</span>
            )}
          </div>
        </div>
      </div>

      {/* Events table */}
      <section style={{ background: '#fff', border: '1px solid var(--border-1)', borderRadius: 'var(--radius-md)', overflow: 'hidden', marginBottom: 20 }}>
        <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border-1)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: 'var(--fg-1)' }}>Your events</h2>
            <div style={{ fontSize: 12, color: 'var(--fg-3)', marginTop: 2 }}>{events.length} total · sorted by date</div>
          </div>
          <button
            onClick={() => onNav('events')}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, color: 'var(--primary)', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 500 }}
          >
            View all <ChevronRight size={12} />
          </button>
        </div>
        {eventsQ.isLoading ? (
          <div style={{ padding: 24, color: 'var(--fg-3)', fontSize: 13 }}>Loading…</div>
        ) : events.length === 0 ? (
          <div style={{ padding: 40, textAlign: 'center', color: 'var(--fg-3)', fontSize: 13 }}>
            No events yet. <a href="/organizer/new" style={{ color: 'var(--primary)', fontWeight: 500 }}>Create your first event</a>
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr>
                {['ID', 'Event', 'City', 'Date', 'Sold', 'Status'].map((h, i) => (
                  <th key={h} style={TH_STYLE(i === 4)}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {events.slice(0, 6).map((e) => (
                <tr key={e.id} style={{ borderBottom: '1px solid var(--border-1)' }}>
                  <td style={TD(false, true)}>{shortId(e.id)}</td>
                  <td style={{ ...TD(), fontWeight: 500 }}>{e.title}</td>
                  <td style={{ ...TD(), color: 'var(--fg-2)' }}>{e.city}</td>
                  <td style={{ ...TD(), color: 'var(--fg-2)' }}>{format(new Date(e.startAt), 'MMM d, yyyy')}</td>
                  <td style={{ ...TD(true), fontWeight: 500 }}>{e.ticketsSold.toLocaleString('en-IN')}/{e.capacity.toLocaleString('en-IN')}</td>
                  <td style={TD()}><Pill tone={statusTone(e.status)} dot>{statusLabel(e.status)}</Pill></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* Recent sales */}
      <section style={{ background: '#fff', border: '1px solid var(--border-1)', borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
        <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border-1)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: 'var(--fg-1)' }}>Recent ticket sales</h2>
            <div style={{ fontSize: 12, color: 'var(--fg-3)', marginTop: 2 }}>Live purchase feed across all your events.</div>
          </div>
          <button
            onClick={() => onNav('sales')}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, color: 'var(--primary)', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 500 }}
          >
            View all <ChevronRight size={12} />
          </button>
        </div>
        {salesQ.isLoading ? (
          <div style={{ padding: 24, color: 'var(--fg-3)', fontSize: 13 }}>Loading…</div>
        ) : sales.length === 0 ? (
          <div style={{ padding: 24, color: 'var(--fg-3)', fontSize: 13 }}>No ticket sales yet.</div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr>
                {['Order', 'Event', 'Buyer', 'Qty', 'Amount', 'Status'].map((h, i) => (
                  <th key={h} style={TH_STYLE(i === 3 || i === 4)}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sales.slice(0, 5).map((t) => {
                const buyer = (t as unknown as { user?: { name: string } }).user?.name ?? t.userId.slice(0, 8);
                return (
                  <tr key={t.id} style={{ borderBottom: '1px solid var(--border-1)' }}>
                    <td style={TD(false, true)}>{shortOrderId(t.id)}</td>
                    <td style={{ ...TD(), maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.event?.title}</td>
                    <td style={{ ...TD(), color: 'var(--fg-2)' }}>{buyer}</td>
                    <td style={TD(true)}>{t.quantity}</td>
                    <td style={{ ...TD(true), fontWeight: 500 }}>
                      {(t.totalCents / 100).toLocaleString('en-IN', { style: 'currency', currency: t.currency ?? 'INR', maximumFractionDigits: 0 })}
                    </td>
                    <td style={TD()}><Pill tone={ticketTone(t.status)} dot>{t.status}</Pill></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

function EventsView({ onNew }: { onNew: () => void }) {
  const eventsQ = useQuery({ queryKey: ['org-events'], queryFn: () => eventsApi.mine() });
  const events = eventsQ.data?.items ?? [];

  return (
    <div style={{ maxWidth: 1280 }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 20 }}>
        <div>
          <span style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--fg-3)' }}>Events</span>
          <h1 style={{ margin: '2px 0 4px', fontSize: 24, fontWeight: 600, color: 'var(--fg-1)', letterSpacing: '-0.01em' }}>Your events</h1>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--fg-3)' }}>{events.length} total · click an event to view details.</p>
        </div>
        <button
          onClick={onNew}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 6, height: 36, padding: '0 14px',
            fontSize: 13, fontWeight: 500, borderRadius: 'var(--radius-md)', border: 'none',
            background: 'var(--primary)', color: '#fff', cursor: 'pointer',
          }}
        >
          <Plus size={14} /> New event
        </button>
      </div>

      <section style={{ background: '#fff', border: '1px solid var(--border-1)', borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
        {eventsQ.isLoading ? (
          <div style={{ padding: 32, textAlign: 'center', color: 'var(--fg-3)', fontSize: 13 }}>Loading…</div>
        ) : events.length === 0 ? (
          <div style={{ padding: 48, textAlign: 'center' }}>
            <div style={{ fontSize: 13, color: 'var(--fg-3)', marginBottom: 16 }}>No events yet.</div>
            <button
              onClick={onNew}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6, height: 36, padding: '0 14px',
                fontSize: 13, fontWeight: 500, borderRadius: 'var(--radius-md)', border: 'none',
                background: 'var(--primary)', color: '#fff', cursor: 'pointer',
              }}
            >
              <Plus size={14} /> Create your first event
            </button>
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr>
                {['ID', 'Event', 'Category', 'City', 'Date', 'Capacity', 'Sold', 'Fill', 'Status'].map((h, i) => (
                  <th key={h} style={TH_STYLE(i >= 5 && i <= 7)}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {events.map((e) => {
                const fill = e.capacity > 0 ? Math.round((e.ticketsSold / e.capacity) * 100) : 0;
                return (
                  <tr key={e.id} style={{ borderBottom: '1px solid var(--border-1)' }}>
                    <td style={TD(false, true)}>{shortId(e.id)}</td>
                    <td style={{ ...TD(), fontWeight: 500 }}>
                      <a href={`/events/${e.id}`} style={{ color: 'var(--fg-1)', textDecoration: 'none' }}>{e.title}</a>
                    </td>
                    <td style={{ ...TD(), color: 'var(--fg-2)', textTransform: 'capitalize' }}>
                      {e.category.charAt(0) + e.category.slice(1).toLowerCase()}
                    </td>
                    <td style={{ ...TD(), color: 'var(--fg-2)' }}>{e.city}</td>
                    <td style={{ ...TD(), color: 'var(--fg-2)', whiteSpace: 'nowrap' }}>{format(new Date(e.startAt), 'MMM d, yyyy')}</td>
                    <td style={TD(true)}>{e.capacity.toLocaleString('en-IN')}</td>
                    <td style={{ ...TD(true), fontWeight: 500 }}>{e.ticketsSold.toLocaleString('en-IN')}</td>
                    <td style={TD(true)}>
                      <span style={{ color: fill >= 80 ? 'var(--green-600)' : fill >= 50 ? 'var(--fg-2)' : 'var(--fg-3)', fontWeight: fill >= 80 ? 600 : 400 }}>
                        {fill}%
                      </span>
                    </td>
                    <td style={TD()}><Pill tone={statusTone(e.status)} dot>{statusLabel(e.status)}</Pill></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

function SalesView() {
  const salesQ = useQuery({ queryKey: ['org-sales'], queryFn: () => ticketsApi.organizerSales() });
  const [filter, setFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const sales = salesQ.data ?? [];
  const paid     = sales.filter((t) => t.status === 'PAID');
  const refunded = sales.filter((t) => t.status === 'REFUNDED');
  const gross    = paid.reduce((s, t) => s + t.totalCents, 0) / 100;
  const refAmt   = refunded.reduce((s, t) => s + t.totalCents, 0) / 100;

  const filtered = sales.filter((t) => {
    const matchStatus = statusFilter === 'All' || t.status === statusFilter.toUpperCase();
    const q = filter.toLowerCase();
    const buyer = (t as unknown as { user?: { name: string } }).user?.name ?? '';
    const matchText = !q || t.id.toLowerCase().includes(q) || (t.event?.title ?? '').toLowerCase().includes(q) || buyer.toLowerCase().includes(q);
    return matchStatus && matchText;
  });

  const totals = [
    { label: 'Gross revenue', value: `₹ ${gross.toLocaleString('en-IN', { maximumFractionDigits: 0 })}` },
    { label: 'Tickets sold', value: paid.reduce((s, t) => s + t.quantity, 0).toLocaleString('en-IN') },
    { label: 'Refunded', value: `₹ ${refAmt.toLocaleString('en-IN', { maximumFractionDigits: 0 })}` },
    { label: 'Net revenue', value: `₹ ${(gross - refAmt).toLocaleString('en-IN', { maximumFractionDigits: 0 })}` },
  ];

  return (
    <div style={{ maxWidth: 1280 }}>
      <div style={{ marginBottom: 20 }}>
        <span style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--fg-3)' }}>Sales</span>
        <h1 style={{ margin: '2px 0 4px', fontSize: 24, fontWeight: 600, color: 'var(--fg-1)', letterSpacing: '-0.01em' }}>Ticket sales ledger</h1>
        <p style={{ margin: 0, fontSize: 13, color: 'var(--fg-3)' }}>All orders across your events. Settled to payout account every Tuesday.</p>
      </div>

      {/* Summary tiles */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 14, marginBottom: 20 }}>
        {totals.map(({ label, value }) => (
          <div key={label} style={{ background: '#fff', border: '1px solid var(--border-1)', borderRadius: 'var(--radius-md)', padding: '14px 16px' }}>
            <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--fg-3)' }}>{label}</div>
            <div style={{ fontSize: 22, fontWeight: 600, color: 'var(--fg-1)', marginTop: 4, fontVariantNumeric: 'tabular-nums' }}>{value}</div>
          </div>
        ))}
      </div>

      {/* Ledger table */}
      <section style={{ background: '#fff', border: '1px solid var(--border-1)', borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
        <div style={{ padding: '12px 18px', borderBottom: '1px solid var(--border-1)', display: 'flex', gap: 8, alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <Search size={13} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--fg-4)' }} />
            <input
              placeholder="Filter by order ID, event, buyer…"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              style={{
                width: '100%', height: 32, padding: '0 10px 0 30px', fontSize: 13,
                border: '1px solid var(--border-2)', borderRadius: 'var(--radius-md)',
                outline: 'none', fontFamily: 'inherit', background: 'var(--bg-app)', color: 'var(--fg-1)',
              }}
            />
          </div>
          {['All', 'Paid', 'Pending', 'Failed', 'Refunded', 'Cancelled'].map((f) => (
            <button
              key={f}
              onClick={() => setStatusFilter(f)}
              style={{
                padding: '5px 12px', fontSize: 12, fontWeight: 500, borderRadius: 'var(--radius-md)', cursor: 'pointer',
                border: `1px solid ${f === statusFilter ? 'var(--primary)' : 'var(--border-2)'}`,
                background: f === statusFilter ? 'var(--primary-tint)' : '#fff',
                color: f === statusFilter ? 'var(--primary)' : 'var(--fg-2)',
                fontFamily: 'inherit', whiteSpace: 'nowrap',
              }}
            >
              {f}
            </button>
          ))}
        </div>

        {salesQ.isLoading ? (
          <div style={{ padding: 32, textAlign: 'center', color: 'var(--fg-3)', fontSize: 13 }}>Loading…</div>
        ) : filtered.length === 0 ? (
          <div style={{ padding: 32, textAlign: 'center', color: 'var(--fg-3)', fontSize: 13 }}>No sales match your filter.</div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr>
                {['Order', 'Event', 'Buyer', 'Qty', 'Amount', 'Status', 'Date'].map((h, i) => (
                  <th key={h} style={TH_STYLE(i === 3 || i === 4)}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((t) => {
                const buyer = (t as unknown as { user?: { name: string } }).user?.name ?? t.userId.slice(0, 8);
                return (
                  <tr key={t.id} style={{ borderBottom: '1px solid var(--border-1)' }}>
                    <td style={TD(false, true)}>{shortOrderId(t.id)}</td>
                    <td style={{ ...TD(), maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.event?.title}</td>
                    <td style={{ ...TD(), color: 'var(--fg-2)' }}>{buyer}</td>
                    <td style={TD(true)}>{t.quantity}</td>
                    <td style={{ ...TD(true), fontWeight: 500 }}>
                      {(t.totalCents / 100).toLocaleString('en-IN', { style: 'currency', currency: t.currency ?? 'INR', maximumFractionDigits: 0 })}
                    </td>
                    <td style={TD()}><Pill tone={ticketTone(t.status)} dot>{t.status}</Pill></td>
                    <td style={{ ...TD(), color: 'var(--fg-3)', fontSize: 12 }}>
                      {format(new Date(t.createdAt ?? Date.now()), 'MMM d, yyyy · HH:mm')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

// ── Console Shell ──────────────────────────────────────────────────────────

const NAV_ITEMS: { id: View; label: string; icon: React.ReactNode }[] = [
  { id: 'dashboard',  label: 'Dashboard',  icon: <LayoutDashboard size={16} strokeWidth={1.75} /> },
  { id: 'events',     label: 'Events',     icon: <CalendarDays    size={16} strokeWidth={1.75} /> },
  { id: 'sales',      label: 'Sales',      icon: <CreditCard      size={16} strokeWidth={1.75} /> },
  { id: 'attendees',  label: 'Attendees',  icon: <Users           size={16} strokeWidth={1.75} /> },
  { id: 'reports',    label: 'Reports',    icon: <BarChart2       size={16} strokeWidth={1.75} /> },
];

export default function OrganizerDashboardPage() {
  const [view, setView] = useState<View>('dashboard');
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const initials = user?.name
    ? user.name.split(' ').map((w: string) => w[0]).slice(0, 2).join('').toUpperCase()
    : 'ORG';

  const handleNew = () => navigate('/organizer/new');
  const handleLogout = () => { logout(); navigate('/'); };

  const renderView = () => {
    if (view === 'events') return <EventsView onNew={handleNew} />;
    if (view === 'sales')  return <SalesView />;
    if (view === 'attendees') return (
      <div style={{ maxWidth: 1280 }}>
        <h1 style={{ fontSize: 24, fontWeight: 600, color: 'var(--fg-1)', letterSpacing: '-0.01em', marginBottom: 8 }}>Attendees</h1>
        <p style={{ fontSize: 13, color: 'var(--fg-3)' }}>Attendee management coming soon.</p>
      </div>
    );
    if (view === 'reports') return (
      <div style={{ maxWidth: 1280 }}>
        <h1 style={{ fontSize: 24, fontWeight: 600, color: 'var(--fg-1)', letterSpacing: '-0.01em', marginBottom: 8 }}>Reports</h1>
        <p style={{ fontSize: 13, color: 'var(--fg-3)' }}>Advanced reporting coming soon.</p>
      </div>
    );
    return <DashboardView onNav={setView} />;
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '240px 1fr', minHeight: '100vh', background: 'var(--bg-app)' }}>

      {/* ── Sidebar ── */}
      <aside style={{
        background: '#0f172a',
        color: '#94a3b8',
        padding: '0',
        position: 'sticky',
        top: 0,
        height: '100vh',
        display: 'flex',
        flexDirection: 'column',
        overflowY: 'auto',
      }}>
        {/* Logo */}
        <div style={{
          padding: '18px 20px',
          display: 'flex', alignItems: 'center', gap: 10,
          borderBottom: '1px solid rgba(255,255,255,0.07)',
          flexShrink: 0,
        }}>
          <div style={{
            width: 28, height: 28, borderRadius: 8,
            background: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: '#fff', fontSize: 13, fontWeight: 800, letterSpacing: '-0.02em', flexShrink: 0,
          }}>
            EH
          </div>
          <div>
            <div style={{ color: '#fff', fontSize: 14, fontWeight: 700, letterSpacing: '-0.01em' }}>EventHub</div>
            <div style={{ fontSize: 10, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 600 }}>Console</div>
          </div>
        </div>

        {/* Nav */}
        <nav style={{ padding: '12px 8px', flex: 1 }}>
          {NAV_ITEMS.map((item) => {
            const active = item.id === view;
            return (
              <button
                key={item.id}
                onClick={() => setView(item.id)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 10,
                  padding: '9px 12px', width: '100%',
                  background: active ? 'rgba(255,255,255,0.09)' : 'transparent',
                  color: active ? '#fff' : '#94a3b8',
                  border: 'none', borderRadius: 'var(--radius-md)', cursor: 'pointer',
                  fontSize: 13, fontFamily: 'inherit', fontWeight: active ? 600 : 500,
                  textAlign: 'left', marginBottom: 2,
                  transition: 'background 120ms, color 120ms',
                }}
              >
                {item.icon}
                {item.label}
                {active && <span style={{ marginLeft: 'auto', width: 5, height: 5, borderRadius: '50%', background: 'var(--primary)', flexShrink: 0 }} />}
              </button>
            );
          })}
        </nav>

        {/* User footer */}
        <div style={{ padding: '12px', borderTop: '1px solid rgba(255,255,255,0.07)', flexShrink: 0 }}>
          <div style={{
            display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px',
            background: 'rgba(255,255,255,0.04)', borderRadius: 'var(--radius-md)',
          }}>
            <span style={{
              width: 30, height: 30, borderRadius: '50%', background: 'var(--primary)',
              color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 11, fontWeight: 700, flexShrink: 0,
            }}>
              {initials}
            </span>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: 12, color: '#fff', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {user?.name ?? 'Organizer'}
              </div>
              <div style={{ fontSize: 10, color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {user?.email}
              </div>
            </div>
            <button
              onClick={handleLogout}
              title="Log out"
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', padding: 2, display: 'flex' }}
            >
              <LogOut size={14} strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </aside>

      {/* ── Main ── */}
      <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>

        {/* Topbar */}
        <header style={{
          position: 'sticky', top: 0, zIndex: 20,
          background: 'rgba(255,255,255,0.92)',
          backdropFilter: 'saturate(1.1) blur(8px)',
          borderBottom: '1px solid var(--border-1)',
          padding: '0 28px', height: 56,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          flexShrink: 0,
        }}>
          <div style={{ position: 'relative', width: 340 }}>
            <Search size={13} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--fg-4)' }} />
            <input
              placeholder="Search events, orders, attendees…"
              style={{
                width: '100%', height: 34, padding: '0 10px 0 32px', fontSize: 13,
                border: '1px solid var(--border-2)', borderRadius: 'var(--radius-md)',
                outline: 'none', background: 'var(--bg-app)', fontFamily: 'inherit', color: 'var(--fg-1)',
              }}
            />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Pill tone="success" dot>All systems operational</Pill>
            <button style={{
              width: 34, height: 34, borderRadius: 'var(--radius-md)', background: 'transparent',
              border: '1px solid var(--border-1)', color: 'var(--fg-2)', cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <Bell size={15} strokeWidth={1.75} />
            </button>
            <button
              onClick={handleNew}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6, height: 34, padding: '0 12px',
                fontSize: 13, fontWeight: 500, borderRadius: 'var(--radius-md)', border: 'none',
                background: 'var(--primary)', color: '#fff', cursor: 'pointer',
              }}
            >
              <Plus size={14} strokeWidth={2} /> New event
            </button>
            <button
              onClick={() => {}}
              style={{
                width: 34, height: 34, borderRadius: 'var(--radius-md)', background: 'transparent',
                border: '1px solid var(--border-1)', color: 'var(--fg-2)', cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}
              title="Settings"
            >
              <Settings size={15} strokeWidth={1.75} />
            </button>
          </div>
        </header>

        {/* Content */}
        <main style={{ padding: 28, flex: 1, overflowY: 'auto' }}>
          {renderView()}
        </main>
      </div>
    </div>
  );
}
