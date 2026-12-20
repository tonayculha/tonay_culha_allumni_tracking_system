# DESIGN.md — Alumni Hub Design System Specification

> **AI-Ready Specification Format**: Structured following the [`VoltAgent/awesome-design-md`](https://github.com/VoltAgent/awesome-design-md) 9-section canonical standard so human engineers and AI coding assistants can build pixel-consistent, WCAG-compliant interfaces across every Alumni Hub view (`backend/src/views/*.html`, `backend/public/css/tokens.css`, and `backend/public/css/style.css`).
>
> **Related Documentation**:
> - Brand identity, voice, tone, and user personas: [brand.md](./brand.md)
> - Week 09 hybrid references & before/after visual proof: [docs/design/references.md](./docs/design/references.md)
> - Relational schema & persistence specification: [ddd.md](./ddd.md)
> - System overview, routes, and deployment guide: [README.md](./README.md)

---

## Table of Contents

1. [Visual Theme & Atmosphere](#1-visual-theme--atmosphere)
2. [Color Palette & Roles](#2-color-palette--roles)
   - [2.1 Light Parchment & Editorial Charcoal Surfaces](#21-light-parchment--editorial-charcoal-surfaces)
   - [2.2 Brand Primary (Hearth Ember) & Secondary (Hearth Slate)](#22-brand-primary-hearth-ember--secondary-hearth-slate)
   - [2.3 Text Hierarchy & Border Tokens](#23-text-hierarchy--border-tokens)
   - [2.4 Semantic State & Domain Role Tokens](#24-semantic-state--domain-role-tokens)
   - [2.5 WCAG 2.1 AA / AAA Contrast Verification Matrix](#25-wcag-21-aa--aaa-contrast-verification-matrix)
3. [Typography Rules](#3-typography-rules)
4. [Component Stylings](#4-component-stylings)
   - [4.1 Floating Warm-Charcoal Pill Navbar (`<header>`)](#41-floating-warm-charcoal-pill-navbar-header)
   - [4.2 Editorial Scroll Landing Architecture (`/`, `/home`)](#42-editorial-scroll-landing-architecture--home)
   - [4.3 Buttons, Cards, Forms, Tables & Modals](#43-buttons-cards-forms-tables--modals)
5. [Layout Principles](#5-layout-principles)
6. [Depth & Elevation Systems](#6-depth--elevation-systems)
7. [Do's and Don'ts](#7-dos-and-donts)
8. [Responsive Behavior](#8-responsive-behavior)
9. [Agent Prompt Guide & Quick Reference](#9-agent-prompt-guide--quick-reference)

---

## 1. Visual Theme & Atmosphere

### Creative North Star: *"HearthCode Ember Light + Editorial Scroll Craft"*

Alumni Hub combines **warm institutional heritage with modern editorial precision**, extracting its exact palette from the locally installed **HearthCode** theme extension (`hearth-code.hearth-theme-3.7.7-universal/themes/ember-light.json` and `ember-dark.json`) and synthesizing its landing scroll rhythm from **[quik.md](https://quik.md)** (`docs/design/references.md`).

- **Application Canvas**: Warm parchment paper (`--paper: #ECDFCD`), elevated warm cream cards (`--surface: #F7EFE6`), recessed sand wells (`--surface-muted: #E1D6C7`), crisp `1px` structural hairlines (`--border: #D0C4B3`), **Hearth Ember** terracotta CTAs (`--action: #8F4217`), and **Hearth Slate** secondary accents (`--accent: #365C6D`).
- **Editorial Contrast Band & Floating Pill Nav**: Deep warm charcoal (`--surface-charcoal: #1F1A17`) with warm cream ink (`--ink-on-charcoal: #F5EAD8`, `14.48:1` AAA) powers the floating translucent pill navbar across every view and the scroll-linked illumination manifesto (`THE GAP`) on the homepage.
- **Zero-Emoji & Zero-Hex-Leak Discipline**: Outside `:root` in `backend/public/css/tokens.css`, zero raw hex codes and zero decorative unicode emojis appear across `style.css`, HTML views, JS scripts, or 404/500 error guardians.

---

## 2. Color Palette & Roles

### 2.1 Light Parchment & Editorial Charcoal Surfaces

| CSS Variable | HEX / Value | Source Theme Key | Functional Role |
| :--- | :---: | :--- | :--- |
| `--paper` (`--bg-canvas`) | `#ECDFCD` | `ember-light` `editor.background` | Primary warm parchment page background (`<body>`) |
| `--surface` (`--bg-surface`) | `#F7EFE6` | `ember-light` `statusBar.foreground` | Elevated cards, data tables, toolbars, showcase window |
| `--surface-muted` (`--bg-surface-subtle`) | `#E1D6C7` | `ember-light` `sideBar.background` | Table `<thead>`, recessed wells, showcase topbar |
| `--surface-elevated` (`--bg-surface-elevated`) | `#FAF5EF` | `ember-light` `button.foreground` | Form inputs, modals, toast notifications |
| `--surface-hover` (`--bg-surface-hover`) | `#E5DACD` | `ember-light` `sideBarSectionHeader.background` | Interactive row & button hover tint |
| `--surface-charcoal` | `#1F1A17` | `ember-dark` `editor.background` | Full-width editorial manifesto band |
| `--surface-charcoal-pill` | `rgba(31, 26, 23, 0.86)` | Derived from `#1F1A17` | Floating translucent pill navbar (`backdrop-filter: blur(14px)`) |

### 2.2 Brand Primary (Hearth Ember) & Secondary (Hearth Slate)

| CSS Variable | HEX | Source Theme Key | Functional Role |
| :--- | :---: | :--- | :--- |
| `--action` (`--color-primary`) | `#8F4217` | `ember-light` `statusBar.background` (`#A85120`, darkened for AA) | Primary Ember terracotta CTAs, inline links, active eyebrow accents (`5.41:1` on `--paper`, `6.55:1` w/ `--action-text`) |
| `--action-hover` | `#7A3712` | `ember-light` `statusBar.debuggingBackground` (`#7F4313`) | Primary button hover (`8.13:1` w/ `--action-text`) |
| `--action-bright` | `#A85120` | Exact `ember-light` `statusBar.background` | `Join network` pill CTA inside dark charcoal navbar (`5.02:1` w/ `--action-text`, `3.17:1` on `#1F1A17`) |
| `--action-text` (`--text-on-solid`) | `#FAF5EF` | Exact `ember-light` `button.foreground` | Warm alabaster foreground text on solid buttons |
| `--accent` (`--color-secondary`) | `#365C6D` | `ember-light` `button.background` (`#4C7688`, darkened for AA) | Secondary Hearth Slate tags, HTTP method pills, avatars (`5.50:1` on `--paper`, `6.66:1` w/ `--action-text`) |
| `--accent-hover` | `#2B4C5B` | Derived from `button.hoverBackground` (`#3F6678`) | Secondary slate hover (`8.47:1` w/ `--action-text`) |

### 2.3 Text Hierarchy & Border Tokens

| CSS Variable | HEX | Source Theme Key | Functional Role |
| :--- | :---: | :--- | :--- |
| `--ink` (`--text-primary`) | `#30261B` | `ember-light` `editor.foreground` | Primary headings, body lead, active controls (`11.28:1` on `--paper`) |
| `--ink-secondary` (`--text-secondary`) | `#352B21` | `ember-light` `activityBar.foreground` | Standard body prose, table cells, form labels (`10.54:1` on `--paper`) |
| `--ink-muted` (`--text-muted`) | `#5A5045` | `ember-light` `sideBar.foreground` | Timestamps, helper hints, placeholders (`6.00:1` on `--paper`) |
| `--ink-on-charcoal` | `#F5EAD8` | `ember-dark` `statusBar.foreground` | Primary warm cream text on charcoal (`14.48:1` on `#1F1A17`) |
| `--ink-on-charcoal-muted` | `#A3947C` | `ember-dark` `editorLineNumber.activeForeground` | Inactive pill nav links & dark eyebrows (`5.81:1` on `#1F1A17`) |
| `--ember-on-charcoal` | `#DC8D46` | `ember-dark` `button.background` | Italic serif highlights on charcoal (`6.52:1` on `#1F1A17`) |
| `--border` (`--border-default`) | `#D0C4B3` | `ember-light` `sideBar.border` | `1px` structural hairline across cards, tables, and sections |
| `--border-interactive` | `#7F6D53` | `ember-light` `terminal.ansiBrightBlack` | Form input & secondary button borders (`3.80:1` SC 1.4.11) |
| `--border-focus` | `#8F4217` | Matches `--action` | Universal `:focus-visible` outline (`5.41:1` SC 1.4.11) |

### 2.4 Semantic State & Domain Role Tokens

| Domain State | Solid / Text HEX | Source Theme Key | Domain Usage |
| :--- | :---: | :--- | :--- |
| **Success (`--success`)** | `#275C25` | `terminal.ansiGreen` (`#2E6A2C`) | `accepted`, `alumni`, `career`, health `200 OK`, success alerts |
| **Warning (`--warning`)** | `#7D4B16` | `editorWarning.foreground` (`#BA7239`) | `interview`, `faculty`, `social`, caution states |
| **Danger (`--danger`)** | `#9E3522` | `editorError.foreground` (`#B04935`) | `rejected`, `urgent`, delete actions, `400`/`409`/`404`/`500` errors |
| **Info (`--color-info-solid`)** | `#2A5070` | `terminal.ansiBlue` (`#2A5070`) | `applied`, `student`, `academic` |
| **Admin (`--color-role-admin-solid`)** | `#77291E` | `entity.name.tag` (`#77291E`) | `admin` governance role badge |

### 2.5 WCAG 2.1 AA / AAA Contrast Verification Matrix

| Foreground Token | Background Token | Verified Ratio | Standard Met |
| :--- | :--- | :---: | :--- |
| `--ink` (`#30261B`) | `--paper` (`#ECDFCD`) | **11.28:1** | AAA |
| `--ink` (`#30261B`) | `--surface` (`#F7EFE6`) | **13.00:1** | AAA |
| `--ink-muted` (`#5A5045`) | `--paper` (`#ECDFCD`) | **6.00:1** | AA |
| `--action` (`#8F4217`) | `--paper` (`#ECDFCD`) | **5.41:1** | AA |
| `--action-text` (`#FAF5EF`) | `--action` (`#8F4217`) | **6.55:1** | AA |
| `--accent` (`#365C6D`) | `--paper` (`#ECDFCD`) | **5.50:1** | AA |
| `--action-text` (`#FAF5EF`) | `--accent` (`#365C6D`) | **6.66:1** | AA |
| `--ink-on-charcoal` (`#F5EAD8`) | `--surface-charcoal` (`#1F1A17`) | **14.48:1** | AAA |
| `--ink-on-charcoal-muted` (`#A3947C`) | `--surface-charcoal` (`#1F1A17`) | **5.81:1** | AA |
| `--ember-on-charcoal` (`#DC8D46`) | `--surface-charcoal` (`#1F1A17`) | **6.52:1** | AA |

---

## 3. Typography Rules

### 3.1 Font Pairing & Helmet CSP Configuration

Express Helmet in `backend/src/app.js` explicitly whitelists `https://fonts.googleapis.com` in `styleSrc` and `https://fonts.gstatic.com` in `fontSrc`, with instant local fallbacks for offline/container test runs:

```css
:root {
  --font-serif: "Instrument Serif", "Iowan Old Style", "Palatino Linotype", "Book Antiqua", Georgia, serif;
  --font-sans: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace;
}
```

### 3.2 Modular Scale

| Element | Font Family | Size | Weight | Line Height | Tracking |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **Editorial Hero H1** | `--font-serif` | `clamp(2.8rem, 4.7vw, 4.4rem)` | `400` | `1.03` | `-0.02em` |
| **Scroll Manifesto Prose** | `--font-sans` + italic `--font-serif` | `clamp(1.75rem, 3.2vw, 2.85rem)` | `400` | `1.38` | `-0.015em` |
| **Internal Page H1** | `--font-serif` | `clamp(2rem, 3.2vw, 2.65rem)` | `400` | `1.10` | `-0.02em` |
| **Section H2 / Modal Title** | `--font-serif` | `clamp(1.45rem, 2.3vw, 1.85rem)` | `400` | `1.18` | `-0.015em` |
| **Card Title (H3)** | `--font-sans` | `1.125rem` (`18px`) | `600` | `1.35` | `-0.01em` |
| **Body Copy / Table Cells** | `--font-sans` | `0.9375rem` (`15px`) | `400` | `1.60` | `0` |
| **Eyebrow / Badge / TH** | `--font-mono` | `0.6875rem` (`11px`) | `600` | `1.20` | `+0.10em` to `+0.16em` |

---

## 4. Component Stylings

### 4.1 Floating Warm-Charcoal Pill Navbar (`<header>`)

- Centered `max-width: 1080px` pill (`border-radius: 14px`, `min-height: 54px`, `background: var(--surface-charcoal-pill)`, `backdrop-filter: blur(14px)`, `border: 1px solid var(--border-charcoal-subtle)`).
- **Left**: `Instrument Serif` wordmark (`Alumni Hub`) + subtle `JetBrains Mono` badge (`IU NETWORK`).
- **Center**: `Directory` (`/users`), `Jobs` (`/jobs`), `Announcements` (`/announcements`), `About` (`/about`), `API Docs` (`/api/swagger`).
- **Right (`nav.js`)**: Separated by a `1px` vertical hairline — for guests: `Sign in` (`/login`) + Ember pill `Join network` (`/register`); for authenticated members: `Profile` (`/profile`), `Admin` (`/admin`, admin-only), and **`POST`-only `<form method="POST" action="/logout">`**.

### 4.2 Editorial Scroll Landing Architecture (`/`, `/home`)

1. **Full-Viewport Hero (`min-height: 100vh`)**: Full-bleed `/images/hero-campus.webp` (`object-fit: cover; object-position: right bottom`) showing the Istanbul University Beyazıt gate unobstructed on the right, paired with a feather-edged radial/linear warm-parchment scrim (`0%–52%`) behind the left editorial column and subtle `requestAnimationFrame` scroll parallax (`prefers-reduced-motion` safe).
2. **Dark Warm-Charcoal Manifesto (`#manifesto-band`)**: Word-by-word scroll illumination (`opacity: 0.24` -> `1.0`) driven by `backend/public/js/landing.js`, followed by a 4-column `Instrument Serif` platform guarantee strip.
3. **Interactive Live Showcase (`.showcase-frame`)**: Windowed preview wired to real `GET /api/jobs` (instant client filter), `GET /api/insights/career-tip` (Advice Slip + 2.5s fail-open fallback), and `GET /api/health` (live PostgreSQL & runtime telemetry).
4. **Architectural Feature Index**: 3-column `01 / 02 / 03` hairline index on `--paper` leading into the colophon `<footer>`.

### 4.3 Buttons, Cards, Forms, Tables & Modals

- **Primary Button (`.btn-primary` / `.btn-ember-pill`)**: `--action` (`#8F4217`) fill, `--action-text` (`#FAF5EF`) text, hover `--action-hover` (`#7A3712`).
- **Cards & Tables (`.card`, `.table-shell`)**: `--surface` (`#F7EFE6`) background, `1px solid var(--border)` (`#D0C4B3`) hairline, `12px` radius.
- **Form Controls (`.form-control`)**: `--surface-elevated` (`#FAF5EF`) fill, `1px solid var(--border-interactive)` (`#7F6D53`), focus ring `--border-focus` (`#8F4217`), inline `aria-invalid="true"` states.

---

## 5. Layout Principles

- **4px / 8px Spacing Grid**: `--space-1` (`4px`) through `--space-24` (`96px`).
- **Containers**: `--container-max: 1180px` (application views & landing sections), `--container-pill: 1080px` (floating pill navbar), `--container-reading: 960px` (`/about`).

---

## 6. Depth & Elevation Systems

- Stepped warm paper hierarchy (`#E1D6C7` muted well -> `#ECDFCD` base parchment -> `#F7EFE6` elevated card -> `#FAF5EF` modal/input overlay) bounded by `1px` hairlines (`#D0C4B3`), using directional shadows sparingly on floating elements (`--shadow-pill`, `--shadow-xl`).

---

## 7. Do's and Don'ts

- **DO** reference `:root` variables in `backend/public/css/tokens.css` exclusively across all stylesheets and templates.
- **DO** preserve bare `<header>`, `<main>`, `<footer>` landmarks, `<title>` tags, `minlength="8"` password inputs, `POST`-only `/logout`, `escapeHtml()` XSS escaping, and hydration placeholders (`<!-- INITIAL_*_DATA -->`).
- **DON'T** introduce raw hardcoded hex values outside `tokens.css`, decorative emojis, or external inline-script dependencies that violate Helmet CSP.

---

## 8. Responsive Behavior

- **`<= 1024px`**: 4-column stat and manifesto grids collapse cleanly to 2 columns; 3-column architectural index stacks with horizontal `1px` dividers.
- **`<= 920px`**: Floating pill navbar collapses center links and auth actions into an accessible toggle drawer (`#nav-toggle`, `aria-expanded`, `Escape` dismissal).
- **`<= 640px`**: Single-column cards and stacked full-width toolbars with zero horizontal overflow at `390x844`.
- **`prefers-reduced-motion: reduce`**: Disables hero parallax and sets all manifesto words to `opacity: 1` immediately.

---

## 9. Agent Prompt Guide & Quick Reference

See `backend/public/css/tokens.css` for the canonical `:root` token declaration and run `cd backend && npm test` (`178/178` PostgreSQL tests) after any UI edit to guarantee full contract parity.
