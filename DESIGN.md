# Nura Metrics — Blue Executive Design System

This document defines the live design tokens, typography, layout architecture, UI patterns, and charting standards implemented in **Nura Metrics**. Every value below reflects the current codebase (`src/index.css`, `index.html`, and `src/components/*`).

---

## 1. Design Identity & Philosophy

- **Theme Identity:** **Blue Executive** — corporate-modern, high-clarity financial interface designed for rapid scanning of IDR figures, ratios, and break-even status across Light and Dark modes.
- **Visual Strategy:** Tonal surface hierarchy + subtle `1px` borders instead of heavy drop shadows; clear separation between neutral data chrome and semantic financial outcomes.
- **Brand Assets (`public/assets/logo/`):**
  - Brand mark, favicon & `apple-touch-icon`: `/assets/logo/logo.png` (PNG-only favicon in `index.html`).
  - Rendered directly via [`src/components/brand/NuraLogo.tsx`](./src/components/brand/NuraLogo.tsx) without an outer card/border box (`h-8 w-8 sm:h-9 sm:w-9` in headers/sidebar/login, `h-7 w-7` in footer, `object-contain`) across both Light and Dark themes.
- **Iconography:** Local **Lucide React** (`lucide-react`) SVGs exclusively—no external icon font CDNs. Section headers, KPI cards, chart cards, table avatars, and dialog headers wrap icons inside standardized tonal icon boxes (`h-9 w-9 rounded-[10px] border border-primary/15 bg-info-container text-primary`, or semantic status equivalents).

---

## 2. Color System (Semantic Light & Dark Tokens)

All components consume semantic CSS custom properties defined in [`src/index.css`](./src/index.css) on `:root` (Light) and `.dark` (Dark) and mapped into Tailwind v4 via `@theme inline`. Theme switching is automatic without duplicating light/dark classes in components.

### Surfaces, Text & Borders

| CSS Variable | Tailwind Utility | Light (`:root`) | Dark (`.dark`) | Usage |
| :--- | :--- | :--- | :--- | :--- |
| `--bg-canvas` | `bg-background` | `#F4F6FB` | `#0F172A` | Page background canvas |
| `--bg-surface` | `bg-surface` / `bg-card` | `#FFFFFF` | `#1E293B` | Primary cards, header, sidebar, modals |
| `--bg-surface-low` | `bg-surface-low` | `#F8FAFC` | `#172133` | Form inputs, table headers, subtle recessed panels |
| `--bg-surface-container` | `bg-surface-container` / `bg-secondary` | `#F1F5F9` | `#263349` | Hover fills, muted chips, inactive badges |
| `--bg-surface-high` | `bg-surface-high` | `#E8EDF5` | `#334155` | Elevated neutral containers |
| `--text-primary` | `text-foreground` | `#1A1B23` | `#F1F5F9` | Headings, primary data values, active copy |
| `--text-secondary` | `text-muted-foreground` | `#475569` | `#CBD5E1` | Subtitles, metadata, helper text |
| `--border-subtle` | `border-border` / `border-input` | `#CBD5E1` | `#334155` | Card outlines, dividers, input borders |

### Brand Royal Blue & Tonal Status Pairs

