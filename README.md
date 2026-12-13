# Nura Metrics

**Dashboard Finance Digital Marketing** — an internal multi-brand financial analytics web application built by **Nura Digital** (`nura.digital10@gmail.com`).

Nura Metrics centralizes campaign/event logging, monthly brand recaps, automated marketing efficiency calculations, interactive period-comparison charts, and a bilingual metric encyclopedia backed directly by a private 9-tab Google Sheets master database.

### Core Platform Standards
- **Currency:** Indonesian Rupiah (`IDR`), stored and entered as whole integers (formatted e.g. `Rp150.000.000` with `tabular-nums`).
- **Timezone & Dates:** Audit, login, lockout, and session timestamps are stored in ISO 8601 UTC (`...Z`) and displayed automatically in the user's device local timezone. Transaction dates (`tanggal_mulai`, `tanggal_selesai`, `bulan`) are stored as pure calendar `YYYY-MM-DD` / `YYYY-MM` strings without timezone shifting.
- **Languages:** Bilingual **Indonesian (`id`, default)** and **English (`en`)** via `i18next` / `react-i18next`.
- **Themes:** **Blue Executive** Light & Dark themes (see [DESIGN.md](./DESIGN.md)).

---

## Architecture & Tech Stack

```text
Browser (React 19 + Vite 8 + TypeScript SPA)
  │
  ▼
Netlify CDN (Static SPA: dist/)
  │  /api/*  (redirected via netlify.toml -> /.netlify/functions/api/:splat)
  ▼
Single Netlify Function Router (netlify/functions/api.ts -> _lib/router.ts)
  │  • Zod request validation (shared/schemas.ts)
  │  • bcryptjs + jose HttpOnly JWT auth & Sessions revocation
  │  • Pure calculation engine (shared/calc.ts)
  │  • Short-TTL read cache & RAW writes (google-sheets-repository.ts)
  ▼
Google Sheets API v4 (Service Account auth via google-auth-library)
  │
  ▼
Private Master Google Spreadsheet (9 Tabs)
```

- **Local Development Adapter:** `server.ts` runs an Express server that delegates `/api/*` directly to the exact same `netlify/functions/_lib/router.ts` handler used in production, while serving the Vite dev middleware on the same origin.

### Tech Stack (Verified from `package.json`)

| Layer | Technology | Version |
| :--- | :--- | :--- |
| Frontend | React, React Router DOM, TypeScript | `19.0.1`, `7.18.7`, `7.0.2` |
| Build & Bundler | Vite, `@tailwindcss/vite`, Tailwind CSS | `8.3.0`, `4.3.3` |
| State & Forms | `@tanstack/react-query`, `react-hook-form`, `zod` | `5.108.7`, `7.93.0`, `4.6.7` |
| UI & Charts | Radix UI primitives, `lucide-react`, `recharts` | `recharts 3.11.3`, `lucide-react 0.546.0` |
| Localization | `i18next`, `react-i18next` | `27.2.11`, `18.0.3` |
| Backend & Auth | `@netlify/functions`, `bcryptjs`, `jose`, `express` | `6.2.0`, `3.0.3`, `6.3.1`, `4.21.2` |
| Database Adapter | `@googleapis/sheets`, `google-auth-library` | `18.1.3`, `11.4.0` |
| Testing | Vitest (`vitest run`) | `5.1.2` |

> **Dependency Note (`esbuild`):** `devDependencies.esbuild` is pinned to exact **`0.28.2`** for compatibility with Vite 8.x and Netlify's `esbuild` function bundler. Do **not** downgrade `esbuild`, remove the pin, or run `npm audit fix --force`.

---

## Application Routes & Access Control

### Frontend Routes (`src/App.tsx`)

