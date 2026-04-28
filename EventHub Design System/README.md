# EventHub Design System

Enterprise-flavored design system for **EventHub**, a dual-sided events platform. The original consumer codebase (indigo/violet, gradient hero, playful) has been re-pointed toward a tighter, production-oriented visual language suitable for operations dashboards, B2B tooling, and high-density data surfaces — without losing the consumer-facing storefront.

---

## Product context

EventHub is **two products on one platform**:

| Surface | Audience | Key flows |
| --- | --- | --- |
| **Storefront** | B2C consumers | Browse → event detail → ticket type → checkout → e-ticket |
| **Console** | B2B organizers / admins | Dashboard (revenue, tickets, live events) → create event → sales table → attendee exports |

The live codebase is `events-manage-frontend` — React 18 + Vite + TypeScript + Tailwind + `react-query` + `react-router-dom` + `react-hook-form` + Zod + `lucide-react` + `react-leaflet`. The Tailwind config defined a single `brand` indigo ramp; we've replaced it with a Prussian-blue anchor and made the slate neutral scale do most of the work.

**Sources**
- Attached codebase: `frontend/` (local mount) — read-only. Key refs:
  - `frontend/src/index.css` — original Tailwind `btn / card / input / label` recipes
  - `frontend/tailwind.config.js` — original `brand` indigo + `shadow.card`
  - `frontend/src/components/Navbar.tsx`, `EventCard.tsx`
  - `frontend/src/pages/EventsList.tsx`, `EventDetail.tsx`, `OrganizerDashboard.tsx`, `Checkout.tsx`, `MyTickets.tsx`, `Login.tsx`
- No Figma file, design decks, or style docs were supplied.

---

## Index

```
/
├── README.md                    ← you are here
├── SKILL.md                     ← agent skill manifest
├── colors_and_type.css          ← CSS custom props: color + type + spacing + elevation tokens
├── assets/
│   ├── logo-mark.svg            ← square "E" mark
│   └── logo-wordmark.svg        ← horizontal wordmark
├── preview/                     ← card HTMLs for the Design System tab
│   ├── colors-*.html
│   ├── type-*.html
│   ├── spacing-*.html
│   ├── components-*.html
│   └── brand-*.html
├── ui_kits/
│   ├── storefront/              ← B2C consumer (browse/buy)
│   │   ├── README.md
│   │   ├── index.html
│   │   └── *.jsx
│   └── console/                 ← B2B organizer (dashboard/manage)
│       ├── README.md
│       ├── index.html
│       └── *.jsx
```

---

## Content fundamentals

EventHub copy is **short, utilitarian, second-person, sentence-case**. It is written for two audiences that share the same platform and should feel equally at home.

- **Voice**: plainspoken, never cute. "Manage your listings and track sales." not "Your hub for hubbing events!"
- **Person**: **you/your** throughout. The platform speaks directly to the user. Never "we" unless strictly necessary (error + support contexts).
- **Case**: **sentence case** for all UI strings — buttons, titles, table headers. Only proper nouns and acronyms are capitalized.
  - ✅ "New event", "My tickets", "Order reference"
  - ❌ "New Event", "My Tickets"
- **Punctuation**: periods at end of sentences; no trailing period on button labels or single-phrase labels.
- **Ellipsis** for in-flight states: `Signing in…`, `Processing payment…`, `Loading…`
- **Numbers**: tabular, locale-aware currency (`en-IN` default in the codebase). Use `IBM Plex Mono` for order refs, provider refs, IDs.
- **Empty states** pair a one-line description with one primary CTA. Example (observed): *"You haven't created any events yet. Create your first event →"*
- **Status terms** are SCREAMING_CASE enums in API (`PUBLISHED`, `PAID`, `PENDING`) but displayed either capitalized or title-cased in UI (`Published`, `Paid`).
- **No emoji** — anywhere. Icons (Lucide) do the iconographic work.
- **No exclamation points** outside true celebrations (`Payment successful!` in Checkout is the one exception in the codebase — keep it rare).
- **Microcopy examples from the codebase**:
  - "Pick the address you want to use across the app."
  - "Choose the ticket price and conditions that match your booking."
  - "Tracks every purchase, its ticket type, and current payment status."
  - "Our payment processor is confirming your order. This usually takes a few seconds."

**Tone vs the original codebase**: the hero read *"Ask AI anything about events, vibes, prices, family shows, workshops…"* — a consumer, marketing-y line. In the enterprise direction we keep the AI search but sand off the vibe: *"Search events by name, venue, or description."* AI becomes a chip you opt into, not the default voice.

---

## Visual foundations

**Palette**
- One chromatic anchor: **Prussian blue** `#1d4e8c` (`--primary`) for primary actions, selected state, links, and focused chart series. Everything else is slate.
- **Slate** `#0f172a → #f8fafc` is the spine of the UI. Backgrounds, borders, type, table stripes, chip neutrals — all slate.
- Semantic (status) colors — green, amber, red, sky — are intentionally **desaturated** and used only for signal (pill backgrounds, status dots, inline alerts). Never for decoration.
- No gradients on primary surfaces. The original `bg-gradient-to-br from-brand-600 to-indigo-500` hero is replaced with a flat `--blue-800` navy or a subtle `--slate-900 → --slate-800` wash.

**Type**
- `Inter` for all UI + body. 400/500/600/700.
- `IBM Plex Mono` for tabular digits, order refs (`EH-7F2A91`), timestamps, provider data.
- `Source Serif 4` is a sparing editorial accent — reserved for marketing hero, empty-state quotes, and long-form content. Never in the Console.
- Dense type scale — body is **14px**, dashboards run on **13px**. Section titles 22px, page titles 28px. Marketing hero can go 48–64px.
- Tracking is tight on display (`-0.02em`), neutral on body, widened + uppercase for labels (`UPPERCASE 0.08em`).

