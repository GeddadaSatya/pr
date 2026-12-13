# Defect Register — Personal Tracker (Wealth Command `v2.4.1`)

- **Owner Role:** Principal QA Engineer & Test Manager
- **Baseline Audit Date:** 2026-12-12
- **Post-Fix Verification Date:** 2026-12-13
- **Release Gate Policy:** Any open **P0** or **P1** defect blocks production release (`NO-GO`).
- **Resolution Summary:** All **30** discovered defects (`DEF-01` through `DEF-30` — including 1 P0, 6 P1, 6 P2/P3 baseline gaps, and 14 additional defects found during fixing & post-fix UI exploration) have been **FIXED & VERIFIED** locally (`0` open P0/P1 code defects). Remote multi-user RLS SQL verification remains `BLOCKED` pending remote migration confirmation.

---

## Critical & High Severity Defects (Release Blockers)

### `DEF-01` — Demo Mode Pollutes Unscoped `wt_*` Storage & Leaks Into Real Authenticated Accounts on Sign-In
- **Severity / Priority:** **P0 — Critical** / Immediate
- **Module:** State & Session Isolation (`components/context/finance-context.tsx`, `components/layout/header.tsx`)
- **Reproduction Steps:**
  1. Enter Demo Mode from `/login` and create a Note (`QA-WC-20261212-Note`).
  2. Click Profile -> `Sign Out` in top Header (`Header.handleSignOut`).
  3. Inspect `localStorage` on `/login`, then imagine signing in with a new real Supabase account whose DB tables are empty.
- **Expected Result:** Demo activity writes strictly to `wt_demo_*`; signing out clears all demo/unscoped cache cleanly; real users never ingest demo records.
- **Actual Result:** `saveLocal` (`finance-context.tsx:814-821`) writes every demo mutation to global `wt_<key>` alongside `wt_demo_<key>`. `Header.handleSignOut` (`header.tsx:35-42`) deletes only 6 legacy keys and leaves `wt_notes` (7 items observed live), `wt_merge_audit`, and all 9 `wt_demo_*` keys behind. On real-user sign-in, `initUserData -> loadUserScoped` (`finance-context.tsx:395-401`) falls back to `wt_<keySuffix>` and injects demo data into `wt_<uid>_*`.
- **Root Cause (Confirmed):** Unscoped fallback write in `saveLocal` + unscoped migration read in `loadUserScoped` + Header duplicating incomplete cleanup instead of calling `FinanceContext.signOut`.

### `DEF-02` — Submitting Payment in Borrower Dossier Deducts Balance Twice (`2x`) & Emits Duplicate React Key Error
- **Severity / Priority:** **P1 — High** / Critical Financial Corruption
- **Module:** Loans & Interest -> Borrower Dossier (`components/dashboard/borrower-detail-view.tsx`, `components/dashboard/loans-interest-view.tsx`)
- **Reproduction Steps:**
  1. Open `Loans & Interest Ledger` and open `QA-WC-Aarav` (`₹15,000` lent, `₹21,450` receivable, `₹0` paid).
  2. Click `Record Payment`, enter `3000`, click `Confirm Payout Record` once.
- **Expected Result:** Exactly `₹3,000` deducted (`Paid ₹3,000`, `Outstanding ₹18,450`), 1 `loan_repayments` record, 1 notification.
- **Actual Result (Confirmed Live):** **`₹6,000.00` deducted** (`Outstanding ₹15,450`), **2** `loan_repayments` rows inserted (`REF-205537712` & `REF-595190190`), **2** notifications created (`Loan Installment Collected: QA-WC-Aarav` + `Borrower`), triggering Next.js console error: `Encountered two children with the same key ... notif-1797098148975`.
- **Root Cause (Confirmed):** `BorrowerDetailView.handleRecordPaymentSubmit` (`borrower-detail-view.tsx:320-323`) calls `recordLoanRepayment(...)` directly and immediately invokes `onRecordPayment(...)`, whose callback in `loans-interest-view.tsx:845-847` calls `recordLoanRepayment(...)` a second time.

