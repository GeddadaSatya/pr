# Test Inventory & Scope Map — Personal Tracker (Wealth Command)

- **Owner Role:** QA Architect & Test Manager
- **Baseline Audit Date:** 2026-12-12
- **Post-Fix Verification Date:** 2026-12-13
- **Repository:** `c:\pr-expensestracker`
- **Branch / Base Commit:** `feat/instant-view-notes-lending-suite` @ `257775d` (+ uncommitted QA remediation working tree)
- **Package Version:** `2.4.1` (`Next.js 16.4.6`, `React 19.3.0`, `Supabase SSR 0.12.7 / JS 2.119.0`, `jsPDF 4.2.1`, `Capacitor 8.6.2`)
- **Documentation Verification Note:** Existing `docs/` reference pre-`ac6cd4a` baseline (`10 tables`, `Notes not implemented`, `in-memory APIs`, no Playwright suite). Actual implementation contains **12 Supabase tables**, **`public.notes` & `public.borrower_merge_audit`**, **`requireApiUser()` auth guards on API routes**, and a stale unexecuted `automation/` Playwright directory.

---

## 1. Environment & Tooling Inventory

| Check / Tool | Status in Repo | Notes |
|---|---|---|
| TypeScript (`npx tsc --noEmit`) | Available | Executed in Phase 2 (`TSC_EXIT=0`) |
| ESLint (`npm run lint`) | Configured (`eslint.config.*`) | Scans compiled `android/` assets & `scratch/` by default (`EXIT=1`, 6,373 total findings; source-only run queued) |
| Production Build (`npm run build`) | Available | Executing in Phase 2 |
| Vitest / Unit Runner | **NOT IMPLEMENTED** | No unit test runner or script in `package.json` (`test` script absent) |
| Playwright E2E (`automation/`) | **STALE / NOT INSTALLED LOCALLY** | `automation/playwright.config.ts` + 7 specs exist, `@playwright/test` absent from `package.json`; `automation/tests/api/api.spec.ts` asserts deprecated unauthenticated `200/201` + `PUT /api/payables` |
| Live Browser Driver | **Playwright MCP Server** | `browser_navigate`, `browser_snapshot`, `browser_click`, `browser_type`, `browser_fill_form`, `browser_select_option`, `browser_resize`, `browser_take_screenshot`, `browser_console_messages`, `browser_network_requests`, `browser_evaluate` |
| Supabase Env Config | Configured in `.env.local` | Keys present (`NEXT_PUBLIC_SUPABASE_URL`, `PUBLISHABLE`, `ANON`, `SERVICE_ROLE`); **no secret values inspected/logged** |
| Capacitor Mobile SDKs | Present (`capacitor`, `android/` built web assets) | Android/iOS native simulators/devices not booted in terminal audit -> native mobile execution scoped `BLOCKED / NOT RUN` |

---

## 2. Route & Screen Inventory

