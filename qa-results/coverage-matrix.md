# QA Traceability & Coverage Matrix — Wealth Command (`v2.4.1`)

- **Owner Role:** QA Architect & Test Manager
- **Baseline Audit Date:** 2026-12-12
- **Post-Fix Verification Date:** 2026-12-13

---

## Module Coverage Summary

| Module / Suite | Verification Mode Executed | Scenarios Executed | Passed | Failed | Blocked / Not Run | Blocking / Notable Defects |
|---|---|---|---|---|---|---|
| Static Build & TypeScript (`tsc`, `build`, audio scan) | Automated CLI Execution | 4 | 3 | 1 (`eslint`) | 0 | `DEF-16` (`npm run lint`: `211` errors; source `eslint`: `77` errors) |
| REST API Routes (`app/api/*`) & Middleware (`proxy.ts`) | Live HTTP Requests (`28` checks) + SQL/Code Review | 28 | 22 | 6 | Multi-user live auth DB isolation (`BLOCKED`) | `DEF-07`, `DEF-08`, `DEF-09`, `DEF-10`, `DEF-13` |
| Auth Screens (`/login`, `/register`, `/forgot-password`, `/reset-password`, `/accept-invite`) | Live Playwright MCP + Form Negatives | 9 | 7 | 2 | Real live signup email delivery (`BLOCKED`) | `DEF-14` (`#` footer dead links, missing `autocomplete`) |
| Demo Mode & Session Isolation | Live Playwright MCP (`localStorage` + cookies) | 6 | 3 | 3 | Live multi-user Supabase auth swap (`BLOCKED`) | **`DEF-01` (P0 Demo->Real `wt_*` & `Header.handleSignOut` leak)** |
| Overview & Net Worth (`CommandStrip`, `KpiCarousel`, `DailyFlowKpi`, `CategoryAnalytics`, `ExpenseTable`, `PayablesLoansHub`) | Live Playwright MCP + `localStorage` reconciliation | 10 | 7 | 3 | `Import Statement` CSV parsing (`NOT RUN` after verifying FileChooser) | `DEF-11`, stale `Oct` demo dates, hardcoded `74.2%` liquidity |
| Instant View (`Today`, `Next 48h`, `This Week`, `7-Day Radar`, `Cash Pulse`) | Live Playwright MCP + Node `due-aggregator` audit | 7 | 4 | 3 | Timezone / midnight cron transition (`Partial` via Node `refDate`) | `DEF-07`, `DEF-12` |
| Expense Notebook & Day Ledger | Live Playwright MCP (Quick Add NLP, Day Ledger, Footer, Exports) | 9 | 5 | 4 | PDF Folio print dialog visual (`window.print()`) | `DEF-06`, `DEF-11`, `DEF-12`, `DEF-13` |
| Payables & Dues | Live Playwright MCP (`+ Add Bill`, `Settle Now` modal `dblclick`, Ledger -> Expense sync) | 6 | 4 | 2 | Recurring monthly scheduler (`NOT IMPLEMENTED`) | `DEF-05` / `DEF-07` (`settlePayable` guard), `DEF-13` (`Due within 7 Days` logic) |
| Loans & Interest Calculator (`Simple`, `Compound`, `Interest-Only`, `PDF`) | Live Playwright MCP + Independent Node math verification | 7 | 6 | 1 | `0` duration / negative calculator API parity | `DEF-10` (`0%` overridden in Loan Modal & API) |
| Borrower Dossier (`QA-WC-Aarav`), Advances, Merge & Unmerge | Live Playwright MCP (`Give Loan`, `Record Payment`, `Merge`, `Audit Trail`, `Unmerge`) | 11 | 7 | 4 | Supabase DB persistence across real user logout/login (`BLOCKED`) | **`DEF-02` (P1 Double Payment)**, **`DEF-04` (P1 `2.5x` Fake Collected)** |
| Repayments Ledger & Summary Breakdown (`ADV-...` Envelopes & Exports) | Live Playwright MCP + Export file inspection | 8 | 4 | 4 | Full `CombinedSettleModal` partial carry-forward E2E (`Covered in Node` + partial UI) | **`DEF-03` (P1 Decoupled Advance Totals)**, **`DEF-06` (P1 23-byte CSV)** |
| Total Assets & Holdings | Live Playwright MCP (Create, Valuation/Yield/Allocation check, Delete) | 5 | 4 | 1 | Edit Asset modal roundtrip (`Inspected only`) | `DEF-15` (No Delete confirmation) |
| Privacy Mode & PIN Vault | Live Playwright MCP (Locked defaults, Wrong PIN `00000`, Unlock `12345`, Chart aria check) | 5 | 4 | 1 | Custom PIN set via real account password (`BLOCKED`) | `DEF-14` (`3-char` PIN permitted) |
| Product Tours & User Guide + EN/TE Audio | Live Playwright MCP (`Instant View` EN/TE + Node 70-MP3 check) | 6 | 4 | 2 | Stepping through all other 8 tours individually (`Audited audio files on disk`) | `DEF-15` (`Notes & Memos` missing tour/FAQ; nested `<button>`) |
| Notes & Memos | Live Playwright MCP (`Columns`, `Rows`, `Auto-Feed`, Create `QA-WC-20261212-Note`) | 6 | 5 | 1 | Edit/Delete note button click (`Create` & search verified; `Header Sign Out` leak verified) | **`DEF-01`** (`wt_notes` leaked across Sign Out) |
| Help & Support, Release Notes (`v2.4.1`), Notifications, Global Search | Live Playwright MCP | 8 | 5 | 3 | Live support email delivery (`Client-only mock`) | `DEF-08`, `DEF-15` (`Escape` ignored on drawer; duplicate notif key error) |
| Theme (`html.dark`) & Responsive Viewports (`1440×900`, `390×844`, `320×568`) | Live Playwright MCP + `scrollWidth` evaluation | 4 | 4 | 0 | `768×1024` & `1280×800` separate viewports (`Not separately resized`), WCAG contrast axe-core scan (`NOT RUN`) | Visually dark mode toggled (`html.dark`), `overflowX: false` at `390` & `320` on Overview |
| Capacitor Native Mobile (`android/`, `ios/`) | Code & script presence check | 0 | 0 | 0 | **`BLOCKED`** (No Android Emulator / iOS Simulator available) | Untested Release Scope |
| Performance & Load (`100` / `1,000` / `10,000` records) | Provisional assessment | 0 | 0 | 0 | **`NOT RUN`** | Untested Release Scope |