| Role | CSS Variables | Light (`:root`) | Dark (`.dark`) | Usage |
| :--- | :--- | :--- | :--- | :--- |
| **Primary** | `--primary` / `--on-primary` | `#0037B0` / `#FFFFFF` | `#93C5FD` / `#002682` | Links, active icons, focus rings, active nav text |
| **Primary Container** | `--primary-container` / `--on-primary-container` | `#1D4ED8` / `#FFFFFF` | `#1D4ED8` / `#EFF6FF` | Primary CTA buttons, active filter pills, active goal chips |
| **Info Container** | `--info-container` / `--on-info-container` | `#EFF6FF` / `#1E3A8A` | `#172554` / `#DBEAFE` | Active nav pill, tonal icon boxes, Revenue KPI card, live preview panels |
| **Secondary Container** | `--secondary-container` / `--on-secondary-container` | `#DCE1FF` / `#1D2C63` | `#2E3B6B` / `#DCE1FF` | SDK KPI card (non-negative), secondary role pills, step badges |
| **Success** | `--success` / `--success-container` / `--on-success-container` | `#047857` / `#D1FAE5` / `#065F46` | `#34D399` / `#064E3B` / `#D1FAE5` | Above break-even, positive LH/ROI, active status badges |
| **Warning** | `--warning` / `--warning-container` / `--on-warning-container` | `#B45309` / `#FEF3C7` / `#92400E` | `#FBBF24` / `#451A03` / `#FEF3C7` | Total Biaya KPI card, Missing Recap & MON-04 banners, `409` conflict / password-reset headers |
| **Error** | `--error` / `--error-container` / `--on-error-container` | `#BA1A1A` / `#FFDAD6` / `#93000A` | `#FFB4AB` / `#5C1317` / `#FFDAD6` | Below break-even, negative LH/SDK/ROI, validation errors, soft-delete / deactivate headers |
| **Neutral Semantic** | `--neutral-semantic` / `--neutral-surface` | `#475569` / `#F1F5F9` | `#94A3B8` / `#263349` | Non-Closing entries & zero-Ads neutral status |

### Accessibility & Polarity Rules
- **Never rely on color alone (BR-14):** Every financial status indicator uses [`IndicatorStatus.tsx`](./src/components/dashboard/IndicatorStatus.tsx) to pair semantic color with an explicit Lucide icon (`ArrowUpRight`, `ArrowDownRight`, or `Minus`) and text label inside a high-contrast pill.
- **Inverse CPA Polarity:** For `CPA` (Cost per Order), a decrease vs. the comparison period renders in `text-success` (positive), while an increase renders in `text-error` (negative).

---

## 3. Typography

- **Single Font Family:** **Poppins** (`400`, `500`, `600`, `700`) loaded via Google Fonts in [`index.html`](./index.html).
- All Tailwind font tokens (`--font-display`, `--font-headline`, `--font-sans`, `--font-body`, `--font-mono`) in [`src/index.css`](./src/index.css) resolve to `"Poppins", ui-sans-serif, system-ui, -apple-system, sans-serif` for cohesive visual polish across headings, prose, controls, and metadata.

### Type Scale & Usage

| Role | Classes | Usage |
| :--- | :--- | :--- |
| Hero Headline | `font-display text-3xl sm:text-4xl lg:text-[2.55rem] font-bold tracking-tight` | Landing hero headline |
| Page Title | `font-display text-2xl sm:text-[1.75rem] font-bold tracking-tight` | Authenticated & public page headers |
| Section / Card Title | `font-display text-base sm:text-lg font-semibold tracking-tight` | Section headings, chart/table headers, dialog titles |
| KPI Figure | `font-display text-2xl font-bold tracking-tight tabular-nums` | Primary & efficiency KPI headlines |
| Body / UI Controls | `text-sm leading-relaxed` | Descriptions, form inputs, dropdown options, table text |
| Captions / Badges | `text-xs` / `text-[11px]` (`font-medium` or `font-semibold`) | Subtitles, pills, rule tags, deltas, audit metadata |

### Mandatory Numeric & Formatting Rules
- **Tabular Numerals:** Apply `tabular-nums` (`font-variant-numeric: tabular-nums`) on **all** monetary amounts, ratios, percentages, order counts, dates, month badges, and right-aligned table columns.
- **Formatting Standards (`shared/format.ts`):**
  - Currency: Integer-rounded IDR (`Rp150.000.000`).
  - Ratios (`ROAS`, `BE-ROAS`, `MER`): 2 decimal places + `x` (`11,54x` in `id` / `11.54x` in `en`).
  - Percentages (`ROI`, `SDK%`): 1 decimal place in UI display (`172,7%`).
  - Comparison Deltas: `%` for revenue/cost/SDK/LH/ROAS/MER/CPA/AOV/orders; **`pp`** (percentage points) for `ROI` and `SDK%`.
  - Unavailable / Zero-Divisor Values: En-dash **`–`** (`UNAVAILABLE_SYMBOL`).