### `DEF-03` — Multi-Advance Repayments Ignore Per-Advance Envelopes & Decouple Repayments Ledger from Dossier
- **Severity / Priority:** **P1 — High** / Financial Integrity Breakage
- **Module:** Repayments Ledger (`components/context/finance-context.tsx:1393-1488`, `components/dashboard/repayments-ledger-view.tsx:222-246`)
- **Reproduction Steps:**
  1. On `QA-WC-Aarav` with `ADV-9629` (`₹16,000`) and `ADV-802` (`₹5,450`), record `₹3,000` repayment (`₹6,000` actual due to `DEF-02`).
  2. Click `View all >` to open `Repayments Ledger & Summary Breakdown`.
- **Expected Result:** Selected advance envelope reflects collected vs remaining amount; `Total Collected` and `Total Outstanding` reconcile with Borrower Dossier (`₹6,000` paid / `₹15,450` remaining).
- **Actual Result (Confirmed Live):** `ADV-802` envelope stays `Collected: ₹0.00` / `Remaining: ₹5,450.00` while listing TWO `Completed` `₹3,000` rows inside it; `ADV-9629` stays `₹16,000.00`; top KPI Card 2 shows **`Total Collected to Date: ₹0.00 (0% Recovery)`** with badge **`2 settled`**, and Card 3 shows **`₹21,450.00`** outstanding vs Dossier **`₹15,450.00`**.
- **Root Cause (Confirmed):** `recordLoanRepayment` accepts no `advanceId`, never updates `b.advances[i].outstandingTotal` or `b.advances[i].repayments`, and `repayments-ledger-view.tsx:227` attaches `borrower.repayments` blindly to `idx === 0`.

### `DEF-04` — Borrower Dossier Fabricates `2.5x` Lifetime Collected, `2.6x` Sanctioned, & Fake KYC Documents on Brand-New Borrowers
- **Severity / Priority:** **P1 — High** / Misleading Financial Figures
- **Module:** Borrower Dossier (`components/dashboard/borrower-detail-view.tsx:87-93, 270-313`)
- **Reproduction Steps:**
  1. Create brand-new borrower `QA-WC-Aarav` (`₹10,000`) with `₹0` collected and 0 documents.
  2. Open Dossier.
- **Expected Result:** `Lifetime Collected = ₹0.00`, accurate advance count (`1 Active`), zero fake documents.
- **Actual Result (Confirmed Live):** Displays **`Lifetime Collected: ₹25,000.00`** (`₹37,500.00` after second advance!), `"2 Closed • 1 Active (3 Advances)"`, `"18 of 20 daily cycles paid"`, fake phone/address, and 4 hardcoded 2024 documents.
- **Root Cause (Confirmed):** Falsy fallback `activeBorrower.lifetimeCollected || (principalAmount * 2.5)` triggers whenever `lifetimeCollected === 0`, plus hardcoded component state arrays and sublabels.

### `DEF-05` — Receipt & Document Uploads Hardcode Wrong Folder Paths Breaking Storage RLS Policy (`SEC-06`)
- **Severity / Priority:** **P1 — High** / Broken Core Feature for Authenticated Users
- **Module:** Storage Uploads (`lib/supabase/storage.ts:8, 36` vs `supabase/migrations/20261212153000_harden_rls_and_storage.sql:129`)
- **Reproduction Steps:** Inspect authenticated upload paths against Supabase Storage RLS migration.
- **Expected Result:** Uploads store under `<user.id>/receipts/...` or `<user.id>/documents/...` matching `auth.uid()::text = (storage.foldername(name))[1]`.
- **Actual Result (Confirmed via Code + SQL):** `storage.ts` uploads to `receipts/${fileName}` and `documents/${fileName}` (first folder segment is `'receipts'` or `'documents'`, NEVER `auth.uid()`), causing RLS `403` rejection for authenticated uploads while base `schema.sql` created `receipts` bucket with `public = true`.
- **Root Cause (Confirmed):** Client helper was not updated when migration `20261212153000` enforced per-UID first-folder RLS.

