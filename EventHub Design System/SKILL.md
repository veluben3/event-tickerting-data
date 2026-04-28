---
name: eventhub-design
description: Use this skill to generate well-branded interfaces and assets for EventHub, either for production or throwaway prototypes/mocks/etc. Contains essential design guidelines, colors, type, fonts, assets, and UI kit components for prototyping.
user-invocable: true
---

Read the README.md file within this skill, and explore the other available files.

If creating visual artifacts (slides, mocks, throwaway prototypes, etc), copy assets out and create static HTML files for the user to view. If working on production code, you can copy assets and read the rules here to become an expert in designing with this brand.

If the user invokes this skill without any other guidance, ask them what they want to build or design, ask some questions, and act as an expert designer who outputs HTML artifacts _or_ production code, depending on the need.

## Quick map

- `README.md` — full brand context: product, voice/tone, visual foundations, iconography
- `colors_and_type.css` — drop-in CSS custom properties (color, type, spacing, radii, shadow)
- `assets/` — logo mark + wordmark (SVG)
- `fonts/` — *(empty; system pulls Inter, IBM Plex Mono, Source Serif 4 from Google Fonts)*
- `preview/` — individual card HTMLs powering the Design System tab (good references)
- `ui_kits/storefront/` — B2C consumer (browse → event → checkout → tickets)
- `ui_kits/console/` — B2B organizer (dashboard, create event, sales ledger)

## Ground rules (hold these)

- **Primary color**: Prussian blue `--primary: #1d4e8c`. One anchor, slate does the rest.
- **No gradients** on primary surfaces. No emoji. No hand-rolled SVG icons — use Lucide.
- **Sentence case** for every UI string. Periods only in sentences, not button labels.
- **Borders over shadows**. 1px hairlines carry the layout; shadows are near-zero.
- **Dense type**: body 14px, dashboards 13px. Tabular-nums + IBM Plex Mono for IDs and money.
- **Short, functional motion**: 120–200ms, ease-out. No springs, no scale on press.