| Route | Access | Purpose |
| :--- | :--- | :--- |
| `/` | Public | Landing page (overview, workflow, 8 key metrics with 2-row cap, business rules, FAQ CTA) |
| `/ensiklopedia` | Public | Public bilingual Metric Encyclopedia (filtered to `aktif = TRUE && tampil_publik = TRUE`) |
| `/faq` | Public | Dedicated 12-item PRD 3.2 FAQ page with live search filter |
| `/masuk` | Public | Internal sign-in page (no public self-registration) |
| `/app` | User / Superadmin | Live Dashboard (brand/period filters synced to URL, equal-length comparison, clickable KPIs, G1–G8 Recharts, entries table) |
| `/app/kpi/:metric` | User / Superadmin | Dedicated KPI Breakdown page (`revenue`, `total-biaya`, `sdk`, `lh`, `roas`, `mer`, `roi`, `cpa`, `aov`, `orders`) with reconciled breakdown tables & KPI switcher |
| `/app/entri` | User / Superadmin | Campaign/Event Entries list with search & filters |
| `/app/entri/baru` | User / Superadmin | Create Campaign/Event Entry with dynamic `EntryCosts` & sticky live preview |
| `/app/entri/:id` | User / Superadmin | Entry detail view, KPI breakdown, cost table, audit trail, inline edit & soft delete |
| `/app/entri/:id/edit` | User / Superadmin | Direct edit mode for an existing entry |
| `/app/rekap` | User / Superadmin | Monthly Recap workspace (auto-detect Create/Edit, linked entries, sticky live summary, saved list) |
| `/app/brand` | User / Superadmin | Master Brand management (margin %, HPP preview, activate/deactivate) |
| `/app/ensiklopedia` | User / Superadmin | In-app Encyclopedia (all active terms + optional live "Example from Your Data" panel) |
| `/app/profil` | User / Superadmin | User identity summary & self-service password change (enforced on first login / reset) |
| `/app/akun` | Superadmin only | Account management (create users, reset passwords, activate/deactivate) & **Danger Zone: Workspace Data Reset** |