---

## Post-Fix Verification Coverage Matrix (2026-12-13)

| Module / Suite | Verification Method | Result Summary | Open Defects / Blocked Scopes |
|---|---|---|---|
| Build & Static Gates (`tsc`, `eslint --quiet`, `next build`) | CLI after final edit (`task-20403`) | **`TSC=0`, `LINT=0`, `BUILD=0`** (17/17 routes) | None |
| Automated Regression Suite (`npm test`) | Node test runner (`tests/regression/*.test.ts`) | **`12/12 PASSED`** (`0 failed`, `0 skipped`, `4511ms`) | None |
| HTTP Security Headers, Routes & Callback | Live `curl` + `npm test` + `proxy.ts` | **`/release-notes` 200**, CSP/headers OK, `401` on all private routes, open redirect & OTP bypass blocked | Live multi-user Supabase DB isolation (`BLOCKED`) |
| Auth Screens & Demo Mode Isolation (`DEF-01`, `14`, `19`, `22`) | Live Playwright MCP + `localStorage` audit | Legal modals work, `390×844` demo button visible, `wt_demo_*` strict, `Log Out` leaves `[]` leaked keys | Live real email signup flow (`BLOCKED`) |
| Privacy Mode & Notifications (`DEF-14`, `15`, `22`) | Live Playwright MCP | `^\d{5}$` rejects `'abc'`, `e.g. 54321` placeholder, zero autocomplete warnings, `Escape` closes Notifications drawer | Real account password PIN change (`BLOCKED`) |
| Overview, Instant View, Expense Notebook, Day Ledger, Payables (`DEF-07`, `11`, `12`, `13`, `23`–`26`) | Live Playwright MCP | Clean `role="button"` ARIA tree, window-accurate `Instant View`, dynamic Payables urgency tags, exact `.50` currency & single settlement on double-click | Recurring payable cron (`NOT IMPLEMENTED`), `Import Statement` CSV upload roundtrip checked in unit test |
| Loans Calculator, Borrowers (`QA-WC-Aarav`), Repayments Ledger, Merge/Unmerge & CSV/PDF Exports (`DEF-02`–`04`, `06`, `10`, `21`, `27`–`30`) | Live Playwright MCP + File Read + `npm test` | `0%` rate preserved, `₹3,000` deducted once on `ADV-4189` (`ADV-802` untouched `₹5,000` / `₹833`), Dossier/Ledger/CSV (13 lines) reconciled, Merge/Unmerge & Audit Trail verified, `Oct..Jan (Proj)` dynamic | Storage bucket live authenticated upload against Supabase (`BLOCKED` per remote safety rule; fixed in `lib/supabase/storage.ts` & SQL migration `160000`) |
| Total Assets, Notes & Memos, User Guide, 9 Tours (`EN`/`తెలుగు`), Help & Support (`DEF-15`, `17`) | Live Playwright MCP + Viewports (`1440×900`, `390×844`, `320×568`) + Dark Mode | Asset confirm delete cleans notifications, Notes CRUD & Telugu tour verified (`0` console errors across `36` messages), `MobileNav` opens Assets, `overflowPx = 0` at `390×844` & `320×568` | Support ticket email dispatch (`Client-only local draft`), Native Android/iOS emulators (`BLOCKED`) |