| Route / Tab ID | File Source | Access Guard | Verification Scope |
|---|---|---|---|
| `/login` | `app/login/page.tsx` | Public (`proxy.ts` redirects verified/demo -> `/`) | Sign in, validation, Demo Mode button, legal links, console/errors |
| `/register` | `app/register/page.tsx` | Public | Account creation validation, password boundaries, existing user handling |
| `/forgot-password` | `app/forgot-password/page.tsx` | Public | Reset email submission, invalid/empty email validation |
| `/reset-password` | `app/reset-password/page.tsx` | Public (recovery session) | New password validation, mismatch handling, expired/missing token state |
| `/accept-invite` | `app/accept-invite/page.tsx` | Public (invite token) | Invite acceptance UI, invalid/missing params |
| `/auth/callback` | `app/auth/callback/route.ts` | Server GET Route Handler | PKCE code exchange, OTP hash verification, `otp_expired` redirect bug inspection |
| `/release-notes` | `app/release-notes/page.tsx` | Standalone client route (**Not gated in `proxy.ts`?** Wait: `isAuthPage` does NOT include `/release-notes` -> check `proxy.ts` redirect!) | Direct URL access vs authenticated/demo access |
| `/` -> `overview` | `app/page.tsx` (`CommandStrip`, `KpiCarousel`, `DailyFlowKpi`, `ExpenseTable`, `CategoryAnalytics`, `PayablesLoansHub`) | `proxy.ts` (`isEmailVerified` or `sovereign_demo_session=true`) | KPI math, greetings, quick actions, daily pulse, peer receivables, category donut, recent expenses, operational cards |
| `/` -> `instant-view` | `components/dashboard/instant-view.tsx` | Protected | Date-bucket filters (`today <=1d`, `next48h <=3d`, `week <=7d`), 7-Day Radar, Instant Cash liquidity coverage, one-tap Settle/Receive |
| `/` -> `expenses` | `components/dashboard/expense-notebook-view.tsx` | Protected | Natural-language Quick Add, Day Ledger link, Category/Date filter, Sort, Inline Edit, Delete, Print/PDF Folio, CSV export |
| `/` -> `day-ledger` | `components/dashboard/day-ledger-view.tsx` | Protected | Date switcher, Day summary cards, hourly/row entries, add/edit/delete |
| `/` -> `payables` | `components/dashboard/payables-dues-view.tsx` | Protected | Pending vs Settled tabs, Date filter, KPI cards (`dueWithin7Days`, `autoScheduledAch`), Edit, Delete, Settle Now -> Expense sync, CSV export |
| `/` -> `lending` | `components/dashboard/loans-interest-view.tsx` | Protected | Loan Calculator (Simple, Compound, Interest-Only), PDF export, Borrower list, Search/Filter, Give Loan duplicate-detection (`Club` vs `Separate`), Friends (`peerReceivables`), Quick PayPart |
| `/` -> Borrower Dossier | `components/dashboard/borrower-detail-view.tsx` | Nested in `lending` | KPIs (`Total Sanctioned`, `Outstanding`, `Repayment Pacing`, `Lifetime Collected`), Distribution Advances, Option 1 Repayments & History filter (`All` vs `ADV-...`), Documents upload, Merge/Unmerge modals, Record Payment modal, Merge Audit subview |
| `/` -> `repayments-ledger` | `components/dashboard/repayments-ledger-view.tsx` | Nested in Borrower Dossier | Portfolio Summary KPIs, Breakdown Formula Bar, Search & Status Filter, Collapsible `ADV-...` Envelopes, Combined Overdue/Carry-forward Banner, Partial/Full Collect (`CombinedSettleModal`), Branded PDF & CSV exports |
| `/` -> `borrower-merge-audit` | `components/dashboard/merge-audit-view.tsx` | Nested in Borrower Dossier | Audit KPIs, Search & Filter (`MERGE` / `UNMERGE`), Inline Unmerge reversal |
| `/` -> `assets` | `components/dashboard/assets-holdings-view.tsx` | Protected | Category filters, Valuation/Yield/Blended rate KPIs, Create/Edit/Delete assets |
| `/` -> `notes` | `components/dashboard/notes-view.tsx` | Protected | Memos vs Auto-Feed subtabs, Views (`Columns`, `Rows`, `Detail`), Filter chips, Search, Create/Edit/Pin/Alert/Delete, Local/DB sync |
| `/` -> `user-guide` | `components/dashboard/support-views.tsx` | Protected | Module envelope FAQ accordion, replay tour triggers |
| `/` -> `help-support` | `components/dashboard/support-views.tsx` | Protected | Privacy PIN help, Priority Support ticket form |
| `/` -> `release-notes` / `version-tracking` | `components/dashboard/version-tracking-view.tsx` | Protected | Version changelog cards, search filter |
| Global Overlays & Navigation | `Sidebar`, `Header`, `MobileHeader`, `MobileNav`, `TransactionModal`, `SearchModal`, `NotificationsDrawer`, `PrivacyUnlockModal`, `InteractiveTourOverlay`, `EditEntryModal` | Protected | Responsive nav, Ctrl+K Search, Notification read/open, Privacy unlock/PIN change, 9 Product Tours + EN/TE audio, Theme toggle (`html.dark`) |

---

## 3. API & Database Schema Inventory

### API Routes (`app/api/*`)
1. `GET /api/health` (`app/api/health/route.ts`) — Public health JSON (`version: 2.4.1`).
2. `GET / POST / DELETE /api/expenses` (`app/api/expenses/route.ts`) — `requireApiUser()` (`401`).
3. `GET / POST /api/payables` (`app/api/payables/route.ts`) — `requireApiUser()` (`401`). **Missing `PUT`, `PATCH`, `DELETE`.**
4. `GET / POST /api/loans` (`app/api/loans/route.ts`) — `requireApiUser()` (`401`). **Missing `PUT`, `PATCH`, `DELETE`, `merged_into_borrower_id` filter, and `loan_advances` creation.**
5. `GET / POST / PUT / DELETE /api/assets` (`app/api/assets/route.ts`) — `requireApiUser()` (`401`).
6. `GET / PUT /api/notifications` (`app/api/notifications/route.ts`) — `requireApiUser()` (`401`).

### Database Tables & Storage (`supabase/schema.sql` + 7 Migrations)
1. `public.profiles`
2. `public.expenses`
3. `public.payables`
4. `public.borrowers` (+ `merged_into_borrower_id`, `merged_at` via `20261212151500`)
5. `public.loan_advances` (+ `origin_borrower_id` via `20261212151500`)
6. `public.loan_repayments`
7. `public.loan_documents`
8. `public.borrower_merge_audit` (created in `20261212151500`)
9. `public.assets`
10. `public.peer_receivables`
11. `public.notifications`
12. `public.notes` (created in `20261211000000`)
- **Storage Bucket:** `receipts` (created `public = true` in `schema.sql`, RLS tightened in `20261212153000` to `<uid>/...` folder path).

---

