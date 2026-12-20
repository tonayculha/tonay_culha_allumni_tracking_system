# Reference 01 — `quik.md` (Editorial Scroll Landing Architecture)

- **URL**: https://quik.md
- **Role in Hybrid System**: Primary structural and choreographic reference for the homepage (`/`, `/home`) and unified floating pill navigation bar.

## Borrowed Architectural Patterns

1. **Floating Translucent Pill Navbar**:
   - Centered `max-width: 1080px` warm-charcoal floating bar (`border-radius: 14px`, `backdrop-filter: blur(14px)`, `1px` subtle warm border) housing the `Instrument Serif` wordmark on the left, clean section links in the center, and a vertical hairline separating auth actions (`Sign in` + Ember terracotta `Join network` pill CTA, or `Profile` / `Admin` / `POST /logout`) on the right.
2. **Full-Viewport Illustrated Hero with Feathered Left Scrim**:
   - Full-bleed campus illustration (`hero-campus.webp` / `hero-campus.jpeg`) positioned `right bottom` so the Istanbul University main gate and towering clouds remain completely unobstructed on the right half.
   - A feather-edged radial + linear warm-parchment scrim (`0%–52%`) sits strictly behind the left editorial typography column so `--ink` (`#30261B`) achieves `11.28:1` contrast without placing text inside a visible card box.
3. **Scroll-Linked Manifesto Illumination (`"THE WEIGHT"` -> `"THE GAP"`)**:
   - Full-width warm charcoal section (`--surface-charcoal: #1F1A17`) where words start at `opacity: 0.24` and smoothly illuminate to `opacity: 1` (`--ink-on-charcoal: #F5EAD8`) via passive `scroll` + `requestAnimationFrame` in `backend/public/js/landing.js`, mixing `Inter` prose with italic `Instrument Serif` highlights (`--ember-on-charcoal: #DC8D46`).
4. **Framed Interactive Live Showcase (`"IN PRACTICE"`)**:
   - Windowed preview card directly below the manifesto wired to real Express + PostgreSQL endpoints (`GET /api/jobs`, `GET /api/insights/career-tip`, `GET /api/health`) with instant live job filtering.

## What We Adapted (Not Copied)

- Replaced `quik.md`'s voice-note domain copy and pricing/comparison tables with real Istanbul University MIS Alumni Network workflows, live PostgreSQL job data, and our locally extracted **HearthCode Ember Light** token sheet.
