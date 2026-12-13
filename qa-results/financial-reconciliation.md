# Financial Reconciliation & Calculation Audit — Wealth Command (`v2.4.1`)

- **Owner Role:** Principal QA / Financial Systems Auditor
- **Baseline Audit Date:** 2026-12-12
- **Post-Fix Verification Date:** 2026-12-13
- **Reference Dates Tested:** `2026-12-12` (Baseline) & `2026-12-13` (Post-Fix Live Local Time)
- **Verification Scope:** Independent Node computation (`lib/due-aggregator.ts`) + **Live Browser Execution** across Loan Calculator, Borrower Dossier (`QA-WC-Aarav`, `QA-WC-Bela`), Repayments Ledger, Payables, Expenses, Day Ledger, and Assets.

---

## 1. Loan Calculator Formulas (`P = ₹10,000`, `r = 10% / month`, `m = 6 months`)

| Calculation Mode | Documented Formula | Independent Expected Output | App UI & Live Browser Output (`r42`–`r46`) | PDF Table Output | Status |
|---|---|---|---|---|---|
| **Simple Monthly** | `I = P * r * m`, `Total = P + I`, `Inst 1..5 = round(Total/m)`, `Inst 6 = Total - 5*Inst` | `Monthly = ₹1,000`, `Total Int = ₹6,000`, `Gross = ₹16,000`, Payout `₹2,667` / `₹2,665` final | UI matched exact figures (`r42`): `₹1,000` / `+₹6,000` / `₹16,000` (`60.0%` yield) | Matches expected payouts & closing balance (`Simple_Interest_Schedule_...pdf`) | **PASS** |
| **Compound Monthly** | `Gross = P * (1 + r)^m`, `Month_i = Opening_i * (1 + r)` | Month 6 Int: `₹1,610.51`, `Total Int = ₹7,715.61`, `Gross = ₹17,715.61`, `Avg = ₹1,285.94/mo` | UI matched exact figures (`r43`): `₹1,610.51`, `+₹7,715.61`, `₹17,715.61` (`77.2%` yield) | Verified column growth (`Base` + `Compound Interest`) | **PASS** |
| **Interest-Only** | `Month 1..5 = P * r`, `Month 6 = P * r + P` | Months 1–5: `₹1,000` (`Monthly Interest`), Month 6: `₹11,000`, `Total = ₹16,000` | UI table matched (`r45`): Months 1–5 `₹1,000.00 / Monthly Interest`, Final `₹11,000` | Downloaded `Interest-Only-Interest-Schedule-Rs10000-6M.pdf` (`1,610,283` bytes) | **PASS** |

- **API & Modal Zero-Rate Defect (`DEF-10`):** Entering `0%` rate in `Give New Loan` silently defaulted Advance B (`₹5,000`, `6M`) to **`1.5%/mo` (`₹5,450.00`)** live (`r54`), and `POST /api/loans` (`route.ts:67`) coerces `0%` to **`10.0%`**.

---

## 2. Date Bucketing & Combined Due Aggregator (`lib/due-aggregator.ts`, Executed via Node)

| Test Case / Input | Expected Value | Observed Value | Status |
|---|---|---|---|
| `parseDaysAway('Today', undefined, 2026-12-12)` | `0` | `0` | **PASS** |
| `parseDaysAway('Tomorrow', undefined, 2026-12-12)` | `1` | `1` | **PASS** |
| `parseDaysAway('Yesterday', undefined, 2026-12-12)` | **`-1` (Overdue)** | **`0` (Classified as Today!)** | **FAIL (`DEF-12`)** |
| `parseDaysAway('Dec 15, 2026')` / `'Dec 19, 2026'` / `'Dec 11, 2026'` | `3` / `7` / `-1` | `3` / `7` / `-1` | **PASS** |
| `parseDaysAway(undefined, '2026-12-13', 2026-12-12)` | `1` (fallback to ISO) | **`null`** | **FAIL (`DEF-12`)** |
| `computeBorrowerCombinedDue(b1)` (`overdue=5334, due=2667, cf=500`) | `combinedDueNow = 8501`, clean text | `8501`, **label has `+ +₹500 carried forward`** | **MINOR FAIL** |
| `computeBorrowerCombinedDue(bPaid)` (`status='paid', overdue=1000`) | `0` (paid excluded) | `1000` (paid NOT excluded) | **FAIL** |
| `calculatePartialCarryForward(5000, 3000)` / `(5000, 6500)` | `+2000` / `-1500` extra credit | Exact match | **PASS** |

---

## 3. Live Multi-Module Financial Reconciliation Failures Observed in Browser

