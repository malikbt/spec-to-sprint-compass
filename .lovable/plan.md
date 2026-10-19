# DayDay — Implementation Plan

The uploaded specification is the authoritative requirements document. This plan sets the build order. It does not replace any requirement, and nothing below has been built yet.

## Decisions already made
- **Login:** staff sign in with a username only. The app turns it into a private internal address (e.g. `ali@dayday.internal`). Only the owner has a real email, used for password recovery. Staff cannot recover their own password by email; the owner resets it for them, as the spec requires.
- **Archives:** owner downloads backups manually from inside the app. No automatic Google Drive upload and no 04:00 schedule in v1. (This is a deliberate change to §19, made by the owner.)
- **Credit balance:** when DayDay has paid more than it owes, the balance shows as a negative number with a review flag. It is never treated silently as an ordinary balance.
- **Line-total override:** owner only, with a mandatory reason. Calculated total, overridden total, actor, time and reason are all kept.

## Phases and dependencies

```text
A Foundation ──> B Financial ledger ──> C Stock ──> D Controls/reports ──> E Backup/hardening
                      │                                  ▲
                      └── notifications & approvals (D) depend on B and C records
```

### Phase A — Foundation (recommended first milestone)
- Lovable Cloud enabled: database, sign-in, file storage.
- Database: profiles, a separate roles table (owner/staff), user status, language and theme preference, audit log table (insert-only, owner-read-only), failed-login tracking.
- The full schema is designed and documented in this phase (§5), but tables are created phase by phase. Each table gets access rules for each role when it is created.
- Sign-in with username and password. Lockout after 5 failed attempts for 15 minutes. Long sessions until logout. Forced password change after an owner reset.
- Owner first-account setup (one owner only, no public sign-up). Owner recovery email and password-reset page.
- Owner user management: create staff, set role, disable/enable, reset password. Disabling a user cuts off access right away, because every protected check confirms the account is still active.
- Active sessions screen: user, device/browser, login time, last activity, revoke a session.
- App shell: mobile-first layout, Tunisian Arabic (right-to-left), French, English, remembered per user. Light/dark follows the device, with a manual switch. Subtle yellow/red/black/white branding.
- Separate owner and staff dashboards. Action buttons that later phases add are shown and clearly marked "Not yet available", never pretend to work.
- Leave-page confirmation and the local form-draft saver (§2, §20), so later forms reuse them.
- Tests: permissions 13–18 (as far as Phase A tables allow), lockout, disabled-user access, audit log cannot be edited (24).

Why this is the smallest reliable base: every later feature depends on roles, server-side permission checks, audit logging, and the localized shell.

### Phase B — Financial ledger
Suppliers (duplicate warning by name/phone, disable/reactivate rules, pending-purchase decision before disabling), catalogue items (fixed unit, active status, duplicate warning, rename/unit/delete restrictions), opening balance (one per supplier, excluded from spending), standard and quick-entry purchases, unit-price and quantity rounding on blur, previous price and difference, ≥5% price highlight, past-date / before-supplier-created / future-date rules, duplicate purchase and duplicate line detection with full comparison, stable transaction IDs, supplier payments (duplicate and overpayment warnings, earlier-than-last-payment warning), returns (implied price warning, excess-return flag), the server-side balance calculation and running ledger, owner payment allocation/reallocation, 48-hour correction rules with original values kept, attachments (JPG/PNG/PDF, 5 MB, photo compression, camera). Tests: accounting 1–12, corrections 19–23, duplicates 25–27.

### Phase C — Operational stock
Required stock count on each purchase line, standalone multi-item count sessions (partial, resumable, discardable before saving, finalized sessions cannot be deleted), snapshot corrections, item history (latest 10 plus search). Tests 30–34.

### Phase D — Controls, reports, exports
Notification centre and owner category settings. Approval queues: inactive-item exceptions (per line, bulk), purchase cancellations, item renames, duplicate-supplier approvals. Pending-line view logging. Audit log screen with filters. Repeated-failure logging (3 in a row). Owner reports (spending by date/item/supplier, comparisons with previous periods, price history, CSV/Excel). Global search and advanced filters. Activity history for the last 30 days. PDFs: purchase, supplier ledger (with the "All history" rule), stock session, item history. First-time staff walkthrough and help. Tests 28–29, 43.