---

## 4. Layout, Shell & Responsive Architecture

### Public Shell (`PublicLayout.tsx`)
- **Container:** `max-w-[1120px] mx-auto px-6 sm:px-10 lg:px-12`.
- **Sticky Header (`h-16`):** Brand logo on left; `Beranda`, `Ensiklopedia`, `FAQ` pill navigation in center (mobile menu drawer via `Sheet` on `< md`); `ID / EN` segmented switcher, Light/Dark toggle, and Royal Blue `Masuk` (or `Buka Dashboard`) CTA on right.
- **Bands:** Alternating `bg-surface` (with `border-y border-border/80`) and `bg-background` canvas bands for clear section rhythm.
- **Footer:** Brand logo + descriptor, `Nura Digital · nura.digital10@gmail.com`, links to `/ensiklopedia`, `/faq`, `/masuk`, and `Mata Uang: IDR (Rupiah)` / `Currency: IDR (Rupiah)` pill. Timestamps are stored in ISO 8601 UTC and displayed automatically in the user's device local timezone; transaction dates are stored as pure calendar `YYYY-MM-DD` / `YYYY-MM`.

### App Shell (`AppLayout.tsx`)
- **Viewport-Pinned Desktop Sidebar:** `hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:shrink-0 overflow-hidden` (`w-64` expanded / `w-[72px]` collapsed, persisted to `localStorage`):
  - **Top (`shrink-0`):** Fixed `h-16` logo header + collapse/expand control.
  - **Middle (`flex-1 overflow-y-auto`):** Independently scrollable navigation links with active tonal `bg-info-container text-primary border-primary/20` pill styling.
  - **Bottom (`shrink-0 border-t`):** `Profil & Password` and `Keluar` buttons permanently pinned at the bottom of the viewport.
- **Sticky Topbar (`h-16`):** Mobile drawer trigger (`< lg`), dynamic route title, `ID / EN` switcher, Light/Dark toggle, and user profile menu chip.
- **Main Content Area:** Fluid container `max-w-[1360px] mx-auto px-6 py-6 lg:px-8 lg:py-8`.

### Mobile Baseline (`390×844`)
- Zero horizontal overflow across every public and authenticated route.
- Slide-over `Sheet` drawers replace sidebars/nav bars; multi-column workspaces stack cleanly to single column; wide desktop tables switch to structured mobile cards (`md:hidden`).

---

## 5. Elevation, Radii & Motion

- **Radius Scale (`src/index.css`):**
  - `sm` (`6px`): micro tags, dropdown items, rule badges
  - `DEFAULT` / `[10px]` (`10px`): tonal icon boxes, callout blocks, nav items
  - `md` (`12px`): inputs, buttons, `AppSelect` triggers & menus, chart tooltips
  - `lg` (`16px`): primary cards, filter bars, KPI cards, chart cards, warning banners
  - `xl` (`20px`): modals/dialogs, login card, hero preview card
  - `full` (`9999px`): status pills, filter chips, goal chips, role badges
- **Transitions & Animations:**
  - Interactive state transitions: `.motion-interactive` (`120ms ease-out`).
  - Overlays & dialogs: `.motion-overlay` (`220ms cubic-bezier(0.2, 0, 0, 1)`).
  - **Scroll Fade-In ([`FadeIn.tsx`](./src/components/ui/FadeIn.tsx)):** Native `IntersectionObserver` (`opacity-0 translate-y-4` → `opacity-100 translate-y-0`, `500ms ease-out`, optional stagger `delay`, `once: true`) used on Landing, Encyclopedia, and FAQ pages.
  - **Clean Executive Cards ([`SpotlightCard.tsx`](./src/components/ui/SpotlightCard.tsx)):** Static crisp surface container (`rounded-lg border border-border/80 bg-surface shadow-sm`) with subtle border/elevation hover transitions (`150ms ease-out`) and zero cursor-tracking radial gradients.
  - **Toast Notifications ([`toast.tsx`](./src/components/ui/toast.tsx)):** Floating top-right toasts (`fixed top-5 right-5 z-[100]`) with slide-fade entrance (`.nura-toast-enter`), semantic tone icons (`success`, `error`, `info`), manual close button, and **2,000ms auto-dismiss**.
  - **Reduced Motion:** Global `@media (prefers-reduced-motion: reduce)` rule in `src/index.css` plus `matchMedia` bypass in `FadeIn.tsx`.