### Roles & Security Controls
- **Public:** Read-only access to `/`, `/ensiklopedia`, `/faq`, `/masuk`, `GET /api/health`, and `GET /api/public/glossary` (zero financial or user data exposed).
- **User (`user`):** Full access to `/app/*` operational features (Dashboard, Entries, Monthly Recaps, Brands, In-App Encyclopedia, Profile).
- **Superadmin (`superadmin`):** All `user` capabilities plus `/app/akun` account provisioning, temporary password resets, user status toggles (cannot deactivate self or the last active superadmin), and **Workspace Data Reset** (`GET /api/admin/workspace-reset/preview`, `POST /api/admin/workspace-reset`).
- **Security Hardening:**
  - `HttpOnly`, `SameSite=Lax` JWT session cookie (`jose`) backed by persistent `Sessions` sheet rows for immediate server-side revocation on logout, password change, reset, or account deactivation.
  - Password hashing with `bcryptjs` (minimum 10 characters, UTF-8 byte-length guard for bcrypt's 72-byte limit).
  - Forced password change (`wajib_ganti_password = TRUE`) blocks operational and administrative endpoints until updated via `/app/profil`.
  - Account lockout after **5** failed login attempts for **15 minutes** (`gagal_login`, `terkunci_sampai`), paired with bounded IP rate limiting and constant-time dummy hash verification to prevent username enumeration.
  - Strict `APP_ORIGIN` validation (`Origin` / `Referer`) on all `POST`, `PATCH`, `PUT`, `DELETE` requests (`403 FORBIDDEN_ORIGIN`).
  - **Workspace Data Reset Safeguards:** Server-enforced Superadmin-only access, forced-password-change check, `APP_ORIGIN` CSRF check, live password re-authentication against `Users.password_hash` (`401 INVALID_PASSWORD` on mismatch), exact `"RESET DATA"` confirmation phrase validation, and immediate read-cache invalidation.
  - Zero fixture fallback in live mode; server-side Zod validation on all requests.

---

## Core Business Rules & Calculation Engine (`shared/calc.ts`)

All financial formulas live exclusively in [`shared/calc.ts`](./shared/calc.ts) (pure functions, zero I/O, zero `NaN`/`Infinity`, normalized against IEEE-754 float noise). Both backend handlers and frontend live previews import from `shared/calc.ts`—formula logic is never duplicated in React components.

| Rule / Concept | Specification |
| :--- | :--- |
| **BR-01 (Revenue)** | Post-discount, pre-return net revenue in integer IDR; platform fees are not deducted. |
| **BR-02 / BR-05 (Costs & Ads)** | All costs are VAT-inclusive and summed into `TB` (Total Biaya). Only active rows with `is_ads = TRUE` (plus Monthly `biaya_ads_alwayson`) count toward `BA` (Biaya Ads). |
| **BR-03 (Margin Snapshot)** | Brand `margin` (`0 < margin <= 1`) is snapshotted onto `Entries.margin_snapshot` and `Monthly.margin_snapshot` at creation. Later brand margin edits never alter historical records. Changing an entry's `brand_id` on edit updates `margin_snapshot` to the new active brand's margin. |
| **ROAS & BE-ROAS** | Per-entry: `ROAS = Revenue / BA`, `BE-ROAS = TB / (BA * margin)`. Monthly: `TB_bln = entries_tb + AO`, `BA_bln = entries_ba + AO`, `ROAS Gabungan = Rev_bln / BA_bln`, `BE-ROAS Gabungan = TB_bln / (BA_bln * margin)`. Zero denominators return `null` (rendered as `–`). |
| **BR-14 (Indicators)** | For Closing entries (`tujuan` includes `CLOSING`) with `BA > 0` and for all Monthly/Dashboard aggregates with `BA > 0`: `ROAS >= BE-ROAS` → green, `ROAS < BE-ROAS` → red. Non-Closing entries or `BA === 0` always show neutral. |
| **BR-10 (SDK & LH)** | *Surplus/Defisit Kotor* (`SDK = Revenue - TB`, `SDK% = SDK / TB`) and *Laba setelah HPP* (`LH = Revenue * margin - TB`) are always presented side-by-side. `LH` is never labeled "Net Profit / Laba Bersih". |
| **BR-11 (CPA ≠ CAC)** | `CPA = TB / Orders` (explicitly sub-labeled *Biaya per Order / Cost per Order*, not CAC). If `TB === 0` and `Orders > 0`, `CPA = 0` (`Rp0`); `null` (`–`) only when `Orders === 0`. |
| **BR-08 / MON-03 / MON-04** | Monthly `total_revenue` represents all brand sales for that month (entries are included inside it, never added on top). Only one active recap per `(brand_id, bulan)` is allowed (`409 DUPLICATE_MONTHLY_RECAP`). If summed active entry revenue exceeds `Monthly.total_revenue`, a non-blocking `MON-04` warning is returned without blocking save. |
| **Aggregation & Comparison** | Cross-month and cross-brand dashboard KPIs always sum base components (`Revenue`, `Orders`, `TB`, `BA`, `Gross Profit = SUM(Rev * margin)`) before computing ratios—ratios are never averaged. Missing monthly recap months are excluded (plotted as gaps, never `0`) and flagged with a warning banner. Equal-length comparison computes `%` deltas for monetary/ratio KPIs and `pp` deltas for `ROI` & `SDK%` (with inverted polarity for `CPA`). |
| **Lifecycle & Locking (BR-16)** | Standard record deletions for entries, cost rows, and monthly recaps use soft delete (`dihapus = TRUE`; never physically removed). Updates require `expectedUpdatedAt` matching `diubah_pada` (`409 STALE_UPDATE_CONFLICT` on mismatch). |
| **Workspace Reset Exception (CR `BR-16a`)** | Explicit Superadmin-only administrative exception via `/app/akun` Danger Zone (`POST /api/admin/workspace-reset`): executes a **Hard Clear from row 2 downward (`A2:Z`)** on `Brands`, `Entries`, `EntryCosts`, and `Monthly` while preserving Row 1 headers and leaving `Users`, `Sessions`, `Categories`, `Options`, and `Glossary` completely untouched. Emergency recovery is available via **Google Sheets Version History**. |

All formulas are verified against canonical **Master Test Cases 1–4** plus edge cases in [`tests/calc.test.ts`](./tests/calc.test.ts).

---

## Google Sheets Data Model (9 Tabs)

Defined centrally in [`shared/sheet-schema.ts`](./shared/sheet-schema.ts). All writes use Google Sheets `RAW` value input mode. Never rename, reorder, or manually delete header columns in row 1; standard record deletion is soft delete (`dihapus = TRUE`), with the sole administrative Hard Clear (`A2:Z`) exception documented in CR `BR-16a`.

| Tab | Purpose | Key Columns |
| :--- | :--- | :--- |
| `Users` | Internal user accounts, bcrypt hashes, RBAC roles, lockout state | `id`, `username`, `nama`, `password_hash`, `role`, `aktif`, `wajib_ganti_password`, `gagal_login`, `terkunci_sampai`, `login_terakhir`, `dibuat_pada`, `dibuat_oleh` |
| `Brands` | Master brand catalog & current default gross margin | `id`, `nama`, `margin`, `aktif`, `dibuat_pada`, `diubah_pada`, `diubah_oleh` |
| `Categories` | Cost categories with Ads flag & bilingual labels | `id`, `nama`, `is_ads`, `urutan`, `aktif`, `nama_en` |
| `Options` | Controlled vocabularies (`jenis = 'tipe'` and `'tujuan'`) | `id`, `jenis`, `kode`, `label`, `urutan`, `aktif`, `label_en` |
| `Entries` | Campaign & event records with snapshotted margin & soft-delete flag | `id`, `brand_id`, `tipe`, `nama`, `tujuan`, `catatan`, `tanggal_mulai`, `tanggal_selesai`, `revenue`, `jumlah_order`, `margin_snapshot`, audit fields, `dihapus` |
| `EntryCosts` | Itemized cost rows linked to `Entries.id` with snapshotted category & `is_ads` | `id`, `entry_id`, `kategori_id`, `kategori_nama`, `is_ads`, `nominal`, `dihapus`, `kategori_nama_en` |
| `Monthly` | Monthly brand recaps (total sales, orders, Always-On Ads, margin snapshot) | `id`, `brand_id`, `bulan`, `total_revenue`, `total_order`, `biaya_ads_alwayson`, `margin_snapshot`, `catatan`, audit fields, `dihapus` |
| `Glossary` | Bilingual encyclopedia terms (18 canonical terms) | `id`, `slug`, `istilah`, `ringkasan`, `definisi`, `rumus`, `contoh`, `cara_membaca`, `urutan`, `tampil_publik`, `aktif`, plus `*_en` bilingual columns |
| `Sessions` | Persistent server-side session registry for JWT revocation | `id`, `user_id`, `dibuat_pada`, `berakhir_pada`, `dicabut_pada` |

---

## Repository Structure

```text
.
├── index.html                  # SPA entry point, favicons, Poppins font, pre-paint theme/lang boot
├── netlify.toml                # Netlify build config, esbuild bundler, /api/* & SPA redirects
├── server.ts                   # Local Express dev adapter delegating to shared API router
├── .env.example                # Required server-side environment variable template
├── public/assets/logo/         # Official brand mark (logo.png) and SVG favicon (favicon.svg)
├── shared/
│   ├── calc.ts                 # Single source of truth for per-entry, monthly & aggregate formulas
│   ├── format.ts               # Bilingual IDR, ratio, percentage & integer formatters
│   ├── glossary-seed.ts        # 18 canonical bilingual encyclopedia terms
│   ├── schemas.ts              # Shared Zod validation schemas & input normalizers
│   ├── sheet-schema.ts         # 9-tab Google Sheets schema, header validator & parsers
│   └── types.ts                # Shared domain & API contract TypeScript interfaces
├── netlify/functions/
│   ├── api.ts                  # Netlify Function entrypoint
│   └── _lib/                   # Router, auth/JWT/lockout, config, Sheets API v4 client & repository
├── scripts/
│   ├── setup-sheet.ts          # Idempotent 9-tab creator, header validator & smoke test
│   ├── seed-superadmin.ts      # Idempotent initial superadmin account seeder
│   └── seed-glossary.ts        # Idempotent 18-term bilingual glossary seeder
├── src/
│   ├── components/             # Brand mark, PublicLayout, AppLayout, UI primitives (AppSelect, FadeIn, SpotlightCard, etc.)
│   ├── features/               # Domain modules (auth, dashboard, entries, monthly, brands, accounts)
│   ├── i18n/                   # i18next config and bilingual id.ts / en.ts locale dictionaries
│   ├── lib/                    # Typed API client, local date/time formatters, ThemeProvider, class utilities
│   └── pages/                  # Public pages (Landing, Encyclopedia, FAQ, Login) & App pages
└── tests/                      # 11 Vitest suites (unit & integration tests using in-memory Sheets adapter)
```

---

## Local Development & Operations Runbook

### Prerequisites
1. **Node.js 20+** (Node 22 recommended).
2. A **Google Cloud** project with **Google Sheets API v4** enabled and a **Service Account** JSON key.
3. A **private Google Spreadsheet** shared with the Service Account email as **Editor**.

### Environment Variables

Copy `.env.example` to `.env` (never commit `.env` and never prefix secrets with `VITE_`):

| Variable | Scope | Description |
| :--- | :--- | :--- |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | Server only | Google Cloud Service Account email with Editor access to the spreadsheet |
| `GOOGLE_PRIVATE_KEY` | Server only | Service Account PEM private key (use `\n` escapes in single-line `.env`) |
| `SPREADSHEET_ID` | Server only | Target private Google Spreadsheet ID |
| `JWT_SECRET` | Server only | High-entropy random secret (minimum 32 characters) used to sign session JWTs |
| `APP_ORIGIN` | Server only | Exact allowed browser origin for CSRF checks & CORS (e.g., `http://localhost:3000` locally or production URL on Netlify—no trailing slash) |

> **Local Cookie Testing Note:** When testing authentication locally, open the app in a **standalone browser tab** directly at the exact `APP_ORIGIN` URL (avoid embedded preview iframes, which can block `SameSite=Lax` cookies).

### Setup & Daily Commands

```bash
# 1. Install dependencies (keeps pinned esbuild@0.28.2)
npm install

# 2. Initialize / verify the 9-tab Google Sheets schema (idempotent)
npm run sheets:setup
npm run sheets:validate
npm run sheets:smoke-test

# 3. Seed initial Superadmin account & 18 canonical Glossary terms (both idempotent)
npm run seed:accounts
npm run seed:glossary

# 4. Start local full-stack dev server (Express API + Vite SPA)
npm run dev

# 5. Verification suite
npm test          # Runs all 11 Vitest suites (unit & integration tests)
npm run typecheck # Strict TypeScript check (tsc --noEmit)
npm run build     # Production Vite build into dist/
```

---

## Scope & Contribution Guardrails

### Delivered MVP Scope
- Live Google Sheets API v4 persistence across all 9 tabs (`RAW` writes, batched reads, short-TTL non-auth read cache).
- Secure authentication (`bcryptjs`, `jose` HttpOnly cookie, persistent `Sessions`, lockout, forced password change, RBAC).
- Master Brand Management (`/app/brand`), Superadmin Account Management (`/app/akun`), and Superadmin Workspace Data Reset Danger Zone (`BR-16a`).
- Campaign/Event Entries CRUD (`/app/entri*`) with dynamic `EntryCosts`, live preview, optimistic locking, soft delete, and `MON-04`.
- Monthly Recap CRUD (`/app/rekap`) with unique `(brand_id, bulan)` (`MON-03`), Ads Always-On, linked entries, and live calculations.
- Live Dashboard (`/app`) with component-based cross-month/cross-brand aggregation, equal-length period comparison, warning banners, and Recharts G1–G8.
- Public Landing (`/`), Public & In-App Encyclopedia (`/ensiklopedia`, `/app/ensiklopedia`), and Dedicated FAQ (`/faq`).

### Intentionally Deferred (Future Phases)
- Paid-media engagement & delivery metrics (`ER`, `CTR`, `CPM`, `CPC`, `CVR`) and per-channel breakdown.
- Customer Acquisition Cost (`CAC`) and new-vs-repeat customer segmentation.
- Automated ad-platform API sync, CSV/XLSX bulk import, and PDF/CSV report export.
- Granular per-brand user permissions.

### Guardrails for Contributors & AI Agents
- Keep **all** financial formulas exclusively in [`shared/calc.ts`](./shared/calc.ts).
- Never introduce fixture fallbacks in live mode or expose secrets to frontend code/logs.
- Always run `npm test`, `npm run typecheck`, and `npm run build` before finalizing changes.
- Follow the visual tokens and patterns documented in [DESIGN.md](./DESIGN.md).

---

**Maintainer / Developer Contact:** Nura Digital — `nura.digital10@gmail.com`