---

## Round 2 Independent Audit Coverage Matrix (`2026-12-13` — Actual Execution Status)

| Scope / Step | Execution Status | Pass / Fail / Blocked Breakdown | Findings |
|---|---|---|---|
| **Static TypeScript & Regression Suite** (`tsc`, `npm test`) | **EXECUTED (`PASS`)** | `tsc --noEmit` (`0`), `npm test` (`16/16` passed across 4 suites, `0` failed, `0` skipped) | Re-verified in `task-21149` |
| **ESLint Strict Gate** (`npm run lint -- --max-warnings=0`) | **EXECUTED (`PASS`)** | Exited `0` (**`0` errors, `0` warnings**) | **`DEF-40` Fixed** |
| **Secrets, Env Health & API Auth Probes** | **EXECUTED (`PASS`)** | Client bundle (`0` secret hits), Supabase endpoints (`200`), Negative APIs (`401`/`405`) | Hardened APIs verified |
| **Auth Routes & Privacy Vault** | **EXECUTED (`PASS`)** | Auth UI + `/release-notes` (`PASS`), Global Search (`PASS`), **`NotificationsDrawer` Privacy Masking (`PASS`)** | **`DEF-31` Fixed** |
| **Overview, Peer Receivables, Day Ledger** | **EXECUTED (`PASS`)** | Peer Receivables (`4->3`, Loans isolated, `2 Dues Combined` `PASS`), **`DailyFlowKpi` `.50` (`PASS`)**, Dark Category contrast (`PASS`), Dead modal removed | **`DEF-32`, `DEF-33`, `DEF-34` Fixed** |
| **Expense Notebook (NLP, CRUD, CSV, PDF Folio)** | **EXECUTED (`PASS`)** | **`DEF-35` (Demo `supabaseHitsDuringDemo: []`), `DEF-36` (`"coffee only"` / `"-500"` rejected, confirm modal, PDF `1.62 MB`), & `DEF-39` (UUID/DB sync & 0-row skip)** all **FIXED & VERIFIED** | **`DEF-35`/`36`/`39` Fixed** |
| **Payables & Dues (CRUD, Filter, `dblclick` Settle)** | **EXECUTED (`PASS`)** | Edit, Date Filter, `dblclick` single expense, Delete Bill, CSV & **KPI `.50` paise precision (`₹11,811.50`)** verified live | **`DEF-37` Fixed** |
| **Loans Calculator, Borrowers (`Separate Member`), Repayments** | **EXECUTED (`PASS`)** | 3 Calc modes + PDF (`PASS`), Search trim (`PASS`), `Create Separate Member` (`PASS`), Envelope & PDF (`PASS`), **`13% Recovery` aligned (`PASS`)** | **`DEF-38` Fixed** |
| **Step 4 (`Notes` CRUD/Persist, `Mark all read`, `Help`, All Tours)** | **SKIPPED / INCOMPLETE** | Stopped before completion per user directive (`"run only 7th step"`); `QA-WC-Sep1 Pinned Loan Note` verified visible in `Notes & Memos` | Unverified end-to-end in Round 2 |
| **Step 5 (Full Dark Mode, `1280`/`768` Viewports, A11y)** | **SKIPPED** | Skipped per user cutoff at Step 7 (`CategoryAnalytics` `#334155` checked earlier in Step 2) | **`DEF-32`** logged; remaining viewports unverified |
| **Step 6 (100-Row Benchmark, Logout Cleanup, `next build`)** | **SKIPPED** | Skipped per user cutoff at Step 7 | Unverified in Round 2 |
| **Remote 2-User Supabase RLS/Storage & Capacitor Native** | **BLOCKED** | Not run (requires staging DB migration verification, multi-user test accounts, Android/iOS runtimes) | Release Go-Live Prerequisite |
