import { useQuery } from '@tanstack/react-query';
import { useSearchParams, Link } from 'react-router-dom';
import { MapPin, Calendar, Sparkles, ArrowLeft, Info } from 'lucide-react';
import { eventsApi } from '../api/endpoints';
import { format } from 'date-fns';
import EventCard from '../components/EventCard';

export default function SearchResultsPage() {
  const [searchParams] = useSearchParams();
  const q = searchParams.get('q') || '';
  const city = searchParams.get('city') || '';
  const category = searchParams.get('category') || '';
  const lat = searchParams.get('lat') ? parseFloat(searchParams.get('lat')!) : undefined;
  const lng = searchParams.get('lng') ? parseFloat(searchParams.get('lng')!) : undefined;

  const { data, isLoading } = useQuery({
    queryKey: ['semantic-search', { q, city, category, lat, lng }],
    queryFn: () => eventsApi.semanticSearch({ q, city, category, lat, lng, topK: 24 }),
    enabled: q.length > 0,
  });

  if (isLoading) {
    return (
      <div style={{ maxWidth: 1200, margin: '0 auto', padding: '80px 24px', textAlign: 'center' }}>
        <div style={{
          display: 'inline-block',
          width: 36,
          height: 36,
          borderRadius: '50%',
          border: '3px solid var(--primary)',
          borderTopColor: 'transparent',
          animation: 'spin 0.7s linear infinite',
          marginBottom: 16,
        }} />
        <p style={{ color: 'var(--fg-3)', fontSize: 14 }}>AI is analyzing events for you...</p>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  return (
    <div style={{ background: 'var(--bg-app)', minHeight: '100vh', paddingBottom: 80 }}>
      {/* Sub-header */}
      <div style={{
        background: '#fff',
        borderBottom: '1px solid var(--border-1)',
        position: 'sticky',
        top: 0,
        zIndex: 10,
      }}>
        <div style={{
          maxWidth: 1200,
          margin: '0 auto',
          padding: '0 24px',
          height: 52,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
        }}>
          <Link
            to="/"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 13,
              color: 'var(--fg-2)',
              textDecoration: 'none',
              fontWeight: 500,
            }}
          >
            <ArrowLeft size={15} /> Back to events
          </Link>
          <div style={{ fontSize: 13, color: 'var(--fg-3)' }}>
            {data?.total ?? 0} results for &ldquo;{q}&rdquo;
          </div>
        </div>
      </div>

      <div style={{ maxWidth: 1200, margin: '0 auto', padding: '32px 24px' }}>
        {/* AI answer block */}
        {data?.answer && (
          <div style={{
            background: 'var(--primary-tint)',
            border: '1px solid var(--blue-200)',
            borderRadius: 'var(--radius-lg)',
            padding: '20px 24px',
            marginBottom: 28,
            display: 'flex',
            alignItems: 'flex-start',
            gap: 14,
          }}>
            <span style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 32,
              height: 32,
              borderRadius: 'var(--radius-md)',
              background: 'var(--primary)',
              color: '#fff',
              flexShrink: 0,
              marginTop: 2,
            }}>
              <Sparkles size={16} />
            </span>
            <div>
              <div style={{
                fontSize: 11,
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                color: 'var(--blue-700)',
                marginBottom: 6,
              }}>
                AI summary
              </div>
              <p style={{
                margin: 0,
                fontSize: 14,
                color: 'var(--blue-800)',
                lineHeight: 1.6,
              }}>
                {data.answer}
              </p>
            </div>
          </div>
        )}

        {/* Results heading */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 20 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 600, color: 'var(--fg-1)' }}>
              Results for &ldquo;{q}&rdquo;
            </h2>
            {city && (
              <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--fg-3)' }}>
                Filtered by city: {city}
              </p>
            )}
          </div>
          <span style={{ fontSize: 13, color: 'var(--fg-3)' }}>
            {data?.total ?? 0} result{(data?.total ?? 0) === 1 ? '' : 's'}
          </span>
        </div>

        {/* Event cards grid */}
        {(data?.items.length ?? 0) === 0 ? (
          <div className="card" style={{ padding: 60, textAlign: 'center' }}>
            <Info size={40} style={{ color: 'var(--fg-4)', marginBottom: 16, display: 'block', margin: '0 auto 16px' }} />
            <h3 style={{ margin: '0 0 8px', fontSize: 17, fontWeight: 600, color: 'var(--fg-1)' }}>
              No matches found
            </h3>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--fg-3)' }}>
              Try broadening your query or searching in a different city.
            </p>
          </div>
        ) : (
          <>
            {/* AI-enriched detail cards for top results */}
            {data!.items.slice(0, 3).some((e) => e.aiExplanation) && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 28 }}>
                {data!.items.slice(0, 3).filter((e) => e.aiExplanation).map((event) => (
                  <div
                    key={event.id}
                    className="card"
                    style={{
                      overflow: 'hidden',
                      display: 'grid',
                      gridTemplateColumns: '280px 1fr',
                    }}
                  >
                    <div style={{
                      background: 'linear-gradient(135deg, #132f55, #1d4e8c)',
                      minHeight: 180,
                      position: 'relative',
                      overflow: 'hidden',
                    }}>
                      {event.bannerUrl && (
                        <img
                          src={event.bannerUrl}
                          alt={event.title}
                          style={{ width: '100%', height: '100%', objectFit: 'cover', filter: 'saturate(0.8)' }}
                        />
                      )}
                      <div style={{ position: 'absolute', top: 10, left: 10 }}>
                        <span className="pill" style={{ background: 'rgba(255,255,255,0.9)', color: 'var(--primary)', fontSize: 10 }}>
                          {event.category}
                        </span>
                      </div>
                    </div>
                    <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                        <h3 style={{ margin: 0, fontSize: 17, fontWeight: 600, color: 'var(--fg-1)', lineHeight: 1.3 }}>
                          {event.title}
                        </h3>
                        <div style={{
                          fontFamily: 'var(--font-mono)',
                          fontWeight: 600,
                          fontSize: 16,
                          color: 'var(--primary)',
                          fontVariantNumeric: 'tabular-nums',
                          whiteSpace: 'nowrap',
                        }}>
                          {(event.priceCents / 100).toLocaleString('en-IN', { style: 'currency', currency: event.currency, maximumFractionDigits: 0 })}
                        </div>
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, fontSize: 12, color: 'var(--fg-3)' }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                          <Calendar size={13} />{format(new Date(event.startAt), 'PPP p')}
                        </span>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                          <MapPin size={13} />{event.venue}, {event.city}
                        </span>
                      </div>
                      {event.aiExplanation && (
                        <div style={{
                          background: 'var(--primary-tint)',
                          borderRadius: 'var(--radius-md)',
                          padding: '10px 12px',
                          marginTop: 4,
                        }}>
                          <div style={{
                            fontSize: 10,
                            fontWeight: 600,
                            textTransform: 'uppercase',
                            letterSpacing: '0.08em',
                            color: 'var(--blue-700)',
                            marginBottom: 4,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 4,
                          }}>
                            <Sparkles size={10} /> AI insight
                          </div>
                          <p style={{ margin: 0, fontSize: 13, color: 'var(--blue-800)', lineHeight: 1.5 }}>
                            {event.aiExplanation}
                          </p>
                          {event.locationContext && (
                            <div style={{ marginTop: 6, fontSize: 11, color: 'var(--fg-3)', display: 'flex', alignItems: 'center', gap: 4 }}>
                              <MapPin size={10} /> {event.locationContext}
                            </div>
                          )}
                        </div>
                      )}
                      <div style={{ marginTop: 'auto', paddingTop: 8 }}>
                        <Link
                          to={`/events/${event.id}`}
                          className="btn-primary"
                          style={{ textDecoration: 'none', display: 'inline-flex', height: 34, paddingLeft: 20, paddingRight: 20 }}
                        >
                          View details
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Card grid for rest */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
              gap: 16,
            }}>
              {data!.items.map((ev) => (
                <EventCard key={ev.id} event={ev} />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
