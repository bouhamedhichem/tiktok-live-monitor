# TIKSCOPE AI — Cinematic Design System

## Brand character

**Positioning:** A precision operations console for creator teams.  
**Personality:** Cinematic, intelligent, calm under pressure, data-led.  
**Avoid:** Generic purple-gradient template dashboards, excessive glow, noisy backgrounds, decorative charts and animation that obscures live status.

## Visual tokens (initial proposal)

| Token | Direction | Use |
|---|---|---|
| Canvas | Deep graphite / near-black | Main application background |
| Surface 1 | Charcoal | Navigation and primary panels |
| Surface 2 | Raised graphite | Cards, menus and dialogs |
| Border | Low-contrast cool slate | Separation without visual clutter |
| Primary accent | Electric violet / indigo | Primary actions and selected navigation |
| Positive | Muted teal | Healthy status and verified success |
| Attention | Warm amber | Warnings and review-required states |
| Critical | Restrained signal red | LIVE indicator, errors and destructive actions |
| Text primary | Soft white | Main content |
| Text secondary | Cool grey | Metadata and helper copy |
| Data type | Tabular numerals / mono | Metrics, IDs and timestamps |

Exact color values and typefaces will be selected and contrast-tested during the UI implementation spike rather than guessed into every component.

## Application shell

- Left rail: brand mark, workspace switcher, primary navigation and account area.
- Top bar: page title, global search/command entry, time range/context, notifications and profile.
- Main canvas: page-specific content with consistent spacing and hierarchy.
- Context panel: optional details and action inspector; avoid permanently squeezing the analytical canvas.
- Responsive: collapsible navigation on tablet and compact mobile navigation; tables become cards or horizontally scrollable with preserved labels.

## Navigation map

1. Overview
2. LIVE Monitor
3. Sessions
4. Audience
5. Analytics
6. Moderation
7. Creator Studio
8. Reports
9. Integrations
10. Workspace Settings

Navigation entries may be feature-gated until their underlying services are implemented. No dead or fake navigation destinations.

## Core components

- App shell and workspace switcher
- Status badge with text and icon, not color alone
- KPI card with metric definition and comparison period
- Time-series chart with accessible data summary
- Live event stream with virtualized list when needed
- Search/filter bar and saved views
- Data table with loading, empty, error and pagination states
- Consent-aware contact row with masked values
- Moderation review card with evidence and reviewer controls
- Confirmation dialog for destructive actions
- Toasts and persistent error banners
- Skeletons only for known loading states

## Motion principles

- Feedback first: transitions explain navigation, status and action results.
- Duration target: 140–240 ms for common UI transitions.
- Easing: restrained ease-out for entrances, ease-in for exits.
- Live pulse: small and infrequent; provide a static reduced-motion equivalent.
- Respect `prefers-reduced-motion`.
- Never animate critical text, numbers or controls in a way that delays reading or input.
- Avoid scroll-jacking and full-screen transitions.

## Accessibility and responsive acceptance

- Target WCAG 2.2 AA.
- Full keyboard operation and visible focus.
- Semantic landmarks, labels, headings and accessible names.
- Text and control contrast verified.
- Charts include textual summaries or accessible data tables.
- State changes announced appropriately without excessive live-region noise.
- Mobile layout supports core monitoring, review and account workflows.
- Test at narrow mobile, tablet and wide desktop breakpoints.