---

## 6. Core Component Patterns

| Pattern | Implementation | Key Design Rules |
| :--- | :--- | :--- |
| **Clickable Dashboard KPIs & Breakdown Page** | [`DashboardKpiSection.tsx`](./src/features/dashboard/DashboardKpiSection.tsx), [`KpiBreakdownPage.tsx`](./src/pages/app/KpiBreakdownPage.tsx) | **Row 1:** 4 tonal cards (`xl:grid-cols-4`) — Total Revenue (`info`), Total Biaya (`warning`), SDK (`secondary`/`error`), LH (`success`/`error`). **Row 2:** 6 outlined `bg-surface` cards (`xl:grid-cols-3`) — ROAS Gabungan, MER, ROI, CPA *(sub-labeled Biaya/Cost per Order)*, AOV, Total Order. All 10 cards navigate to `/app/kpi/:metric` preserving Brand/Period/Compare query params, with a 10-KPI horizontal switcher strip and full-width reconciled tables. |
| **Metric Info Tooltips (`!`)** | [`metric-info-tooltip.tsx`](./src/components/ui/metric-info-tooltip.tsx) | Circular `!` trigger placed in the top-right corner of every metric card (Dashboard, KPI Breakdown, Entry Detail, Entry Live Preview, Monthly Recap Live Summary). Portal-rendered (`z-[90]`, `280px` width) with plain-language explanation + formula line, hover/focus/tap support, and strict `stopPropagation` so clicking `!` never triggers parent KPI navigation. |
| **Sticky Breadcrumbs Bar** | [`StickyBreadcrumbBar.tsx`](./src/components/layout/StickyBreadcrumbBar.tsx) | Pinned directly beneath the sticky `h-16` topbar (`sticky top-16 z-20`) on `/app/kpi/:metric`, `/app/entri/baru`, `/app/entri/:id`, `/app/entri/:id/edit`, and `/app/profil`, providing instant back navigation and clickable hierarchy trails while scrolled. |
| **Custom Dropdown (`AppSelect`)** | [`src/components/ui/select.tsx`](./src/components/ui/select.tsx) | Replaces **100%** of native `<select>` elements across the app. Built on `@radix-ui/react-select` (portal rendering, auto-flip, keyboard navigation, empty-value sentinel support, optional `leftIcon` & option `badge`, rotating `ChevronDown`, selected `bg-info-container text-primary` + `Check`). |
| **Compact Zero-Scroll Tables, Header Sort & Pagination** | [`table-controls.tsx`](./src/components/ui/table-controls.tsx), [`DashboardEntriesSection.tsx`](./src/features/dashboard/DashboardEntriesSection.tsx), [`EntriesPage.tsx`](./src/pages/app/EntriesPage.tsx), [`MonthlyRecapTable.tsx`](./src/features/monthly/MonthlyRecapTable.tsx) | Single-line desktop filter bars and zero-horizontal-scroll tables (`>= 1024px`) across Dashboard Entries, Entries, and Monthly Recap (with 3-dot `DropdownMenu` actions on Monthly Recap, Brands, and Accounts). All 5 data tables use clickable in-header `SortableTableHead` (`dibuat_pada` Asc/Desc, plus a compact mobile-only toggle inside pagination) and `TablePagination` (max **5 rows/page**). |
| **Split Form Workspaces** | [`EntryForm.tsx`](./src/features/entries/EntryForm.tsx), [`MonthlyRecapPage.tsx`](./src/pages/app/MonthlyRecapPage.tsx) | 12-column desktop split (`xl:col-span-7` form on left, `xl:col-span-5` sticky tonal `bg-info-container` live preview on right). On `/app/rekap`, `MonthlyLinkedEntriesCard` sits directly beneath the form in the left column so both columns finish at balanced heights with zero vertical gap above the saved table. |
| **No-Scroll Operational Modals** | [`BrandFormDialog.tsx`](./src/features/brands/BrandFormDialog.tsx), [`CreateAccountDialog.tsx`](./src/features/accounts/CreateAccountDialog.tsx), [`ResetPasswordDialog.tsx`](./src/features/accounts/ResetPasswordDialog.tsx) | `sm:max-w-xl` compact 2-column form layouts (`p-5 gap-3.5`) keeping Submit actions above the fold on standard laptop viewports (`>= 720px` height). Header icon boxes are color-coded by intent: Royal Blue (create/edit), Amber (`409` conflict / password reset), Crimson (soft-delete / deactivate). |

