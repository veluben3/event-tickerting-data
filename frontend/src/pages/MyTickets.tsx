import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Ticket as TicketIcon } from 'lucide-react';
import { format } from 'date-fns';
import { ticketsApi } from '../api/endpoints';
import type { TicketStatus } from '../types';

const statusPill: Record<TicketStatus, string> = {
  PENDING:   'pill pill-warning',
  PAID:      'pill pill-success',
  CANCELLED: 'pill pill-neutral',
  FAILED:    'pill pill-danger',
  REFUNDED:  'pill pill-info',
};

export default function MyTicketsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['my-tickets'],
    queryFn: () => ticketsApi.list(),
    refetchInterval: 5000,
  });

  return (
    <div style={{ maxWidth: 960, margin: '0 auto', padding: '32px 24px' }}>
      {/* Page header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
        <span style={{
          width: 36,
          height: 36,
          borderRadius: 'var(--radius-md)',
          background: 'var(--primary)',
          color: '#fff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}>
          <TicketIcon size={17} />
        </span>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 600, color: 'var(--fg-1)', letterSpacing: '-0.01em' }}>
            My tickets
          </h1>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--fg-3)' }}>
            All your purchases, ticket types, and payment status.
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="card" style={{ padding: 24, color: 'var(--fg-3)', fontSize: 13 }}>Loading...</div>
      ) : (data?.items.length ?? 0) === 0 ? (
        <div className="card" style={{ padding: 40, textAlign: 'center', color: 'var(--fg-3)', fontSize: 13 }}>
          You haven't booked any tickets yet.{' '}
          <Link to="/" style={{ color: 'var(--primary)', fontWeight: 500 }}>Browse events</Link>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {data!.items.map((t) => (
            <div
              key={t.id}
              className="card"
              style={{
                padding: '16px 20px',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: 16,
              }}
            >
              {/* Event info */}
              <div style={{ flex: '1 1 240px', minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--fg-1)', marginBottom: 2 }}>
                  {t.event?.title ?? 'Event'}
                </div>
                <div style={{ fontSize: 12, color: 'var(--fg-3)' }}>
                  {t.event?.venue}, {t.event?.city}
                  {t.event?.startAt && (
                    <> · {format(new Date(t.event.startAt), 'PPP p')}</>
                  )}
                </div>

                {/* Ticket type pill */}
                <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
                  <span className="pill pill-brand">
                    {t.ticketType?.name ?? 'General admission'}
                  </span>
                  {t.ticketType?.description && (
                    <span style={{ fontSize: 11, color: 'var(--fg-3)' }}>{t.ticketType.description}</span>
                  )}
                </div>

                {/* Order ref in mono */}
                <div style={{ marginTop: 6, fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--fg-4)' }}>
                  {t.orderRef}
                </div>
              </div>

              {/* Quantity */}
              <div style={{ fontSize: 13, color: 'var(--fg-3)', whiteSpace: 'nowrap' }}>
                × {t.quantity}
              </div>

              {/* Amount */}
              <div style={{
                fontWeight: 600,
                fontSize: 14,
                color: 'var(--fg-1)',
                fontVariantNumeric: 'tabular-nums',
                fontFamily: 'var(--font-mono)',
                whiteSpace: 'nowrap',
              }}>
                {(t.totalCents / 100).toLocaleString('en-IN', {
                  style: 'currency',
                  currency: t.currency,
                  maximumFractionDigits: 0,
                })}
              </div>

              {/* Status pill */}
              <span className={statusPill[t.status]}>
                {t.status}
              </span>

              {/* Actions */}
              <div style={{ display: 'flex', gap: 8, marginLeft: 'auto' }}>
                <Link
                  className="btn-secondary"
                  style={{ height: 30, padding: '0 12px', fontSize: 12, textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}
                  to={`/my-tickets/${t.id}`}
                >
                  View details
                </Link>
                {t.status === 'PENDING' && (
                  <Link
                    className="btn-secondary"
                    style={{ height: 30, padding: '0 12px', fontSize: 12, textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}
                    to={`/checkout/${t.id}`}
                  >
                    Track payment
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