| Scenario Executed Live | Expected State / Balance | Observed State / Balance (Screenshots/Snapshots + `localStorage`) | Defect ID |
|---|---|---|---|
| New Borrower `QA-WC-Aarav` (`₹10,000`, `10%`, `6M`, `₹0` paid) -> Dossier KPI | `Lifetime Collected = ₹0.00`, `1 Active Advance` | **`Lifetime Collected = ₹25,000.00`** (`₹37,500.00` after `₹5,000` Adv B!), subtitle `2 Closed • 1 Active (3 Advances)` | **`DEF-04`** |
| Submit single `₹3,000` payment inside `QA-WC-Aarav` Dossier (`Record Payment`) | `receivedAmount = ₹3,000`, `Outstanding = ₹18,450`, 1 payment row | **`receivedAmount = ₹6,000` (`2x`)**, `Outstanding = ₹15,450`, 2 `loan_repayments` rows (`REF-205537712`, `REF-595190190`) | **`DEF-02`** |
| `QA-WC-Aarav` (`ADV-802` `₹5,450` + `ADV-9629` `₹16,000`) -> View `Repayments Ledger` | Envelope collected & totals reflect `₹6,000` collected / `₹15,450` remaining | `ADV-802` stayed `Collected: ₹0.00` / `Remaining: ₹5,450.00` while listing 2×`₹3,000` Paid rows inside; `Total Collected` KPI showed **`₹0.00` (`2 settled`)** and `Total Outstanding` showed **`₹21,450.00`** vs Dossier `₹15,450.00` | **`DEF-03`** |
| Merge `QA-WC-Bela` (`₹5,000` / `₹8,000` back) -> `QA-WC-Aarav` -> Audit -> `Unmerge` | Merge adds `+₹8,000` (`₹23,450`); Unmerge restores `₹15,450` & separates Bela | Exact match (`₹15,450 -> ₹23,450 -> ₹15,450`, `ADV-7666` badge `Merged from QA-WC-Bela` shown & cleanly reversed) | **PASS** (API `/api/loans` still omits merge filter) |
| Expense Notebook add `QA-WC Cafe` (`₹420.50`) -> Overview KPI & Day Ledger | `Expenses = ₹10,465.00`, `Day Ledger Outflow = ₹3,870.50`, `Net = +₹1,329.50` | Notebook card `₹10,465.00`; **`Day Ledger` Net `"+₹1,329.5.00 Net Surplus"`**, **`TODAY'S OUTFLOW ₹3,870.00`**, Overview Card 4 dropped `.50` (`₹10,044.00`) | **`DEF-11`** |
| Total Assets register `QA-WC-Cash` (`₹10,000`, `6%`) -> Delete | `+₹10,000` (`₹1,52,850`, `7.27%` yield, `36% Liquid`) -> `-₹10,000` (`₹1,42,850`) | Exact match (`r72` -> `r73`) | **PASS** (no delete confirmation) |
| Repayments Ledger CSV Export (`Export Audit CSV`) | Complete CSV of all installments & amounts | **Truncated 23-byte file** containing only `"Advance ID,Installment "` | **`DEF-06`** |

---

## 4. Post-Fix Financial & Mathematical Reconciliation Verification (`2026-12-13`)

### A. Automated Regression & Independent Calculation Verification (`npm test` — `12/12 PASSED`)
- `parseDaysAway('Yesterday', undefined, ref)` -> **`-1` (Overdue)** (`DEF-12` fixed).
- `computeBorrowerCombinedDue(b1)` -> `combinedDueNow = 8501`, zero `'++'` double plus (`DEF-11` fixed).
- `computeBorrowerCombinedDue(bPaid)` (`status === 'paid'`) -> **`0`** (excluded cleanly).
- `calculatePrincipalAndInterest(..., interestRate: 0)` -> **`0` interest**, **`100%` principal** (`DEF-10` fixed).

