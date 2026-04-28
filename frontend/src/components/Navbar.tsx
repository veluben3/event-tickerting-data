import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  MapPin,
  ChevronDown,
  Check,
  Ticket,
  Compass,
  Sparkles,
  LayoutDashboard,
  LogOut,
  LogIn,
  UserPlus,
  Lock,
  Inbox,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../api/endpoints';
import type { UserLocation } from '../types';
import NotificationBell from './NotificationBell';

const selectedLocationStorageKey = 'eventhub.selectedLocationId';

function formatLocation(location: UserLocation | null | undefined) {
  if (!location) return 'Choose your location';
  const detail = [location.addressLine, location.city, location.state].filter(Boolean).join(', ');
  return detail || `${location.latitude.toFixed(4)}, ${location.longitude.toFixed(4)}`;
}

function useOutsideClose<T extends HTMLElement>(
  open: boolean,
  onClose: () => void,
) {
  const ref = useRef<T | null>(null);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: MouseEvent) {
      if (!ref.current?.contains(event.target as Node)) {
        onClose();
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open, onClose]);

  return ref;
}

export default function Navbar() {
  const { user, logout } = useAuth();
  const [selectedLocationId, setSelectedLocationId] = useState<string | null>(() =>
    typeof window === 'undefined' ? null : window.localStorage.getItem(selectedLocationStorageKey),
  );
  const [locationOpen, setLocationOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const locationsQ = useQuery({
    queryKey: ['my-locations'],
    queryFn: () => authApi.locations(),
    enabled: !!user,
  });

  const selectedLocation = useMemo(() => {
    const items = locationsQ.data ?? [];
    return items.find((location) => location.id === selectedLocationId) ?? items[0] ?? null;
  }, [locationsQ.data, selectedLocationId]);

  useEffect(() => {
    if (!user) {
      setSelectedLocationId(null);
      setLocationOpen(false);
      setMenuOpen(false);
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(selectedLocationStorageKey);
      }
      return;
    }

    if (selectedLocation?.id && selectedLocation.id !== selectedLocationId) {
      setSelectedLocationId(selectedLocation.id);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(selectedLocationStorageKey, selectedLocation.id);
      }
    }
  }, [selectedLocation, selectedLocationId, user]);

  const locationRef = useOutsideClose<HTMLDivElement>(locationOpen, () => setLocationOpen(false));
  const menuRef = useOutsideClose<HTMLDivElement>(menuOpen, () => setMenuOpen(false));

  return (
    <header style={{
      position: 'sticky',
      top: 0,
      zIndex: 40,
      borderBottom: '1px solid var(--border-1)',
      background: 'rgba(255,255,255,0.9)',
      backdropFilter: 'saturate(1.1) blur(8px)',
    }}>
      <div style={{
        maxWidth: 1200,
        margin: '0 auto',
        padding: '0 24px',
        height: 64,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 16,
      }}>
        {/* Left: logo + location */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, minWidth: 0 }}>
          <Link
            to="/"
            style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none' }}
          >
            {/* Square "E" icon */}
            <span style={{
              display: 'inline-flex',
              width: 28,
              height: 28,
              alignItems: 'center',
              justifyContent: 'center',
              background: 'var(--primary)',
              borderRadius: 'var(--radius-md)',
              color: '#fff',
              fontWeight: 700,
              fontSize: 15,
              letterSpacing: '-0.02em',
              flexShrink: 0,
            }}>
              E
            </span>
            <span style={{
              fontSize: 16,
              fontWeight: 700,
              color: 'var(--fg-1)',
              letterSpacing: '-0.01em',
            }}>
              EventHub
            </span>
          </Link>

          {user && (
            <div ref={locationRef} style={{ position: 'relative' }}>
              <button
                type="button"
                onClick={() => {
                  setLocationOpen((current) => !current);
                  setMenuOpen(false);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  height: 36,
                  padding: '0 12px',
                  background: locationOpen ? 'var(--bg-sunken)' : '#fff',
                  border: '1px solid var(--border-2)',
                  borderRadius: 'var(--radius-md)',
                  fontSize: 13,
                  color: 'var(--fg-1)',
                  cursor: 'pointer',
                  minWidth: 200,
                  maxWidth: 320,
                  fontFamily: 'inherit',
                  outline: 'none',
                }}
              >
                <MapPin size={14} style={{ flexShrink: 0, color: 'var(--fg-3)' }} />
                <span style={{
                  flex: 1,
                  textAlign: 'left',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  fontSize: 13,
                }}>
                  {selectedLocation?.label ?? formatLocation(selectedLocation)}
                </span>
                <ChevronDown
                  size={14}
                  style={{
                    flexShrink: 0,
                    color: 'var(--fg-3)',
                    transition: 'transform 120ms',
                    transform: locationOpen ? 'rotate(180deg)' : 'none',
                  }}
                />
              </button>

              {locationOpen && (
                <div style={{
                  position: 'absolute',
                  top: 'calc(100% + 6px)',
                  left: 0,
                  width: 280,
                  background: '#fff',
                  border: '1px solid var(--border-1)',
                  borderRadius: 'var(--radius-md)',
                  boxShadow: 'var(--shadow-3)',
                  padding: 6,
                  zIndex: 50,
                }}>
                  <div style={{ padding: '8px 10px 4px', borderBottom: '1px solid var(--border-1)', marginBottom: 4 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--fg-1)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                      Choose location
                    </div>
                  </div>
                  <div style={{ maxHeight: 240, overflowY: 'auto', padding: '2px 0' }}>
                    {(locationsQ.data?.length ?? 0) === 0 ? (
                      <div style={{ padding: '12px 10px', fontSize: 13, color: 'var(--fg-3)' }}>
                        No saved locations yet.
                      </div>
                    ) : (
                      locationsQ.data!.map((location) => {
                        const active = location.id === selectedLocation?.id;
                        return (
                          <button
                            key={location.id}
                            type="button"
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              width: '100%',
                              padding: '10px 10px',
                              background: active ? 'var(--primary-tint)' : 'transparent',
                              border: 'none',
                              cursor: 'pointer',
                              borderRadius: 'var(--radius-sm)',
                              fontSize: 13,
                              color: 'var(--fg-1)',
                              textAlign: 'left',
                              fontFamily: 'inherit',
                            }}
                            onClick={() => {
                              setSelectedLocationId(location.id);
                              setLocationOpen(false);
                              if (typeof window !== 'undefined') {
                                window.localStorage.setItem(selectedLocationStorageKey, location.id);
                              }
                            }}
                          >
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontSize: 13, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {location.label}
                              </div>
                              <div style={{ fontSize: 11, color: 'var(--fg-3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {formatLocation(location)}
                              </div>
                            </div>
                            {active && <Check size={14} style={{ flexShrink: 0 }} />}
                          </button>
                        );
                      })
                    )}
                  </div>
                  <div style={{ borderTop: '1px solid var(--border-1)', padding: '6px 4px 4px' }}>
                    <Link
                      to="/my-locations"
                      onClick={() => setLocationOpen(false)}
                      className="btn-secondary"
                      style={{ width: '100%', justifyContent: 'center', height: 32, fontSize: 12 }}
                    >
                      Manage saved locations
                    </Link>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: nav actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          <Link
            to="/chat"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              height: 36,
              padding: '0 12px',
              background: 'var(--primary-tint)',
              border: '1px solid var(--blue-200)',
              borderRadius: 'var(--radius-md)',
              fontSize: 13,
              fontWeight: 500,
              color: 'var(--blue-700)',
              textDecoration: 'none',
            }}
          >
            <Sparkles size={14} /> AI assistant
          </Link>

          {user ? (
            <>
              {/* Notification bell */}
              <NotificationBell userId={user.id} />

              {/* User badge */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                height: 36,
                padding: '0 12px',
                border: '1px solid var(--border-1)',
                borderRadius: 'var(--radius-md)',
                background: '#fff',
              }}>
                <span style={{
                  width: 22,
                  height: 22,
                  borderRadius: '50%',
                  background: 'var(--primary-tint)',
                  color: 'var(--blue-700)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 11,
                  fontWeight: 600,
                  flexShrink: 0,
                }}>
                  {user.name.charAt(0).toUpperCase()}
                </span>
                <span style={{ fontSize: 13, color: 'var(--fg-1)', fontWeight: 500 }}>
                  {user.name.split(' ')[0]}
                </span>
              </div>

              {/* Menu button */}
              <div ref={menuRef} style={{ position: 'relative' }}>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen((current) => !current);
                    setLocationOpen(false);
                  }}
                  className="btn-secondary"
                  style={{ minWidth: 80 }}
                >
                  Menu
                  <ChevronDown
                    size={13}
                    style={{
                      transition: 'transform 120ms',
                      transform: menuOpen ? 'rotate(180deg)' : 'none',
                    }}
                  />
                </button>

                {menuOpen && (
                  <div style={{
                    position: 'absolute',
                    right: 0,
                    top: 'calc(100% + 6px)',
                    zIndex: 50,
                    background: '#fff',
                    border: '1px solid var(--border-1)',
                    borderRadius: 'var(--radius-md)',
                    boxShadow: 'var(--shadow-4)',
                    padding: 6,
                    minWidth: '11rem',
                  }}>
                    <Link
                      to="/"
                      onClick={() => setMenuOpen(false)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        padding: '10px 10px',
                        fontSize: 13,
                        fontWeight: 500,
                        color: 'var(--fg-1)',
                        textDecoration: 'none',
                        borderRadius: 'var(--radius-sm)',
                      }}
                      className="hover:bg-[var(--bg-sunken)]"
                    >
                      <Compass size={15} /> Browse events
                    </Link>
                    <Link
                      to="/my-tickets"
                      onClick={() => setMenuOpen(false)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        padding: '10px 10px',
                        fontSize: 13,
                        fontWeight: 500,
                        color: 'var(--fg-1)',
                        textDecoration: 'none',
                        borderRadius: 'var(--radius-sm)',
                      }}
                      className="hover:bg-[var(--bg-sunken)]"
                    >
                      <Ticket size={15} /> My tickets
                    </Link>
                    <Link
                      to="/my-locations"
                      onClick={() => setMenuOpen(false)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        padding: '10px 10px',
                        fontSize: 13,
                        fontWeight: 500,
                        color: 'var(--fg-1)',
                        textDecoration: 'none',
                        borderRadius: 'var(--radius-sm)',
                      }}
                      className="hover:bg-[var(--bg-sunken)]"
                    >
                      <MapPin size={15} /> My locations
                    </Link>
                    <Link
                      to="/private-events"
                      onClick={() => setMenuOpen(false)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        padding: '10px 10px',
                        fontSize: 13,
                        fontWeight: 500,
                        color: 'var(--fg-1)',
                        textDecoration: 'none',
                        borderRadius: 'var(--radius-sm)',
                      }}
                      className="hover:bg-[var(--bg-sunken)]"
                    >
                      <Lock size={15} /> Private events
                    </Link>
                    <Link
                      to="/my-invites"
                      onClick={() => setMenuOpen(false)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        padding: '10px 10px',
                        fontSize: 13,
                        fontWeight: 500,
                        color: 'var(--fg-1)',
                        textDecoration: 'none',
                        borderRadius: 'var(--radius-sm)',
                      }}
                      className="hover:bg-[var(--bg-sunken)]"
                    >
                      <Inbox size={15} /> My invites
                    </Link>
                    {(user.role === 'ORGANIZER' || user.role === 'ADMIN') && (
                      <Link
                        to="/organizer"
                        onClick={() => setMenuOpen(false)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                          padding: '10px 10px',
                          fontSize: 13,
                          fontWeight: 500,
                          color: 'var(--fg-1)',
                          textDecoration: 'none',
                          borderRadius: 'var(--radius-sm)',
                        }}
                        className="hover:bg-[var(--bg-sunken)]"
                      >
                        <LayoutDashboard size={15} /> Organizer dashboard
                      </Link>
                    )}
                    <div style={{ height: 1, background: 'var(--border-1)', margin: '4px 0' }} />
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        logout();
                      }}
                      style={{
                        display: 'flex',
                        width: '100%',
                        alignItems: 'center',
                        gap: 10,
                        padding: '10px 10px',
                        fontSize: 13,
                        fontWeight: 500,
                        color: 'var(--red-600)',
                        border: 'none',
                        background: 'transparent',
                        cursor: 'pointer',
                        borderRadius: 'var(--radius-sm)',
                        fontFamily: 'inherit',
                        textAlign: 'left',
                      }}
                      className="hover:bg-[var(--status-danger-bg)]"
                    >
                      <LogOut size={15} /> Sign out
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-ghost" style={{ color: 'var(--fg-2)' }}>
                <LogIn size={15} /> Sign in
              </Link>
              <Link to="/register" className="btn-primary">
                <UserPlus size={15} /> Get started
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
