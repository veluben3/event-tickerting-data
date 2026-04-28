import { useQuery } from '@tanstack/react-query';
import { Search, MapPin, Filter } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { eventsApi } from '../api/endpoints';
import EventCard from '../components/EventCard';
import type { EventCategory } from '../types';

const CATEGORIES: { value: EventCategory | ''; label: string }[] = [
  { value: '', label: 'All categories' },
  { value: 'MUSIC', label: 'Music' },
  { value: 'SPORTS', label: 'Sports' },
  { value: 'CONFERENCE', label: 'Conference' },
  { value: 'THEATRE', label: 'Theatre' },
  { value: 'FESTIVAL', label: 'Festival' },
  { value: 'COMEDY', label: 'Comedy' },
  { value: 'WORKSHOP', label: 'Workshop' },
  { value: 'OTHER', label: 'Other' },
];

export default function EventsListPage() {
  const navigate = useNavigate();
  const [city, setCity] = useState<string>('');
  const [category, setCategory] = useState<EventCategory | ''>('');
  const [q, setQ] = useState('');

  const citiesQ = useQuery({ queryKey: ['cities'], queryFn: () => eventsApi.cities() });

  const browseParams = useMemo(
    () => ({
      city: city || undefined,
      category: (category || undefined) as EventCategory | undefined,
      page: 1,
      pageSize: 24,
    }),
    [city, category],
  );

  const browseEventsQ = useQuery({
    queryKey: ['events', browseParams],
    queryFn: () => eventsApi.list(browseParams),
  });

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (q.trim()) {
      const params = new URLSearchParams({ q: q.trim() });
      if (city) params.append('city', city);
      if (category) params.append('category', category);

      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            params.append('lat', pos.coords.latitude.toString());
            params.append('lng', pos.coords.longitude.toString());
            navigate(`/search?${params.toString()}`);
          },
          () => {
            navigate(`/search?${params.toString()}`);
          },
          { timeout: 3000 },
        );
      } else {
        navigate(`/search?${params.toString()}`);
      }
    }
  }

  const total = browseEventsQ.data?.total ?? 0;

  return (
    <div>
      {/* Hero — flat navy */}
      <section style={{ background: 'var(--bg-inverse)', color: '#fff', borderBottom: '1px solid var(--slate-800)' }}>
        <div style={{ maxWidth: 1200, margin: '0 auto', padding: '56px 24px 48px' }}>
          <div style={{ maxWidth: 680 }}>
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '4px 10px',
              background: 'rgba(255,255,255,0.08)',
              borderRadius: 999,
              fontSize: 11,
              fontWeight: 600,
              color: 'var(--slate-300)',
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              marginBottom: 20,
            }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--blue-400)', display: 'inline-block', flexShrink: 0 }} />
              Live · {total > 0 ? `${total.toLocaleString()} events` : 'events'} this month
            </div>
            <h1 style={{
              margin: '0 0 12px',
              fontSize: 44,
              fontWeight: 600,
              lineHeight: 1.1,
              letterSpacing: '-0.02em',
              color: '#fff',
            }}>
              Events you'll actually show up for.
            </h1>
            <p style={{
              margin: '0 0 28px',
              fontSize: 16,
              color: 'var(--slate-300)',
              lineHeight: 1.6,
              maxWidth: 560,
            }}>
              Concerts, conferences, sports and workshops — filtered by city and the nights you're free.
            </p>
          </div>

          {/* Filter bar */}
          <form
            onSubmit={handleSearch}
            style={{
              background: '#fff',
              border: '1px solid var(--border-1)',
              borderRadius: 'var(--radius-lg)',
              padding: 8,
              display: 'grid',
              gridTemplateColumns: '1fr 180px 180px auto',
              gap: 8,
              alignItems: 'center',
              boxShadow: 'var(--shadow-2)',
            }}
          >
            <div style={{ position: 'relative' }}>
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
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search events, venues, or ask AI..."
                style={{
                  height: 40,
                  width: '100%',
                  padding: '0 12px 0 36px',
                  fontSize: 13,
                  border: 'none',
                  outline: 'none',
                  background: 'transparent',
                  fontFamily: 'inherit',
                  color: 'var(--fg-1)',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            <div style={{ position: 'relative' }}>
              <span style={{
                position: 'absolute',
                left: 10,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--fg-4)',
                display: 'flex',
                pointerEvents: 'none',
                zIndex: 1,
              }}>
                <MapPin size={13} />
              </span>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                style={{
                  height: 40,
                  width: '100%',
                  paddingLeft: 30,
                  paddingRight: 10,
                  fontSize: 13,
                  border: '1px solid var(--border-2)',
                  borderRadius: 'var(--radius-md)',
                  background: '#fff',
                  fontFamily: 'inherit',
                  color: 'var(--fg-1)',
                  outline: 'none',
                  appearance: 'auto',
                }}
              >
                <option value="">All cities</option>
                {(citiesQ.data ?? []).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div style={{ position: 'relative' }}>
              <span style={{
                position: 'absolute',
                left: 10,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--fg-4)',
                display: 'flex',
                pointerEvents: 'none',
                zIndex: 1,
              }}>
                <Filter size={13} />
              </span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as EventCategory)}
                style={{
                  height: 40,
                  width: '100%',
                  paddingLeft: 30,
                  paddingRight: 10,
                  fontSize: 13,
                  border: '1px solid var(--border-2)',
                  borderRadius: 'var(--radius-md)',
                  background: '#fff',
                  fontFamily: 'inherit',
                  color: 'var(--fg-1)',
                  outline: 'none',
                  appearance: 'auto',
                }}
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              className="btn-primary"
              style={{ height: 40, paddingLeft: 20, paddingRight: 20, whiteSpace: 'nowrap' }}
            >
              <Search size={14} /> Search
            </button>
          </form>
        </div>
      </section>

      {/* Results */}
      <section style={{ maxWidth: 1200, margin: '0 auto', padding: '40px 24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 20 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 22, fontWeight: 600, color: 'var(--fg-1)' }}>
              {city ? `Events in ${city}` : 'Upcoming events'}
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--fg-3)' }}>
              {total} result{total === 1 ? '' : 's'} · sorted by date
            </p>
          </div>
        </div>

        {browseEventsQ.isLoading ? (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
            gap: 16,
          }}>
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                style={{
                  height: 320,
                  border: '1px solid var(--border-1)',
                  borderRadius: 'var(--radius-lg)',
                  background: 'var(--slate-100)',
                  animation: 'pulse 1.5s ease-in-out infinite',
                }}
              />
            ))}
          </div>
        ) : (browseEventsQ.data?.items.length ?? 0) === 0 ? (
          <div className="card" style={{ padding: 40, textAlign: 'center', color: 'var(--fg-3)' }}>
            No events match your filters. Try a different city or category.
          </div>
        ) : (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
            gap: 16,
          }}>
            {browseEventsQ.data!.items.map((ev) => (
              <EventCard key={ev.id} event={ev} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