### B. Live End-to-End Financial Journal Executed After Final Fix (`QA-WC-Aarav` & `QA-WC-Vendor`)
| Executed Flow | Expected Balance / Mathematical Invariant | Observed Post-Fix Live Result | Status |
|---|---|---|---|
| New Borrower `QA-WC-Aarav` (`₹10,000 @ 10%, 6M`) | `Total Receivable = ₹16,000`, `Balance Due = ₹2,667`, `Lifetime Collected = ₹0.00`, `0` KYC Docs | Exact match (`₹2,667.00 / ₹16,000.00`, `Lifetime Collected ₹0.00`, empty KYC table) (`DEF-04`, `DEF-21`) | **PASS** |
| Club Second Advance `ADV-802` (`₹5,000 @ 0%, 6M`) | Total Lent `₹15,000`, `Total Receivable = ₹21,000` (`0%` interest on Adv B), `ADV-802` installment `₹833` | Exact match (`ADV-802` `₹5,000.00`, `Upcoming Next Due ₹833.00`, zero forced `1.5%`) (`DEF-10`, `DEF-28`) | **PASS** |
| Submit SINGLE `₹3,000` Payment Targeting `ADV-4189` | Deduct **`₹3,000` ONCE**; `ADV-4189` -> `₹13,000`, `ADV-802` untouched `₹5,000`, Total Outstanding `₹18,000` | **EXACT MATCH:** `Paid ₹3,000.00 of ₹21,000.00`, `Outstanding ₹18,000.00`, `Repayment Pacing: 14.3%` (`1 of 12 paid`), `ADV-4189 ₹13,000.00`, `ADV-802 ₹5,000.00`, `0` console errors (`DEF-02`, `DEF-03`, `DEF-28`, `DEF-30`) | **PASS** |
| `Repayments Ledger` Breakdown & Exports | Formula `ADV-802 ₹5,000 + ADV-4189 ₹13,000 = ₹18,000`; CSV contains all 13 lines including `#` header | Exact match on screen + `.playwright-mcp/repayments-ledger-QA-WC-Aarav-audit-1.csv` (**13 lines intact**) + PDF (`DEF-03`, `DEF-06`) | **PASS** |
| Merge `Clara Hughes` (`₹15,000`) -> `QA-WC-Aarav` -> Audit -> `Unmerge` | Merge adds `+₹15,000` (`₹33,000`); Unmerge restores `₹18,000`, marks `UNMERGED Completed` & `MERGED Reversed` | Exact match verified live (`DEF` merge/unmerge audit) | **PASS** |
| Create Payable `QA-WC-Vendor` (`₹1,250.50`) + `dblclick` `Authorize & Settle` | Exactly **1** settlement expense (`1250.5`), `Overview` & `Day Ledger` decimals exact | `matchingExpenseCount = 1`, `Day Ledger Outflow = ₹19,700.50`, delta `+₹17,810.50 (+942%)` (`DEF-07`, `DEF-11`, `DEF-26`) | **PASS** |
| Asset `QA-WC-Bond` (`₹10,000`) Create -> Confirm Delete | Creation logs 1 notification; `Remove Asset Holding?` confirm removes asset & cleans notification (`0`) | Exact match (`afterDeleteNotifCount = 0`) (`DEF-15`) | **PASS** |

---

## 5. Round 2 Financial & Math Reconciliation Verification (`2026-12-13`)

| Tested Financial Flow | Expected Mathematical Behavior | Observed Live / Code Result | Status |
|---|---|---|---|
| **Peer Receivables Add & Settle (`QA-WC-Friend`)** | `+₹750` added & marked Received -> increases `Peer Receivables` (`3->4->3`, `₹4,700 <-> ₹5,450`) & `Today's Inflow` (`₹5,200->₹5,950`), `Money Lent to Others` (`₹1,58,750.00`) unchanged | Exact match; expanded `Rahul Sharma` `2 Dues Combined ▼` (`₹2,000 + ₹1,200 = ₹3,200`) cleanly | **PASS** |
| **Daily Flow KPI Outflow Delta (`DEF-34`)** | Fractional delta formatted to 2 decimal places (`+₹2,730.50 (+144%)`) | **FIXED & VERIFIED:** `formatInrDelta()` added (`daily-flow-kpi.tsx`); verified `deltaHasSingleDecimalBug: false` live | **PASS** |
| **Quick Add NLP Boundary Inputs (`DEF-36`)** | Reject missing amount (`"coffee only"`) & reject negative (`"-500 refund"`); parse decimals & Telugu | **FIXED & VERIFIED:** `parseQuickAddExpense()` rejected `"coffee only"` & `"-500 refund"` in `npm test` + live UI; `"₹245.50 QA Verify Coffee"` & `"ఖర్చు ₹250 tea"` parsed cleanly | **PASS** |
| **CSV Import & Formula/Quote Export (`DEF-39`)** | Quoted commas preserved, `=1+1` formula neutralized (`'=1+1`), 0-amount rows skipped, DB sync | **FIXED & VERIFIED:** `importExpenses` assigns UUID & syncs to Supabase for authenticated users; `QA-WC ZeroRow` skipped (`hasZeroRow: false`), `QA-WC ValidCSV` (`444.25`) imported cleanly | **PASS** |
| **Payables Edit, Date Filter, Double-Click Settlement & KPI Paise (`DEF-37`)** | Exact `.50` paise precision on Payables KPIs & idempotent settlement (`1` expense) | **FIXED & VERIFIED:** `QA-WC-Paise` (`₹1,111.50`) updated Total Outstanding to `₹11,811.50` live (`payablesTotalHas50: true`), cleaned via `Delete Bill`; `dblclick` settlement creates `1` expense | **PASS** |
| **Loans Calculator (`P=10,000`, `r=10%`, `6M`) & PDF** | `Reset` (`₹0` / `0.0%`), `Simple` (`₹16,000`), `Compound` (`₹17,715.61`), `Interest-Only` (`₹6,000` int / `₹16,000` total + PDF download) | All 3 modes & `Interest_Only_Interest_Schedule_Rs10000_6M.pdf` downloaded & matched exact figures | **PASS** |
| **Separate Member Creation (`QA-WC-Sep1`) & Recovery % Alignment (`DEF-38`)** | Both UI KPI Card 2 and PDF export divide collected amount by total collectible (`₹1,000 / ₹8,000 = 13%`) | **FIXED & VERIFIED:** Verified live on `QA-WC-Sep1` (`13% Recovery`, `has20PercentBug: false`) & downloaded `Repayments_Ledger_QA-WC-Sep1_Audit.pdf` | **PASS** |
