import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import EventsListPage from './pages/EventsList';
import SearchResultsPage from './pages/SearchResults';
import EventDetailPage from './pages/EventDetail';
import LoginPage from './pages/Login';
import RegisterPage from './pages/Register';
import MyTicketsPage from './pages/MyTickets';
import MyTicketDetailPage from './pages/MyTicketDetail';
import CheckoutPage from './pages/Checkout';
import CreateEventPage from './pages/CreateEvent';
import OrganizerDashboardPage from './pages/OrganizerDashboard';
import MyLocationsPage from './pages/MyLocations';
import AiChatPage from './pages/AiChat';
import PrivateEventsPage from './pages/PrivateEvents';
import PrivateEventInvitePage from './pages/PrivateEventInvite';
import MyInvitesPage from './pages/MyInvites';

// Chat page gets a full-height layout without the footer
const FULL_HEIGHT_ROUTES = ['/chat'];
// These prefixes own their own full-page shell — no global Navbar/footer
const PRIVATE_EVENTS_PREFIX = '/private-events';
const INVITE_PREFIX         = '/invite';
// Organizer/console routes own their own shell (dark sidebar + topbar) — no global Navbar/footer
const CONSOLE_ROUTE_PREFIX = '/organizer';

export default function App() {
  const { pathname } = useLocation();
  const isFullHeight  = FULL_HEIGHT_ROUTES.includes(pathname);
  const isConsole     = pathname.startsWith(CONSOLE_ROUTE_PREFIX);
  const isPrivateArea = pathname.startsWith(PRIVATE_EVENTS_PREFIX);
  const isInvite      = pathname.startsWith(INVITE_PREFIX);

  // Public invite landing — completely standalone, no Navbar
  if (isInvite) {
    return (
      <Routes>
        <Route path="/invite/:code" element={<PrivateEventInvitePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    );
  }

  // Private events management — own shell, no global Navbar
  if (isPrivateArea) {
    return (
      <Routes>
        <Route
          path="/private-events"
          element={
            <ProtectedRoute>
              <PrivateEventsPage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/private-events" replace />} />
      </Routes>
    );
  }

  if (isConsole) {
    return (
      <Routes>
        <Route
          path="/organizer"
          element={
            <ProtectedRoute roles={['ORGANIZER', 'ADMIN']}>
              <OrganizerDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/organizer/new"
          element={
            <ProtectedRoute roles={['ORGANIZER', 'ADMIN']}>
              <CreateEventPage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/organizer" replace />} />
      </Routes>
    );
  }

  return (
    <div className={`flex flex-col ${isFullHeight ? 'h-screen' : 'min-h-screen'}`}>
      <Navbar />
      <main className={`flex-1 ${isFullHeight ? 'flex flex-col overflow-hidden' : ''}`}>
        <Routes>
          <Route path="/" element={<EventsListPage />} />
          <Route path="/search" element={<SearchResultsPage />} />
          <Route path="/chat" element={<AiChatPage />} />
          <Route path="/events/:id" element={<EventDetailPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route
            path="/my-tickets"
            element={
              <ProtectedRoute>
                <MyTicketsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/my-tickets/:ticketId"
            element={
              <ProtectedRoute>
                <MyTicketDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/my-locations"
            element={
              <ProtectedRoute>
                <MyLocationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/my-invites"
            element={
              <ProtectedRoute>
                <MyInvitesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/checkout/:ticketId"
            element={
              <ProtectedRoute>
                <CheckoutPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      {!isFullHeight && (
        <footer className="border-t border-slate-200 bg-white py-6 text-center text-sm text-slate-500">
          EventHub &copy; {new Date().getFullYear()} · B2B listings + B2C ticketing
        </footer>
      )}
    </div>
  );
}
