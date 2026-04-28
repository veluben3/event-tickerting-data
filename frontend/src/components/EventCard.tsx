import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Clock } from 'lucide-react';
import { format } from 'date-fns';
import type { AiSearchEventDto, EventDto } from '../types';

function formatPrice(cents: number, currency: string) {
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(
      cents / 100,
    );
  } catch {
    return `${currency} ${(cents / 100).toFixed(0)}`;
  }
}

const CATEGORY_GRADIENTS: Record<string, string> = {
  MUSIC:      'linear-gradient(135deg, #1d4e8c, #2a7bb8)',
  SPORTS:     'linear-gradient(135deg, #132f55, #1d4e8c)',
  CONFERENCE: 'linear-gradient(135deg, #334155, #0f172a)',
  THEATRE:    'linear-gradient(135deg, #475569, #1e293b)',
  FESTIVAL:   'linear-gradient(135deg, #132f55, #334155)',
  COMEDY:     'linear-gradient(135deg, #475569, #1e293b)',
  WORKSHOP:   'linear-gradient(135deg, #0f2340, #173f72)',
  OTHER:      'linear-gradient(135deg, #334155, #475569)',
};

export default function EventCard({ event }: { event: EventDto }) {
  const [hov, setHov] = useState(false);
  const aiEvent = event as AiSearchEventDto;
  const hasAiMeta = typeof aiEvent.score === 'number';
  const sold = event.capacity - event.ticketsSold;
  const soldOut = sold <= 0;
  const grad = CATEGORY_GRADIENTS[event.category] ?? CATEGORY_GRADIENTS.OTHER;

  return (
    <Link
      to={`/events/${event.id}`}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        display: 'flex',
        flexDirection: 'column',
        background: '#fff',
        border: '1px solid var(--border-1)',
        borderRadius: 'var(--radius-lg)',
        overflow: 'hidden',
        cursor: 'pointer',
        boxShadow: hov ? 'var(--shadow-3)' : 'var(--shadow-2)',
        transition: 'box-shadow 120ms, transform 120ms',
        transform: hov ? 'translateY(-1px)' : 'none',
        textDecoration: 'none',
        color: 'inherit',
      }}
    >
      {/* Image / gradient area */}
      <div style={{ height: 140, background: grad, position: 'relative', flexShrink: 0 }}>
        {event.bannerUrl ? (
          <img
            src={event.bannerUrl}
            alt={event.title}
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = 'none';
            }}
          />
        ) : (
          <div style={{
            position: 'absolute',
            inset: 0,
            background: 'radial-gradient(80% 80% at 30% 20%, rgba(255,255,255,.08), transparent 60%)',
          }} />
        )}
        {hasAiMeta && (
          <div style={{ position: 'absolute', top: 8, left: 8 }}>
            <span className="pill pill-brand" style={{ fontSize: 10 }}>AI match</span>
          </div>
        )}
        {soldOut && (
          <div style={{ position: 'absolute', top: 8, right: 8 }}>
            <span className="pill pill-danger">Sold out</span>
          </div>
        )}
      </div>

      {/* Content */}
      <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="pill pill-brand">{event.category}</span>
          <span style={{ fontSize: 11, color: 'var(--fg-3)' }}>
            {format(new Date(event.startAt), 'MMM d, yyyy')}
          </span>
        </div>

        <h3 style={{
          margin: 0,
          fontSize: 15,
          fontWeight: 600,
          color: 'var(--fg-1)',
          lineHeight: 1.3,
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
        }}>
          {event.title}
        </h3>

        {hasAiMeta && aiEvent.categorySummary && (
          <p style={{ fontSize: 11, color: 'var(--fg-3)', margin: 0, lineHeight: 1.4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {aiEvent.categorySummary}
          </p>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, color: 'var(--fg-3)' }}>
          <MapPin size={12} style={{ flexShrink: 0 }} />
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {event.venue}, {event.city}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, color: 'var(--fg-3)' }}>
          <Clock size={12} style={{ flexShrink: 0 }} />
          {format(new Date(event.startAt), 'EEE, h:mm a')}
        </div>

        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingTop: 10,
          borderTop: '1px solid var(--border-1)',
          marginTop: 'auto',
        }}>
          <span style={{
            fontSize: 15,
            fontWeight: 600,
            color: 'var(--fg-1)',
            fontVariantNumeric: 'tabular-nums',
          }}>
            {formatPrice(event.priceCents, event.currency)}
          </span>
          <span style={{
            fontSize: 11,
            color: soldOut ? 'var(--red-600)' : 'var(--fg-3)',
            fontVariantNumeric: 'tabular-nums',
          }}>
            {soldOut ? '0 left' : `${sold.toLocaleString('en-IN')} left`}
          </span>
        </div>
      </div>
    </Link>
  );
}
