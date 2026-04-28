# Storefront UI Kit — EventHub (B2C)

Consumer-facing surface: browse events, pick tickets, check out.

**Screens covered (click-thru):**
1. `events-list` — catalog with filters + search
2. `event-detail` — one event, pick ticket type, quantity, buy
3. `checkout` — payment status (pending → paid)
4. `my-tickets` — purchased tickets list

Start here → `index.html`. React 18 + inline JSX via Babel; all state lives in a single `App` component.

## Files
- `index.html` — app shell + router
- `Nav.jsx` — top nav (logo, location picker, avatar menu)
- `EventCard.jsx` — catalog card
- `EventDetail.jsx` — event detail + ticket type + CTA
- `Checkout.jsx` — payment status screen
- `MyTickets.jsx` — purchased tickets list
