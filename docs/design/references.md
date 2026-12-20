# Week 09 Design References & Hybrid Synthesis (`docs/design/references.md`)

> **Governance Links**:
> - Brand identity, voice, personas, and HearthCode Ember Light palette: [brand.md](../../brand.md)
> - Design system tokens, WCAG contrast matrix, and component specs: [DESIGN.md](../../DESIGN.md)
> - System architecture & deployment overview: [README.md](../../README.md)

---

## 1. Hybrid Design Rule (Week 09)

For the Week 09 UI transformation of **Alumni Hub** (`Alumni Tracking System`), we applied the **Hybrid Synthesis Rule**:

1. **Structural Rhythm & Scroll Choreography (`ref-1`: `quik.md`)**: Adopted the floating warm-charcoal pill navigation bar, full-bleed editorial illustration hero with feather-edged left atmospheric scrim, dark warm-charcoal scroll-linked word illumination manifesto (`THE GAP`), interactive framed live application preview (`IN PRACTICE`), and numbered `01 / 02 / 03` hairline architectural feature index.
2. **Application Density & Hairline Discipline (`ref-2`: Linear / Editorial Utility Portals)**: Applied `1px solid var(--border)` surface framing, zero decorative emoji discipline, compact `JetBrains Mono` metadata tags, and high-signal filter toolbars across `/jobs`, `/users`, `/applications`, `/announcements`, `/profile`, and `/admin`.
3. **Academic Editorial Typography (`ref-3`: Stripe Press / Read.cv)**: Paired `Instrument Serif` (display headlines, section titles, italic accents, KPI numerals) with `Inter` (clean UI body, forms, tables) and `JetBrains Mono` (tracked eyebrows, HTTP badges, timestamps).
4. **Canonical Local Palette (`HearthCode Ember Light`)**: Extracted directly from the locally installed `hearth-code.hearth-theme-3.7.7-universal` extension (`themes/ember-light.json` and `themes/ember-dark.json`), mathematically verified to exceed **WCAG 2.1 Level AA (`>= 4.5:1`)** across every foreground/background pair.

---

## 2. Reference Index

| Reference ID | Source | Primary Contribution to Alumni Hub | Detailed Breakdown |
| :--- | :--- | :--- | :--- |
| **`ref-1`** | **[quik.md](https://quik.md)** | Floating warm-charcoal pill navbar, full-viewport illustrated hero with soft left scrim, scroll-linked word illumination manifesto, and framed live product preview. | [docs/design/refs/ref-1.md](./refs/ref-1.md) |
| **`ref-2`** | **Linear / High-Craft Web Utility Tables** | `1px` hairline card/table framing, zero-emoji monochrome SVG discipline, compact status pills, and distraction-free CRUD modals. | [docs/design/refs/ref-2.md](./refs/ref-2.md) |
| **`ref-3`** | **Stripe Press & Read.cv Editorial Web** | `Instrument Serif` + `Inter` + `JetBrains Mono` tri-font hierarchy, warm paper reading comfort, and numbered index colophons. | [docs/design/refs/ref-3.md](./refs/ref-3.md) |

---

## 3. Before vs. After Visual Proof (`1440x900`)

| Baseline (`docs/design/before.png`) | Redesigned (`docs/design/after.png`) |
| :---: | :---: |
| ![Before Redesign](./before.png) | ![After Redesign](./after.png) |

### Three Eliminated UI Flaws

1. **Generic Dark-Navy SaaS Cliché & Disconnected Stock Copy**: Replaced the cold `#0B1120` navy dashboard template and generic gradient tagline with a bespoke Istanbul University Beyazıt Gate illustration (`/images/hero-campus.webp`) anchored on warm parchment (`#ECDFCD`) and deep espresso ink (`#30261B`, `11.28:1` AAA contrast).
2. **Static Uninteractive Hero Summary Card**: Replaced the static right-hand counter box with a scroll-linked warm-charcoal editorial manifesto (`THE GAP`) leading into an interactive live showcase frame wired directly to `GET /api/jobs` (instant client filter), `GET /api/insights/career-tip`, and `GET /api/health`.
3. **Fragmented Navigation, Unicode Dingbats & Raw Color Drift**: Eliminated raw hex codes outside `:root` (`0` leaks), replaced unicode dingbats (`✉`, `✓`) with monochrome inline SVGs and typographic mono badges, and unified all 12 views + `404`/`500` guardians under one auth-aware floating warm-charcoal pill navbar (`POST`-only `/logout`).
