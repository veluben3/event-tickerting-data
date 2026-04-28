import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { useMemo, useState } from 'react';
import { CalendarDays, MapPin, Users, Ticket as TicketIcon, Building2, ChevronRight, ChevronLeft } from 'lucide-react';
import { format } from 'date-fns';
import { eventsApi, ticketsApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';

function formatPrice(cents: number, currency: string) {
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format(cents / 100);
  } catch {
    return `${currency} ${(cents / 100).toFixed(2)}`;
  }
}

export default function EventDetailPage() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [qty, setQty] = useState(1);
  const [slide, setSlide] = useState(0);

  const eventQ = useQuery({
    queryKey: ['event', id],
    queryFn: () => eventsApi.get(id),
    enabled: !!id,
  });

  const ticketTypes = eventQ.data?.ticketTypes ?? [];
  const [selectedTicketTypeId, setSelectedTicketTypeId] = useState<string>('');

  const selectedTicketType = useMemo(
    () => ticketTypes.find((type) => type.id === selectedTicketTypeId) ?? ticketTypes[0],
    [selectedTicketTypeId, ticketTypes],
  );

  const purchaseMut = useMutation({
    mutationFn: () =>
      ticketsApi.purchase(
        { eventId: id, ticketTypeId: selectedTicketType?.id ?? '', quantity: qty },
        crypto.randomUUID(),
      ),
    onSuccess: (ticket) => {
      qc.invalidateQueries({ queryKey: ['event', id] });
      qc.invalidateQueries({ queryKey: ['my-tickets'] });
      navigate(`/checkout/${ticket.id}`);
    },
  });

  if (eventQ.isLoading) {
    return (
      <div style={{ padding: 40, textAlign: 'center', color: 'var(--fg-3)', fontSize: 14 }}>
        Loading...
      </div>
    );
  }
  if (!eventQ.data) {
    return (
      <div style={{ padding: 40, textAlign: 'center', color: 'var(--fg-3)', fontSize: 14 }}>
        Event not found
      </div>
    );
  }

  const event = eventQ.data;
  const isOwner = user && (user.role === 'ADMIN' || user.id === event.organizerId);

  // Build carousel slide URLs: bannerUrl first, then additional images sorted by position
  const slides = [
    event.bannerUrl,
    ...(event.images ?? [])
      .slice()
      .sort((a, b) => a.position - b.position)
      .map((img) => img.url),
  ].filter((url): url is string => !!url);

  const totalSlides = slides.length;
  const prevSlide = () => setSlide((s) => (s - 1 + totalSlides) % totalSlides);
  const nextSlide = () => setSlide((s) => (s + 1) % totalSlides);
  const available = event.capacity - event.ticketsSold;
  const startingPrice = ticketTypes.length ? Math.min(...ticketTypes.map((type) => type.priceCents)) : event.priceCents;

  return (
    <div style={{ maxWidth: 960, margin: '0 auto', padding: '32px 24px' }}>
      {/* Breadcrumb */}
      <nav style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 20, fontSize: 12, color: 'var(--fg-3)' }}>
        <Link to="/" style={{ color: 'var(--fg-3)', textDecoration: 'none' }}>Events</Link>
        <ChevronRight size={12} />
        <span style={{ color: 'var(--fg-2)' }}>{event.category}</span>
        <ChevronRight size={12} />
        <span style={{
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          maxWidth: 240,
          color: 'var(--fg-1)',
          fontWeight: 500,
        }}>
          {event.title}
        </span>
      </nav>

      <div className="card" style={{ overflow: 'hidden' }}>
        {/* Carousel */}
        <div style={{
          height: 340,
          background: 'linear-gradient(135deg, #132f55, #1d4e8c)',
          position: 'relative',
          overflow: 'hidden',
        }}>
          {/* Slide strip */}
          {totalSlides > 0 ? (
            <div style={{
              display: 'flex',
              width: `${totalSlides * 100}%`,
              height: '100%',
              transform: `translateX(-${(slide / totalSlides) * 100}%)`,
              transition: 'transform 380ms cubic-bezier(0.4, 0, 0.2, 1)',
            }}>
              {slides.map((url, i) => (
                <div
                  key={i}
                  style={{ width: `${100 / totalSlides}%`, height: '100%', flexShrink: 0 }}
                >
                  <img
                    src={url}
                    alt={`${event.title} — image ${i + 1}`}
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', filter: 'saturate(0.85)' }}
                  />
                </div>
              ))}
            </div>
          ) : null}

          {/* Prev / Next arrows — only when multiple slides */}
          {totalSlides > 1 && (
            <>
              <button
                onClick={prevSlide}
                aria-label="Previous image"
                style={{
                  position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  width: 36, height: 36, borderRadius: '50%',
                  background: 'rgba(0,0,0,0.45)', border: 'none', cursor: 'pointer',
                  color: '#fff', backdropFilter: 'blur(4px)',
                  transition: 'background 150ms',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(0,0,0,0.7)')}
                onMouseLeave={(e) => (e.currentTarget.style.background = 'rgba(0,0,0,0.45)')}
              >
                <ChevronLeft size={18} />
              </button>
              <button
                onClick={nextSlide}
                aria-label="Next image"
                style={{
                  position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  width: 36, height: 36, borderRadius: '50%',
                  background: 'rgba(0,0,0,0.45)', border: 'none', cursor: 'pointer',
                  color: '#fff', backdropFilter: 'blur(4px)',
                  transition: 'background 150ms',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(0,0,0,0.7)')}
                onMouseLeave={(e) => (e.currentTarget.style.background = 'rgba(0,0,0,0.45)')}
              >
                <ChevronRight size={18} />
              </button>

              {/* Dot indicators */}
              <div style={{
                position: 'absolute', bottom: 14, left: '50%', transform: 'translateX(-50%)',
                display: 'flex', gap: 6, alignItems: 'center',
              }}>
                {slides.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setSlide(i)}
                    aria-label={`Go to image ${i + 1}`}
                    style={{
                      width: i === slide ? 20 : 7,
                      height: 7,
                      borderRadius: 4,
                      border: 'none',
                      cursor: 'pointer',
                      padding: 0,
                      background: i === slide ? '#fff' : 'rgba(255,255,255,0.45)',
                      transition: 'width 220ms ease, background 220ms ease',
                    }}
                  />
                ))}
              </div>

              {/* Slide counter */}
              <div style={{
                position: 'absolute', top: 12, right: 14,
                background: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(4px)',
                borderRadius: 20, padding: '3px 10px',
                fontSize: 11, fontWeight: 600, color: '#fff', letterSpacing: '0.04em',
              }}>
                {slide + 1} / {totalSlides}
              </div>
            </>
          )}
        </div>

        {/* Content */}
        <div style={{ padding: '28px 32px' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
            <div>
              <span className="pill pill-brand" style={{ marginBottom: 10, display: 'inline-flex' }}>
                {event.category}
              </span>
              <h1 style={{
                margin: '8px 0 8px',
                fontSize: 26,
                fontWeight: 600,
                color: 'var(--fg-1)',
                lineHeight: 1.2,
                letterSpacing: '-0.01em',
              }}>
                {event.title}
              </h1>
              {(event.organizer?.companyName || event.organizer?.name) && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--fg-3)' }}>
                  <Building2 size={14} />
                  {event.organizer?.companyName ?? event.organizer?.name ?? 'Organizer'}
                </div>
              )}
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 26,
                fontWeight: 600,
                color: 'var(--fg-1)',
                fontVariantNumeric: 'tabular-nums',
                letterSpacing: '-0.01em',
              }}>
                {formatPrice(startingPrice, event.currency)}
              </div>
              <div style={{ fontSize: 12, color: 'var(--fg-3)', marginTop: 2 }}>
                {ticketTypes.length > 1 ? 'starting price' : 'per ticket'}
              </div>
            </div>
          </div>

          {/* Info rows */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginTop: 24 }}>
            <InfoRow icon={<CalendarDays size={15} />} title="Starts">
              {format(new Date(event.startAt), 'PPP p')}
            </InfoRow>
            <InfoRow icon={<MapPin size={15} />} title="Venue">
              {event.venue}, {event.city}{event.state ? `, ${event.state}` : ''}
            </InfoRow>
            <InfoRow icon={<Users size={15} />} title="Availability">
              {available} of {event.capacity} left
            </InfoRow>
          </div>

          {/* Description */}
          <p style={{
            marginTop: 24,
            fontSize: 14,
            color: 'var(--fg-2)',
            lineHeight: 1.6,
            whiteSpace: 'pre-line',
          }}>
            {event.description}
          </p>

          {/* Ticket types */}
          {ticketTypes.length > 0 && (
            <section style={{
              marginTop: 28,
              borderRadius: 'var(--radius-lg)',
              border: '1px solid var(--border-1)',
              background: 'var(--bg-subtle)',
              padding: '16px 18px',
            }}>
              <h2 style={{ margin: '0 0 4px', fontSize: 16, fontWeight: 600, color: 'var(--fg-1)' }}>
                Ticket options
              </h2>
              <p style={{ margin: '0 0 16px', fontSize: 13, color: 'var(--fg-3)' }}>
                Choose the ticket type that matches your booking.
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {ticketTypes.map((ticketType) => {
                  const active = (selectedTicketType?.id ?? ticketTypes[0]?.id) === ticketType.id;
                  return (
                    <button
                      key={ticketType.id}
                      type="button"
                      onClick={() => setSelectedTicketTypeId(ticketType.id)}
                      style={{
                        borderRadius: 'var(--radius-md)',
                        border: `1px solid ${active ? 'var(--primary)' : 'var(--border-2)'}`,
                        background: active ? 'var(--primary-tint)' : '#fff',
                        padding: '14px 16px',
                        textAlign: 'left',
                        cursor: 'pointer',
                        transition: 'border-color 120ms, background 120ms',
                        outline: 'none',
                        width: '100%',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 }}>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--fg-1)' }}>{ticketType.name}</div>
                          <div style={{ fontSize: 13, color: 'var(--fg-3)', marginTop: 2 }}>
                            {ticketType.description || 'Standard access for this event.'}
                          </div>
                        </div>
                        <div style={{
                          fontFamily: 'var(--font-mono)',
                          fontVariantNumeric: 'tabular-nums',
                          fontWeight: 600,
                          fontSize: 14,
                          color: 'var(--fg-1)',
                          whiteSpace: 'nowrap',
                        }}>
                          {formatPrice(ticketType.priceCents, event.currency)}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* CTA bar */}
          <div style={{
            borderTop: '1px solid var(--border-1)',
            marginTop: 28,
            paddingTop: 20,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 12,
          }}>
            {isOwner ? (
              <button className="btn-secondary" onClick={() => navigate('/organizer')} style={{ textDecoration: 'none' }}>
                View organizer dashboard
              </button>
            ) : event.status !== 'PUBLISHED' ? (
              <div style={{ fontSize: 13, color: 'var(--fg-3)' }}>
                This event is currently {event.status.toLowerCase()}.
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <label style={{ fontSize: 13, color: 'var(--fg-2)' }}>Tickets</label>
                  <input
                    type="number"
                    min={1}
                    max={Math.min(10, available)}
                    className="input"
                    style={{ width: 72 }}
                    value={qty}
                    onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
                  />
                </div>
                <div style={{ fontSize: 14, color: 'var(--fg-2)' }}>
                  {selectedTicketType ? (
                    <>
                      {selectedTicketType.name}:{' '}
                      <span style={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                        {formatPrice(selectedTicketType.priceCents * qty, event.currency)}
                      </span>
                    </>
                  ) : (
                    <span style={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                      {formatPrice(startingPrice * qty, event.currency)}
                    </span>
                  )}
                </div>
                <button
                  className="btn-primary"
                  style={{ marginLeft: 'auto', height: 40, paddingLeft: 24, paddingRight: 24 }}
                  disabled={!user || available === 0 || purchaseMut.isPending || !selectedTicketType}
                  onClick={() => {
                    if (!user) {
                      navigate('/login');
                      return;
                    }
                    purchaseMut.mutate();
                  }}
                >
                  <TicketIcon size={15} />
                  {available === 0 ? 'Sold out' : purchaseMut.isPending ? 'Processing...' : user ? 'Buy ticket' : 'Sign in to buy'}
                </button>
              </>
            )}
          </div>

          {purchaseMut.isError && (
            <p style={{ marginTop: 12, fontSize: 13, color: 'var(--red-600)' }}>
              Unable to purchase. Please try again in a moment.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function InfoRow({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
      <span style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 32,
        height: 32,
        borderRadius: 'var(--radius-md)',
        background: 'var(--bg-sunken)',
        color: 'var(--fg-3)',
        flexShrink: 0,
      }}>
        {icon}
      </span>
      <div>
        <div style={{
          fontSize: 10,
          fontWeight: 600,
          color: 'var(--fg-3)',
          textTransform: 'uppercase',
          letterSpacing: '0.08em',
          marginBottom: 2,
        }}>
          {title}
        </div>
        <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--fg-1)' }}>
          {children}
        </div>
      </div>
    </div>
  );
}
