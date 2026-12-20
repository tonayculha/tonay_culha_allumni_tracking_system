# Reference 02 — Linear & High-Craft Utility Portals (Internal Views)

- **Role in Hybrid System**: Information density, table scannability, and hairline surface architecture across `/jobs`, `/users`, `/applications`, `/announcements`, `/profile`, `/admin`, `/login`, `/register`, `/reset-password`, `404`, and `500`.

## Borrowed Architectural Patterns

1. **`1px` Structural Hairlines Over Heavy Drop Shadows**:
   - Cards, KPI stat boxes, filter toolbars, and data tables rely on stepped warm surfaces (`--paper` `#ECDFCD` -> `--surface` `#F7EFE6` -> `--surface-muted` `#E1D6C7`) bounded by crisp `1px solid var(--border)` (`#D0C4B3`) edges.
2. **Zero-Emoji Monochrome Iconography & Mono Metadata**:
   - Decorative emojis and dingbat glyphs are eliminated across buttons, headers, toasts, and empty states in favor of `16px–20px` `stroke="currentColor"` inline SVGs and tracked `JetBrains Mono` status pills (`.badge`).
3. **Accessible Form & Modal Discipline**:
   - Every form control uses visible labels, `>= 3.47:1` interactive borders (`--border-interactive: #7F6D53`), high-contrast `:focus-visible` outlines (`--border-focus: #8F4217`), inline error feedback (`aria-invalid="true"`), and `Escape`-dismissible modals.
