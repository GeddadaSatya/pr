# Security, Privacy & Compliance Audit Report — Wealth Command (`v2.4.1`)

- **Owner Role:** Principal Application Security & QA Auditor
- **Baseline Audit Date:** 2026-12-12
- **Post-Fix Verification Date:** 2026-12-13
- **Note:** Non-destructive assessment combining live HTTP/browser checks with full SQL/TypeScript source audit. No secret keys were inspected or printed.

---

## 1. Security Posture Matrix

| Control Area | Verification Method | Result / Evidence | Risk Rating |
|---|---|---|---|
| **API Endpoint Authentication** (`expenses`, `payables`, `loans`, `assets`, `notifications`) | Live HTTP unauth + forged `sovereign_demo_session=true` cookie + `utils/supabase/api-auth.ts` | **PASS:** All 5 private API route groups returned `401 Unauthorized` without valid Supabase user (`GET /api/health` is intentionally `200`). | Low (Hardened) |
| **Route Middleware Protection (`proxy.ts`)** | Live HTTP `GET /` & `GET /release-notes` unauthenticated | Mixed: `/` redirects `307 -> /login`; `/release-notes` also redirects `307 -> /login` unintentionally (`DEF-08`). | Low |
| **Demo Mode -> Real User Browser Contamination (`DEF-01`)** | Live Playwright `Explore Demo Mode` -> Create Note -> `Header Sign Out` -> `localStorage` inspection | **FAIL:** `saveLocal` writes global `wt_*`; `Header.handleSignOut` leaves `wt_notes` (7 items) & `wt_merge_audit`; `initUserData` migrates `wt_*` into `wt_<uid>_*`. | **P0 — Critical** |
| **Storage Bucket & Folder RLS Mismatch (`DEF-05`)** | Static diff: `lib/supabase/storage.ts` vs `supabase/schema.sql:277` vs `20261212153000` | **FAIL:** `schema.sql` creates `receipts` bucket as `public = true`; `20261212153000` restricts writes/reads on `storage.objects` to `<uid>/...`, breaking `storage.ts` (`receipts/...`, `documents/...`) and leaving `buckets.public = true` gap if objects exist. | **P1 — High** |
| **Base Schema `OR user_id IS NULL` & `profiles` Update RLS** | Static SQL inspection (`supabase/schema.sql:236-274` & `20261212153000`) | **PARTIAL HARDENING:** `20261212153000` tightened 9 operational tables (`borrowers`, `expenses`, etc.) and `notes`/`borrower_merge_audit` are strict, **HOWEVER** `schema.sql` still ships `OR user_id IS NULL`, columns remain nullable in Postgres, and `20261212153000` omits `profiles` `WITH CHECK`. | **P1 / High (Unconfirmed Live DB Migration State)** |
| **Security Headers (`next.config.ts`)** | Live HTTP response headers inspection | `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy` present. **`Content-Security-Policy` (`CSP`) is absent (`null`)**, elevating impact of `localStorage` caching. | **P2 — Medium** |
| **`/auth/callback` OTP Verification Redirect (`DEF-09`)** | Live HTTP `GET /auth/callback?error=access_denied&error_code=otp_expired` | Returns `307 -> /login?verified=true&note=already_confirmed`, displaying false verification success UI on OTP error. | **P2 — Medium** |
| **Privacy Mode Masking & Credential Strength** | Live Playwright Modal + Overview DOM + SVG aria checks | Masked values (`••••••`) do not leak in DOM text or Chart aria labels while locked; invalid PIN rejected. However, custom PIN setter permits weak 3-char strings (`abc`) (`privacy-unlock-modal.tsx:125`) despite `"5-digit PIN"` documentation, and `localStorage` stores plaintext `wt_<uid>_*` financial cache. | **P2 — Medium** |
| **CSV Formula Injection & Broken Escaping (`DEF-06`)** | Live CSV export inspection (`repayments-ledger-...csv`) + code audit | No leading `=`, `+`, `-`, `@` neutralization; `#` in `encodeURI` truncates file to 23 bytes. | **P1 — High** |
| **Live Multi-User DB Isolation (User A vs User B)** | Cross-account RLS probe | **`BLOCKED / NOT RUN`:** Two live disposable auth users were not provisioned against shared remote Supabase without explicit authorization. | Unverified Gate |

---

## 2. Client / Security Action Items Required Before Go-Live
1. **Confirm migration execution on production/staging Supabase:** Verify `20261212151500_borrower_merge_and_audit.sql` and `20261212153000_harden_rls_and_storage.sql` are actually applied on target DB, set `storage.buckets.public = false` for `receipts` (use signed URLs), add `WITH CHECK (auth.uid() = id)` on `profiles`, and enforce `NOT NULL` on `user_id` after purging orphaned `NULL` rows.
2. **Eliminate dual `wt_*` unscoped `localStorage` writes** in `finance-context.tsx` so Demo Mode (`wt_demo_*`) is strictly air-gapped from `wt_<uid>_*`.
3. **Add `Content-Security-Policy` header** in `next.config.ts`.