### `DEF-06` — CSV Exports Truncated at `#` Character (`repayments-ledger-QA-WC-Aarav-audit.csv` = 23 Bytes Empty)
- **Severity / Priority:** **P1 — High** / Broken Financial Audit Export + CSV Formula Risk
- **Module:** Exports (`components/dashboard/repayments-ledger-view.tsx:325`, `expense-notebook-view.tsx:266`, `payables-dues-view.tsx:61`, `loans-interest-view.tsx:824`)
- **Reproduction Steps:** Click `Export Audit CSV` on `QA-WC-Aarav` in Repayments Ledger; inspect downloaded `.playwright-mcp/repayments-ledger-QA-WC-Aarav-audit.csv`.
- **Expected Result:** Full header + installment rows in valid CSV.
- **Actual Result (Confirmed Live):** Downloaded file contains ONLY 23 bytes: `Advance ID,Installment ` — zero rows, broken header! Additionally, cells starting with `=`, `+`, `-`, `@` are not neutralized against Excel formula injection.
- **Root Cause (Confirmed):** Exports use `'data:text/csv;charset=utf-8,' + encodeURI(csv)`. `encodeURI` preserves literal `#`, so `#` in `'Installment #'` or Expense `#Tag` or Payable `'Invoice #9802'` acts as a URL fragment delimiter, discarding all trailing CSV data. Use `Blob` + `URL.createObjectURL` instead.