---

## 7. Data Visualization (Recharts G1–G8 Palette)

Defined in [`src/features/dashboard/DashboardChartsGrid.tsx`](./src/features/dashboard/DashboardChartsGrid.tsx), switching dynamically via `useTheme()`:

| Series / Element | Light Mode | Dark Mode | Used In |
| :--- | :--- | :--- | :--- |
| Primary / Revenue / ROAS / Campaign | `#1D4ED8` | `#60A5FA` | G1, G2, G7, G8 |
| Cost / Secondary Bar | `#4D5B94` | `#94A3B8` | G1, G8 |
| Positive / SDK / Profit / LH | `#047857` | `#34D399` | G1, G3 (`>= 0`), G8 |
| Negative / Deficit / Loss | `#BA1A1A` | `#F87171` | G3 (`< 0`) |
| Break-even ROAS / CPA / Exhibition | `#B45309` | `#FBBF24` | G2 (dashed), G5 (CPA), G7 |
| MER / Monthly Event | `#0284C7` | `#38BDF8` | G4, G7 |
| AOV Accent | `#4F46E5` | `#A78BFA` | G5 (AOV) |
| G6 Donut Category Palette | `#1D4ED8`, `#4D5B94`, `#047857`, `#B45309`, `#0284C7`, `#E11D48`, `#4F46E5` | `#60A5FA`, `#94A3B8`, `#34D399`, `#FBBF24`, `#38BDF8`, `#FB7185`, `#A78BFA` | G6 |
| Gridlines / Axes | `#E2E8F0` / `#475569` | `#334155` / `#94A3B8` | All Cartesian charts |
| Tooltip Surface / Border / Text | `#FFFFFF` / `#CBD5E1` / `#1A1B23` | `#1E293B` / `#334155` / `#F1F5F9` | All tooltips (`12px` radius, `tabular-nums`) |

### Charting Behavioral Rules
- **Null Gaps (`connectNulls={false}`):** Missing monthly recap months or zero-denominator points render as clean visual breaks—never fabricated zeros.
- **G7 Switcher:** Segmented Royal Blue toggle switches between *Laba setelah HPP (LH)* and *ROI (%)* sorted descending, bar-colored by entry type.
- **G8 Conditional Layout:** Rendered only when `brand === 'all'`; when filtering a single brand, G7 spans both columns (`lg:col-span-2`) so no awkward blank half-row remains.

---

## 8. Design Maintenance Rules

1. **Semantic Variables First:** Always style UI elements using the CSS token utilities from `src/index.css`—avoid hardcoded hex colors in components (except inside theme-aware Recharts configuration).
2. **Use Shared Primitives:** Reuse `AppSelect`, `IndicatorStatus`, `SpotlightCard`, `FadeIn`, `Button`, and `Dialog` instead of ad-hoc native selects or custom status badges.
3. **Preserve Domain Copy Guardrails:** Always display *Surplus/Defisit Kotor (SDK)* and *Laba setelah HPP (LH)* distinctly (BR-10) and keep the explicit *Biaya per Order / Cost per Order* sub-label on `CPA` (BR-11).
4. **Keep `DESIGN.md` Synchronized:** Update this file whenever color tokens, typography, shell layout, or core UI primitives change.