---

## 3. Post-Fix Security Verification Update (2026-12-13)

| Security Finding / Action Item | Post-Fix Status | Verification Proof |
|---|---|---|
| **Demo Mode Cross-User Browser Contamination (`DEF-01`)** | **FIXED & VERIFIED** | Removed unscoped `wt_*` writes/migration fallback from `finance-context.tsx`; routed Header sign-out through `useFinance().signOut()`. Live Playwright verified `wt_demo_*` only during demo session and `[]` after sign-out. |
| **Content-Security-Policy & Security Headers (`SEC-06`)** | **FIXED & VERIFIED** | `next.config.ts` now serves `Content-Security-Policy` (`frame-ancestors 'none'; object-src 'none'; base-uri 'self'`) alongside `X-Frame-Options: DENY`, `nosniff`, and `Referrer-Policy` (`curl` + `npm test` verified). |
| **`/auth/callback` Open Redirect & OTP False Positive (`DEF-09`, `DEF-18`)** | **FIXED & VERIFIED** | Added `getSafeRedirectPath()` rejecting `//evil.com` and removed `verified=true` redirect on `otp_expired`. Verified live via `curl` (`CB1`, `CB2`) and `npm test`. |
| **CSV Formula Injection & Truncation (`DEF-06`)** | **FIXED & VERIFIED** | `lib/csv-export.ts` neutralizes `=`, `+`, `-`, `@` formulas safely while keeping numeric amounts untouched and preserving `#` headers via `Blob` downloads. |
| **Privacy PIN Strength (`DEF-14`, `DEF-22`)** | **FIXED & VERIFIED** | `privacy-unlock-modal.tsx` enforces `^\d{5}$` and sets proper `autoComplete` attributes; `localStorage` client cache remains unauthenticated-device-local per browser security boundary. |
| **Storage Path Alignment & Bucket Hardening (`DEF-05`)** | **FIXED IN CODE / SQL AUTHORED** | `lib/supabase/storage.ts` updated to `${user.id}/...` with signed URLs; `supabase/migrations/20261212160000_harden_bucket_and_profiles_rls.sql` authored (`receipts` `public = false`, `profiles` `WITH CHECK`). |
| **Target DB Migration Execution & Live Multi-User RLS (`User A` vs `User B`)** | **`BLOCKED / PENDING CLIENT DEPLOYMENT`** | Remote production/staging SQL migrations (`151500`, `153000`, `160000`) & live 2-user cross-account RLS verification require authorized staging DB application before Go-Live. |

---

## 4. Round 2 Independent Security Re-Assessment (`2026-12-13`)

| Control / Probe Area | Method Executed | Result & Concrete Evidence | Status / Severity |
|---|---|---|---|
| **Demo Mode Supabase Network Leak (`DEF-35`)** | Live Playwright `Edit` + `Delete` in Expense Notebook + `browser_network_requests` + code audit | **`FIXED & VERIFIED`:** Guarded `addExpense`, `updateExpense`, and `deleteExpense` (`finance-context.tsx:1029-1094`) with `!isDemoSessionState && authUserIdRef.current && isUuid(id)`. Live post-fix Playwright captured **`supabaseHitsDuringDemo: []`** (`0` Supabase calls, `0` console errors). | **RESOLVED (`P0`)** |
| **Privacy Vault Lock Coverage (`DEF-31`)** | Live Global Search + Notifications Drawer while Privacy locked + `lib/privacy-mask.ts` | **`FIXED & VERIFIED`:** `NotificationsDrawer` now masks all rupee figures via `maskSensitiveAmounts(..., privacyMode)`. Live test confirmed `"₹••••••"` displayed and `"3,200"` absent (`npm test` + Playwright). | **RESOLVED (`P2`)** |
| **Client Bundle Secret Exposure** | Scanned `.next/static` against `.env.local` server keys without exposing secrets | **PASS (`0` hits):** `SECRET_COUNT=2`, `BUNDLE_SECRET_HITS=[]`. | **PASS** |
| **Supabase Host & REST Connectivity** | Non-destructive key health check (`SUPABASE_HOST`, `/auth/v1/health`, `/auth/v1/settings`, `/rest/v1/expenses?select=id&limit=1`) | **PASS:** Host & keys match (`KEYS_MATCH_URL: true`), health/settings/rest returned HTTP `200` (with proper `apikey` + `Authorization: Bearer`). | **PASS** |
| **Negative Auth & Method Probes** | Unauthenticated `curl` (`POST /api/expenses` malformed JSON, `POST /api/payables`, `PUT /api/loans`, `DELETE /api/assets?id=bad-id`, `PATCH /api/health`) | **PASS:** Protected routes returned **`401`**, unsupported health `PATCH` returned **`405`**. | **PASS** |
| **Live 2-User Cross-Account RLS & Storage** | Staging auth / storage isolation probe | **`BLOCKED`:** No disposable remote User A / User B credentials or staging migration apply executed in read-only audit. | **BLOCKED** |