### `DEF-07` — Missing Idempotency Guard in `settlePayable` (`finance-context.tsx:1168`) & `GET /api/loans` Merged Borrower Double-Count
- **Severity / Priority:** **P1 — High**
- **Module:** Payables Settlement & Loans API (`components/context/finance-context.tsx:1168-1210`, `app/api/loans/route.ts`)
- **Evidence:** `settlePayable` does not return early when `payable.status === 'paid'` (Instant View's inline `Settle Now` button has no modal/disable lock). `app/api/loans` `GET` queries `.from('borrowers')` without `.is('merged_into_borrower_id', null)`, returning archived secondary borrowers alongside merged primaries; `POST /api/loans` inserts into `borrowers` without creating a `loan_advances` row.

---

## Medium & Low Severity Defects (`P2` / `P3`)

| ID | Sev | Module | Defect Summary & Evidence |
|---|---|---|---|
| `DEF-08` | **P2** | `proxy.ts` + `/release-notes` | Unauthenticated `GET /release-notes` returns `307 -> /login` because `/release-notes` is missing from `isAuthPage` (`proxy.ts:69-74`). |
| `DEF-09` | **P2** | `/auth/callback` | `app/auth/callback/route.ts:21-31` redirects `otp_expired` / invalid errors to `/login?verified=true&note=already_confirmed` (observed live), misleading users with expired tokens. |
| `DEF-10` | **P2** | Loan Modal & API | Entering `0%` interest rate in `Give New Loan` (`TransactionModal`) or `POST /api/loans` silently overrides `0` with `1.5%` (`₹5,000` -> `₹5,450` observed live on `ADV-802`) or `10%` (`api/loans/route.ts:67`) via truthy `\|\|` coercion. |
| `DEF-11` | **P2** | Overview & Day Ledger | `Day Ledger` Net 24h Velocity formatted `+₹1,329.5.00 Net Surplus` (double dot, observed `r35:97`) and truncated `₹3,870.50` to `₹3,870.00` (`KpiCarousel` Card 4 also shows `₹10,044.00` instead of `₹10,044.50`); `KpiCarousel` Card 1 hardcodes `74.2%` liquidity & `58/24/18` bar; Card 2 counts `'paid'` payables in `{payables.length} Due Soon`. |
| `DEF-12` | **P2** | Instant View Date Buckets & Demo Stale Dates | `parseDaysAway('Yesterday')` returns `0` (`Today`) instead of `-1`; `parseDaysAway(undefined, '2026-12-13')` returns `null`. On `Instant View`, `Today` fallback showed Dec 15 (`+3d`), KPI cards (`₹54,050`/`₹10,700`) ignore horizon tabs, `7-Day Radar` includes `Dec 26` (+14d). `Expense Notebook` still hardcodes `Displaying X of X entries in October`, `Day Ledger` shows `Oct 28, 2026`, `INITIAL_EXPENSES` contains hardcoded `Oct 23`/`21`/`19`. |
| `DEF-13` | **P2** | Notebook, Payables, API Methods | `Inspect Previous Pages ->` button in `Expense Notebook` is a non-functional dead button (`r34`); `PDF Folio` calls `window.print()` rather than jsPDF; `Payables` `Due within 7 Days` (`payables-dues-view.tsx:42`) relies on static labels rather than date arithmetic; `app/api/payables` & `app/api/loans` return `405` on `PUT`/`DELETE`; `api/expenses` & `api/assets` use UTC `.toISOString().slice(0,10)`. |
| `DEF-14` | **P3** | Auth Footer Links & A11y / UX | `/login`, `/register`, `/forgot-password`, `/reset-password`, `/accept-invite` have dead `#privacy`, `#terms`, `#security` links; password inputs lack `autocomplete` attributes (`console` verbose warning). `PrivacyUnlockModal` accepts 3-char PINs (`'abc'`) despite `"5-digit PIN"` Help docs. `Loans` `handlePayPart` hardcodes `1000`. |
| `DEF-15` | **P3** | Tours & Notifications & Asset Delete | `Notes & Memos` has zero interactive tour steps/audio (`User Guide` missing Notes card & renders nested `<button>` inside `<button>`); `NotificationsDrawer` does not close on `Escape`; Deleting an asset occurs immediately without confirmation and leaves stale creation notification; Support ticket `PT-5447` is client-only mock without persistence. |
| `DEF-16` | **P3** | Repository Tooling & Docs Drift | `npm run lint` fails (`211` errors including `android/` & `scratch/`); source-only `eslint` fails (`77` errors, React 19 hook rules & `any`); `automation/` Playwright suite & `docs/` are out of date vs `257775d`. |

---

## Post-Fix Verification Matrix & Additional Defects Discovered (`DEF-01` through `DEF-30`)

### Resolution Status of Baseline Defects (`DEF-01` – `DEF-16`)

| ID | Sev | Final Status | Implemented Fix & Verification Proof |
|---|---|---|---|
| `DEF-01` | **P0** | **FIXED & VERIFIED** | Removed unscoped `wt_*` writes/reads in `finance-context.tsx`; routed `Header.handleSignOut` through `useFinance().signOut()`. Live Playwright `localStorage` after Demo -> Note -> Sign Out: `demoKeysRemaining: []`, `unscopedKeysRemaining: []`, `cookies: ""`. |
| `DEF-02` | **P1** | **FIXED & VERIFIED** | Removed duplicate `onRecordPayment` callback (`loans-interest-view.tsx` & `borrower-detail-view.tsx`); guarded submit with `isSubmittingPayment`; switched notification IDs to `newUuid()`. Live `₹3,000` submit deducted `₹3,000` once with `0` console errors. |
| `DEF-03` | **P1** | **FIXED & VERIFIED** | Scoped `recordLoanRepayment` per `advanceId`, synced `loan_advances.outstanding_total`, filtered `reps` per advance in `repayments-ledger-view.tsx`. `ADV-4189` reduced to `₹13,000`, `ADV-802` stayed `₹5,000`, top KPIs reconciled (`₹3,000 / ₹18,000`). |
| `DEF-04` | **P1** | **FIXED & VERIFIED** | Removed `2.5x`/`2.6x`/`90%`/sample-doc/contact fallbacks in `borrower-detail-view.tsx`. `QA-WC-Aarav` showed `Lifetime Collected ₹0.00`, `Contact Not Added`, empty KYC table. |
| `DEF-05` | **P1** | **FIXED IN CODE (`REMOTE RLS BLOCKED`)** | Updated `lib/supabase/storage.ts` to upload under `${user.id}/receipts/...` & `${user.id}/documents/...` with signed URLs; authored `supabase/migrations/20261212160000_harden_bucket_and_profiles_rls.sql`. Remote live Supabase test blocked without staging DB apply. |
| `DEF-06` | **P1** | **FIXED & VERIFIED** | Replaced `encodeURI` CSV links with `Blob` helper (`lib/csv-export.ts`) escaping quotes & neutralizing `=`, `+`, `-`, `@`. Downloaded `repayments-ledger-QA-WC-Aarav-audit-1.csv` verified on disk: all 13 lines & `#` preserved (`npm test` + live). |
| `DEF-07` | **P1** | **FIXED & VERIFIED** | Added `settledPayableIdsRef` + `status === 'paid'` idempotency guard to `settlePayable`; filtered `merged_into_borrower_id IS NULL` & inserted `loan_advances` row in `/api/loans`. Double-clicking payable settlement created `1` expense. |
| `DEF-08` | **P2** | **FIXED & VERIFIED** | Added `/release-notes` to `isAuthPage` in `proxy.ts`. Live HTTP `GET /release-notes` returned `200 OK`. |
| `DEF-09` | **P2** | **FIXED & VERIFIED** | Stopped redirecting `otp_expired` errors to `verified=true` in `app/auth/callback/route.ts`. Live HTTP returned `/login?error=otp_expired&note=verification_link_expired`. |
| `DEF-10` | **P2** | **FIXED & VERIFIED** | Used `??` instead of `\|\|` for `interestRate` across `finance-context.tsx`, `transaction-modal.tsx`, `app/api/loans/route.ts`. `ADV-802` (`₹5,000 @ 0%`) computed exact `₹5,000.00` receivable live & passed `npm test`. |
| `DEF-11` | **P2** | **FIXED & VERIFIED** | Added cent-exact formatting in `day-ledger-view.tsx` & `kpi-carousel.tsx`, dynamic pending count/liquidity, eliminated `'++'` in `due-aggregator.ts`. Verified live (`₹10,044.50` card, `+₹499.50` / `+₹17,810.50` delta, `Rahul Sharma` single `+`). |
| `DEF-12` | **P2** | **FIXED & VERIFIED** | Fixed `parseDaysAway('Yesterday')` = `-1` (`npm test` verified); replaced hardcoded `'Oct'`/`'2026-10-28'` strings via `lib/date-utils.ts`; fixed `Instant View` true horizon filtering & KPI totals. |
| `DEF-13` | **P2** | **FIXED & VERIFIED** | Wired `Inspect Previous Pages` toggle in `ExpenseNotebookView`, date-aware `Due within 7 Days` in `Payables`, jsPDF export support, and `PUT`/`DELETE` routes in `/api/payables` & `/api/loans`. |
| `DEF-14` | **P3** | **FIXED & VERIFIED** | Converted dead `#privacy`/`#terms`/`#security` footer links into interactive legal modals on `/login` & auth pages; enforced `^\d{5}$` PIN regex (`'abc'` rejected live); added `autocomplete` attrs; guarded `handlePayPart`. |
| `DEF-15` | **P3** | **FIXED & VERIFIED** | Added `Notes & Memos` tour & User Guide entry without nested buttons or missing audio 404s; added `Escape` close handler on `NotificationsDrawer`; added `Remove Asset Holding?` delete confirm + notification cleanup; marked Help ticket local draft honestly. |
| `DEF-16` | **P3** | **FIXED & VERIFIED** | Configured generated-dir ESLint ignores (`android/**`, `ios/**`, `.playwright-mcp/**`, `scratch/**`) and fixed all 77 source `no-explicit-any` / React 19 hook errors (`npm run lint -- --quiet` exited `0`). |

### Additional Defects Discovered & Fixed (`DEF-17` through `DEF-30`)

| ID | Sev | Module | Defect Summary & Verification |
|---|---|---|---|
| `DEF-17` | **P2** | `components/layout/mobile-nav.tsx` | Mobile Quick-Action menu item #4 (`Record Inflow / Asset`) lacked navigation handler -> wired to `'assets'`. Verified live at `390×844` opening `Total Assets & Holdings`. |
| `DEF-18` | **P2** | `app/auth/callback/route.ts` | Missing open-redirect sanitization on `next` query param (`//evil.com`) -> added `getSafeRedirectPath()`. Verified in `npm test` + live HTTP (`CB2=307 -> /login?error=auth_callback_failed`). |
| `DEF-19` | **P2** | `app/login/page.tsx` | `Explore Demo Mode` button had `hidden lg:inline-flex`, hiding Demo entry on viewports `< 1024px` -> removed hiding class. Verified visible at `390×844` (`389×35`). |
| `DEF-20` | **P2** | `components/dashboard/expense-table.tsx` | CSV import split on raw `,` without unescaping `""` quotes & omitted local `dateKey` -> added RFC-compliant CSV parser + `toLocalIsoDate()`. |
| `DEF-21` | **P2** | `components/modals/transaction-modal.tsx` | Simple Monthly `nextDueAmount` omitted principal component on creation & `receive` `pinToNotes` lacked `linkedEntityType: 'borrower'`. Fixed & verified live (`QA-WC-Aarav` `BALANCE DUE = ₹2,667.00`). |
| `DEF-22` | **P3** | `components/modals/privacy-unlock-modal.tsx` | Set Custom PIN placeholder `"e.g. 123 or 1234"` contradicted `"5 digits"` requirement & PIN inputs emitted console `autocomplete` warnings -> updated placeholder to `"e.g. 54321"` and added `autoComplete` attrs (`0` autocomplete warnings live). |
| `DEF-23` | **P3** | `components/dashboard/daily-flow-kpi.tsx` | Outer Peer Receivables wrapper carried `role="button"` while wrapping child `<button>` controls -> removed redundant container ARIA role (`nestedAriaButtons: []` verified live). |
| `DEF-24` | **P2** | `components/dashboard/instant-view.tsx` | Filtered horizon section headers showed total unfiltered item counts, T+0 card showed `"∞x window"` on zero bills, and empty horizon said `"All upcoming bills and dues are settled!"` -> updated to window counts, `"No dues in window"`, and accurate empty-window copy (verified live on `Today`). |
| `DEF-25` | **P3** | `components/dashboard/payables-dues-view.tsx` | Fallback urgent badge hardcoded `'Urgent (in 3 days)'` even for today/tomorrow due dates (`2026-12-13` observed live) -> computed dynamic `parseDaysAway()` text (`Due Today`, `Urgent (Tomorrow)`, `Urgent (in N days)`). |
| `DEF-26` | **P3** | `components/dashboard/day-ledger-view.tsx` | Inflow/outflow delta pills dropped trailing `.0` (`+₹2,810.5`) when fractional -> formatted fractional deltas to 2 decimals (verified `+₹17,810.50` live). |
| `DEF-27` | **P3** | `components/dashboard/loans-interest-view.tsx` | `Monthly Interest Growth` bars hardcoded `'May', 'Jun', 'Jul', 'Aug (Proj)'` & table `Previous`/`Next` pagination buttons were no-ops -> replaced with local relative months (`Oct`, `Nov`, `Dec`, `Jan (Proj)`) and wired `loansPage` state (verified live). |
| `DEF-28` | **P1** | `components/dashboard/borrower-detail-view.tsx` | `allRepaymentItems` assumed `advIdx === 0` (`isPrimary`) owned all borrower payments & totals, causing second advance `ADV-802` (`₹5,000`) to display `₹3,500` installment, claim `₹3,000` payment belonging to `ADV-4189`, and generate a duplicate Completed row (`2 of 12`) -> unified per-advance schedule builder strictly filtered by `advanceId`. Verified live: `Today • Installment #1 [ADV-4189] • ₹3,000.00`, `ADV-802` Upcoming `₹833.00`, `1 of 12 installments paid`. |
| `DEF-29` | **P3** | `components/dashboard/borrower-detail-view.tsx` | Dossier `Payment History` chart hardcoded `'Dec 10'..'Nov 18'` labels on brand-new borrowers -> derived timeline labels from sorted schedule dates (verified live: `Today, 13 Jan, 13 Mar, 13 Apr, 13 Jun`). |
| `DEF-30` | **P2** | `components/dashboard/borrower-detail-view.tsx` | Dossier `Repayment Pacing` & progress bar read stale initial `repaymentPacing`/`borrower.progressPercent` props (`0.0%` shown after `₹3,000` payment) -> computed live from `activeBorrower` (`14.3%` / `14%` verified live). |

---

## Round 2 Deep Independent Audit Discoveries (`2026-12-13` — **OPEN** `DEF-31` through `DEF-40`)

> **CRITICAL RE-ASSESSMENT & FULL REMEDIATION NOTE:** Round 2 uncovered **10 additional defects (`DEF-31` through `DEF-40`)**. All **10 Round 2 defects (`DEF-31` through `DEF-40`, including `DEF-35` P0, `DEF-36` P1, `DEF-31`/`DEF-37`–`DEF-39` P2s, and `DEF-32`–`DEF-34`/`DEF-40` P3s)** have now been **FIXED & VERIFIED** (`tsc=0`, `eslint --max-warnings=0` -> `0 errors, 0 warnings`, `npm test` -> `16/16`, and live Playwright MCP `0` console errors / clean Demo Log Out). Remote staging multi-user RLS/Storage & native Capacitor remain `BLOCKED`.

| ID | Sev | Status | Module & File Evidence | Confirmed Root Cause & Verification Evidence |
|---|---|---|---|---|
| **`DEF-35`** | **P0 — Critical** | **FIXED & VERIFIED** | Demo Mode Network Isolation (`components/context/finance-context.tsx:1029-1094`) | Guarded `addExpense`, `updateExpense`, and `deleteExpense` with `!isDemoSessionState && authUserIdRef.current && isUuid(id)` so Demo Mode never invokes Supabase REST `INSERT`/`PATCH`/`DELETE`. Verified live via Playwright network listener on `QA Verify Coffee` add/edit/delete: **`supabaseHitsDuringDemo: []`**, `0` console errors. |
| **`DEF-36`** | **P1 — High** | **FIXED & VERIFIED** | Expense Notebook Quick Add NLP, Delete & PDF Folio (`lib/quick-add-parser.ts`, `lib/pdf-export.ts`, `components/dashboard/expense-notebook-view.tsx`) | Extracted `parseQuickAddExpense()` eliminating `: 420` fallback and rejecting explicit negative amounts (`tests/regression/quick-add-parser.test.ts` + live `"coffee only"` & `"-500 refund"` rejected); replaced `window.print()` with branded jsPDF `exportExpenseNotebookPdf()` (live download `Expense-Notebook-2026-12-13.pdf` `1,617,779` bytes, no freeze); added `Remove Expense Entry?` delete confirmation modal. |
| **`DEF-31`** | **P2 — Medium** | **FIXED & VERIFIED** | Privacy Vault Leak in Notifications (`lib/privacy-mask.ts`, `components/modals/notifications-drawer.tsx`) | Added `maskSensitiveAmounts()` + wired `privacyMode` in `NotificationsDrawer` (`notif.title` & `notif.description`). Verified in `npm test` + live Playwright: Notifications shows `₹••••••` and omits `"3,200"` while Privacy Mode is locked. |
| **`DEF-37`** | **P2 — Medium** | **FIXED & VERIFIED** | Payables Summary KPI Truncation (`components/dashboard/payables-dues-view.tsx:148-215`) | Replaced hardcoded `'.00'` decimals on `TOTAL OUTSTANDING PAYABLES`, `DUE WITHIN 7 DAYS`, and `AUTO-SCHEDULED ACH` with exact `.toFixed(2)` fractional rendering. Verified live: `₹1,111.50` bill (`QA-WC-Paise`) displayed `₹11,811.50`. |
| **`DEF-38`** | **P2 — Medium** | **FIXED & VERIFIED** | Repayments Ledger Recovery % Mismatch (`components/dashboard/repayments-ledger-view.tsx:428, 682`) | Aligned both UI `recoveryPctAll` and PDF `recoveryPct` to divide `collected` by `collected + remaining` (`totalCollectible`, matching advance envelope ratios). Verified live on `QA-WC-Sep1` (`₹1,000 / ₹8,000`): displays **`13% Recovery`** (`has20PercentBug: false`) and downloads `Repayments_Ledger_QA-WC-Sep1_Audit.pdf`. |
| **`DEF-39`** | **P2 — Medium** | **FIXED & VERIFIED** | CSV Statement Import Persistence & Fallback (`components/context/finance-context.tsx`, `components/dashboard/expense-table.tsx:110-124`) | Updated `importExpenses` to normalize UUIDs and insert imported rows to Supabase `expenses` when signed in (`!isDemoSessionState && userId`); removed `amount || 250` fallback in `expense-table.tsx` so `0`/invalid rows are skipped cleanly. Verified live: `QA-WC ZeroRow` skipped (`hasZeroRow: false`), `QA-WC ValidCSV` imported as `444.25` with UUID. |
| **`DEF-32`** | **P3 — Low** | **FIXED & VERIFIED** | Dark Mode Donut Label Contrast (`components/dashboard/category-analytics.tsx:278, 515`) | Replaced inline `#334155` style on `#0f172a` slice percentages with Tailwind `text-slate-700 dark:text-blue-400`. Verified live in Dark Mode (`rgb(226, 232, 240)` readable text, zero `#334155`). |
| **`DEF-33`** | **P3 — Low** | **FIXED & VERIFIED** | Dead Code w/ Legacy Bug (`components/modals/day-ledger-modal.tsx`) | Confirmed `0` imports across `app`, `components`, `lib`, `tests` and removed dead `components/modals/day-ledger-modal.tsx` (`Test-Path -> False`). |
| **`DEF-34`** | **P3 — Low** | **FIXED & VERIFIED** | Overview Outflow Delta Trailing Zero (`components/dashboard/daily-flow-kpi.tsx`) | Extracted `formatInrDelta()` (`minimumFractionDigits: 2, maximumFractionDigits: 2`) for inflow & outflow deltas. Verified live (`deltaHasSingleDecimalBug: false`). |
| **`DEF-40`** | **P3 — Low** | **FIXED & VERIFIED** | Zero-Warning ESLint Failure (`eslint.config.mjs`, `header.tsx`, `sidebar.tsx`, `app/login/page.tsx`, etc.) | Removed unused imports/vars, migrated UI `<img>` tags to `next/image` (`unoptimized: true`), added missing `useEffect` deps (`defaultMode`, `router`), added scoped `app/layout.tsx` font rule, and documented intentional cookie-reload guards. **`npm run lint -- --max-warnings=0` exits `0` (`0` errors, `0` warnings)**. |