**Spacing**
- 4px base grid: `2, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80`.
- Dashboards prefer `12/16` gutters; marketing prefers `24/32`.
- Row height in tables: 40px / 44px / 52px (dense / regular / roomy).

**Radii**
- Deliberately smaller than the old codebase. `2 / 4 / 6 / 10 / 16 / 9999`.
- Inputs + buttons: **6px**. Cards + panels: **6–10px**. Pills: `full`.
- The old `rounded-xl` / `rounded-2xl` everywhere felt consumer and soft; we step down to `rounded-md` / `rounded-lg`.

**Borders vs shadows**
- **Borders do the heavy lifting.** A 1px `var(--border-1)` hairline separates almost everything.
- Shadows are near-zero:
  - `--shadow-1`: hairline lift (sticky headers)
  - `--shadow-2`: default card (1px + 3px blur, very soft)
  - `--shadow-3`: dropdown / popover
  - `--shadow-4`: modal
- No glows, no neon, no chromatic tint in shadows.

**Backgrounds + imagery**
- App background: `--slate-50` (off-white). Dark console chrome variant available: `--slate-900`.
- No full-bleed illustrations, no hand-drawn textures, no patterns.
- Event images appear in Storefront cards at 16:9, `object-cover`, slightly desaturated placeholder.
- No gradient backgrounds on cards. Gradient is permitted **only** on the marketing hero as a deep navy → near-black wash.

**Buttons**
- Height: 32 (sm), 36 (default), 40 (lg). Corner: 6px.
- **Primary**: `--primary` bg, white text, `:hover` → `--primary-hover`, `:active` → `--primary-active`. Press state = darker shade, **no** scale/shrink.
- **Secondary**: white bg, 1px `--border-2`, `--fg-1` text, `:hover` → `--bg-sunken`.
- **Ghost**: no border, no bg, `--fg-2` text, `:hover` → `--bg-sunken`.
- **Danger**: `--red-600` bg, white text.
- Focus: 3px `rgba(37,99,168,0.2)` outer ring + 1px `--blue-500` edge.

**Forms**
- 36px input height, 6px radius, 1px `--border-2`.
- Labels are **sentence-case, `.eh-label` (UPPERCASE micro)** or plain label — pick one per surface and stay consistent. Console leans UPPERCASE; Storefront leans sentence case.
- Validation: inline red text + red border on the field; never tooltips.

**Tables** (the centerpiece of the Console)
- Sticky header, `--bg-subtle` fill, 11px UPPERCASE label.
- Row hover: `--bg-sunken`. Selected row: `--primary-tint`.
- Divide-y `--border-1`. No vertical grid lines.
- Numerics right-aligned, tabular-nums, mono for refs.

**Animation**
- **Short, functional.** 120–200ms. `cubic-bezier(.2,.0,.0,1)` (standard ease-out).
- Transitions: opacity + transform-y only. No bounces. No springs.
- Hover states: 100ms color fade. No scale-105.
- Press states: color shift, not scale.

**Transparency + blur**
- Used only on modal backdrop (`rgba(15,23,42,0.48)`) and sticky-header backdrop-filter (`saturate(1.1) blur(8px)` with `rgba(255,255,255,0.85)` fill).
- Otherwise avoided.

**Layout rules**
- Fixed/sticky: top nav (64px), side nav in Console (240px), table header.
- Max content width: 1200px (app), 1440px (wide dashboards), 1120px (marketing).
- Dense breakpoints (Tailwind defaults): sm 640, md 768, lg 1024, xl 1280.

---

## Iconography

- **System**: [Lucide](https://lucide.dev) — already a codebase dependency (`lucide-react@0.462.0`). Stroke weight 1.75, 16px default for inline, 20px for panels, 24px for empty states.
- **No emoji**, anywhere.
- **No unicode glyphs** as icons (no `✓ ✗ ★` in UI; use Lucide equivalents).
- **No custom SVG icons.** Always prefer a Lucide equivalent. Hand-rolled SVG is reserved for the logo, charts, and map markers.
- Icon color inherits `currentColor`. In Storefront they appear `--fg-3`; in Console they appear `--fg-2`.
- **CDN link** (add to any standalone HTML):
  `<script src="https://unpkg.com/lucide@0.462.0/dist/umd/lucide.min.js"></script>` then call `lucide.createIcons()` — or embed the React package as the codebase does.

**Logo**
- `assets/logo-mark.svg` — square 32px "E" on the primary blue.
- `assets/logo-wordmark.svg` — horizontal lockup (mark + "EventHub" in Inter 700).
- Both are inline SVG — no raster logos.
- Clearspace = 0.5× mark height on all sides. Do not recolor, stretch, or add effects.

---

## Caveats / substitutions flagged

- **Fonts**: the original codebase used the system font stack with no webfont commitment. I've committed to Inter / IBM Plex Mono / Source Serif 4 via Google Fonts as the nearest enterprise-quality, freely-licensed defaults. If EventHub has a licensed family (e.g. a paid sans), drop the TTFs into `fonts/` and override the `--font-*` tokens.
- **Logo**: the codebase's only "logo" was a favicon shield SVG embedded as a data-URL in `index.html`. I've authored a proper "E" mark + wordmark in the new primary blue. If there is a real logo, replace `assets/logo-*.svg`.
- **No marketing site, docs site, or email templates** were in the codebase, so those surfaces are not covered.
- **No slide deck** was supplied, so `slides/` is intentionally omitted.