### Phase E — Backup, recovery, hardening
Manual full backup with progress and a record of who ran it and when. Downloadable unencrypted file with stable IDs and a format version. Three import modes with preview, duplicate checks and owner confirmation. Restore with preview, confirmation and a recovery audit trail. Retention of technical error logs for 30 days. Full permission, phone/desktop, language and connection-loss tests (35–42).

## Requirements checklist (by spec section)
- §2 Architecture, server-side rules, transactions, idempotency, form draft while offline — A/B
- §3 Roles, lockout, recovery, reset, sessions, disable — A
- §4 Languages, theme, dashboards, 5 recent activities, 30-day history, global search, walkthrough — A (shell) / D
- §5 Data model, TND with 3 decimals, quantities with 3 decimals, fixed units — A/B/C
- §6 Ledger formula, dates, opening balance, reported-balance check, disabled suppliers counted — B
- §7 Catalogue rules — B (rename approval in D)
- §8 Purchase entry — B (stock snapshot in C)
- §9 Inactive-item exceptions — D
- §10 History, corrections (B), cancellations and purchase PDF (D)
- §11 Payments and allocation — B
- §12 Returns — B
- §13 Standalone stock — C (PDFs and notification in D)
- §14 Supplier ledger screen (B), ledger PDF (D)
- §15 Notifications and audit log screen — D (audit recording from A)
- §16 Duplicate suppliers — B (approval queue in D)
- §17 Attachments — B
- §18 Reports and search — D
- §19 Backups and import/restore — E
- §20 Validation and leave confirmation — A/B
- §22 Acceptance tests 1–43 — assigned per phase above
- §23 Definition of done — checked after E

## Limitations of this setup
- **Database backup retention of 365 days:** the app cannot control or guarantee Lovable Cloud's own backups. The safe alternative is the owner's regular manual downloads. Both will be labelled clearly.
- **Google Drive daily archive:** not built, by your decision.
- **Instant session revoke:** revoking stops the session from renewing. The app also blocks it at the next request by checking the account's status, so the cut-off is effectively immediate.
- **Restore into a separate test environment (test 36):** requires a second project or a test copy. I will check this with synthetic data using a restore preview and report what could not be verified.
- **Staff password recovery by email:** impossible with internal addresses. The owner resets staff passwords instead.
- **Tunisian Arabic wording:** I will draft it. It needs review by a native speaker.

## Contradictions and open points (to confirm later, defaults shown)
1. **§2 and §3 mention "pending unsynchronized data" and "pending offline entries", but offline sync is excluded from v1.** Default: no offline queue, so these rules have nothing to act on.
2. **"Sufficiently similar" duplicate purchase:** default is same supplier and date, plus either the same total or the same set of items and quantities. Confirm in Phase B.
3. **Price-change notification:** default sends it to the owner when a finalized line changes price by 5% or more. Confirm in Phase D.
4. **Opening balance in DayDay's favour:** default allows a negative opening balance, using the same sign rule as the ledger.
5. **Quick entry and stock count:** default makes the stock count required in quick entry as well.

## Technical details
- Stack: TanStack Start, Lovable Cloud (Postgres, Auth, Storage). Server functions use auth middleware. Postgres functions handle atomic money operations. Money is stored as `numeric(14,3)`.
- Roles live in a `user_roles` table with a `has_role()` security-definer function. Every table has row-level security and explicit grants. The audit log is insert-only through triggers or functions, with no update or delete for any app role.
- Ledger: one view or function that adds up finalized entries. A positive result means DayDay owes the supplier. Pending or cancelled rows are excluded by status.
- Idempotency: the client generates a UUID per transaction, protected by a unique constraint.
- Lockout: a `login_attempts` table checked by a server sign-in function. Sessions are read and revoked through admin-only functions.
- Tests run with Vitest for calculations and permission checks, plus Playwright on phone and desktop screen sizes.