## 4. Initial Risk Register (Phase 1 Static Audit Findings — To Confirm via Execution)

| ID | Risk / Suspected Defect | Area | Priority Check |
|---|---|---|---|
| RISK-01 | `saveLocal` writes unscoped `wt_*` in Demo Mode; `initUserData` migrates `wt_*` into brand-new real users | `finance-context.tsx` | Phase 2 Demo->Real Contamination Check |
| RISK-02 | `BorrowerDetailView.handleRecordPaymentSubmit` invokes `recordLoanRepayment` AND `onRecordPayment` -> double repayment | `borrower-detail-view.tsx` + `loans-interest-view.tsx` | Phase 4G UI Repro |
| RISK-03 | `recordLoanRepayment` ignores per-advance `ADV-...` balances (`advances[].outstandingTotal`) -> envelope breakdown & totals decouple | `finance-context.tsx` + `repayments-ledger-view.tsx` | Phase 4H Mandatory ₹3,000 Advance A vs B Test |
| RISK-04 | `settlePayable` lacks `status === 'paid'` guard -> rapid double-click creates duplicate settlement expenses | `finance-context.tsx` | Phase 4D Double-Click Test |
| RISK-05 | `lib/supabase/storage.ts` uploads to `receipts/...` & `documents/...` instead of `<uid>/...`, breaking `20261212153000` Storage RLS | `lib/supabase/storage.ts` | Phase 6 & Phase 10 Storage Security Audit |
| RISK-06 | `/api/loans` overrides `0%` rate with `10%`, `/api/payables` uses `'Nov 15, 2026'`, `/api/expenses` & `/api/assets` use UTC dates | `app/api/*/route.ts` | Phase 6 Live API Tests |
| RISK-07 | `/release-notes` missing from `isAuthPage` in `proxy.ts` -> standalone public page redirects unauthenticated visitors to `/login` | `proxy.ts` | Phase 2 & 3 Route Test |

---

## 5. Post-Fix Inventory Additions (2026-12-13 Remediation Pass)

| Artifact / Module Added | Purpose | Verification Status |
|---|---|---|
| `npm test` (`tests/regression/*.test.ts`) | Node 24 native test runner with `tests/ts-register.mjs` & `tests/ts-loader.mjs` executing 3 automated regression suites (`12` tests: live HTTP security, CSV/date safety, financial engine) | **PASS (`12/12`)** |
| `lib/date-utils.ts` | Timezone-safe local date helpers (`toLocalIsoDate`, `addLocalDays`, `addLocalMonths`) eliminating UTC backward shifts and hardcoded dates (`DEF-12`) | **PASS (Unit + UI)** |
| `lib/csv-export.ts` | `Blob`-based RFC-4180 CSV exporter (`buildSafeCsv`, `downloadCsvFile`) preventing `#` fragment truncation & neutralizing `=`, `+`, `-`, `@` formula injection (`DEF-06`) | **PASS (Unit + Live File Verification)** |
| `supabase/migrations/20261212160000_harden_bucket_and_profiles_rls.sql` | Sets `storage.buckets.public = false` on `receipts` and enforces `WITH CHECK (auth.uid() = id)` on `profiles` UPDATE RLS (`DEF-05`) | **AUTHORED (`BLOCKED` from remote apply per safety rule)** |
| `app/api/payables/route.ts` (`PUT`, `DELETE`) & `app/api/loans/route.ts` (`PUT`, `DELETE`, `merged_into_borrower_id` filter) | Completes REST CRUD endpoints & excludes merged secondary borrowers from default `/api/loans` reads (`DEF-07`, `DEF-13`) | **PASS (`tsc`, `eslint`, `build`, `401` auth gate)** |

---

## 6. Round 2 Tooling & Component Audit Notes (`2026-12-13` Resolved)
- **ESLint Strict Warnings (`DEF-40` Fixed):** `npm run lint -- --max-warnings=0` now exits **`0`** (`0 errors, 0 warnings`) after removing dead imports/vars, switching UI `<img>` tags to `next/image`, fixing `useEffect` deps, and scoping font rules in `eslint.config.mjs`.
- **Orphaned Legacy Modal (`DEF-33` Fixed):** Removed dead `components/modals/day-ledger-modal.tsx` (`0` imports verified across repo).
- **New Pure Helpers & Regression Tests:** Added `lib/quick-add-parser.ts`, `lib/pdf-export.ts`, and `lib/privacy-mask.ts`, covered by `tests/regression/quick-add-parser.test.ts` (`npm test` -> `16/16` passing).
- **Tours Inventory Verified (`lib/tour-data.ts`):** Contains `10` tour configurations (`instant-view`, `overview`, `expenses`, `payables`, `lending`, `privacy`, `assets`, `help-support`, `release-notes`, `notes`).
- **Round 2 Scope Cutoff:** Earlier full Steps 4–6 multi-module sweeps were halted per user cutoff, with Demo `Log Out` and targeted fixes for `DEF-31`–`DEF-40` re-verified live.
