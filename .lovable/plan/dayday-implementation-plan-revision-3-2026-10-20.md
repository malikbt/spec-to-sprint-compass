# DayDay — Implementation Plan (revision 3)

The uploaded specification is the authoritative requirements document. This plan only sets the build order. Every requirement in the spec stays in scope, whether or not this plan mentions it. Nothing has been built yet.

## Changes from revision 1
1. **Google Drive archive restored.** The daily 04:00 Tunisia-time archive is back as a Phase E requirement. Revision 1 had dropped it.
2. **Line-total override follows the spec.** Any user who enters a purchase line may override the total, with a required reason and an audit trail. Revision 1 had restricted this to the owner.
3. **No price-change notification invented.** The 5% price highlight is shown on screen only. Revision 1 had added an owner notification for it. See open decision D1.
4. **Credit balance follows decision D2:** "Credit in DayDay's favour", flagged for review.
5. **Offline form handling added.** The plan now explains exactly how form contents are kept and how saving works (see "Connectivity").
6. **Login design checked in detail.** The plan now verifies each requirement and lists the real limitations (see "Login design check").
7. **Decisions D1–D6 recorded as resolved, and a Phase A readiness review added** (revision 3).
8. **Omissions from revision 1 restored.** Items revision 1 left out or reworded are now listed in the requirements checklist (marked "restored").

## Decision you made explicitly
- **Staff login:** username only. The app turns it into a private internal address (e.g. `ali@dayday.internal`). The owner uses a real email for recovery.

## Phases (unchanged order)

```text
A Foundation -> B Financial ledger -> C Stock -> D Controls/reports -> E Backup, archive, hardening
```

### Phase A — Foundation (recommended first milestone)
- Lovable Cloud enabled.
- Full schema designed and documented (§5). Phase A creates these tables:
  - profiles
  - separate roles table
  - account status
  - language and theme preferences
  - audit log (insert-only)
  - login attempts
  - security events
- Every later table is created in its own phase, with access rules for each role.
- Sign-in, lockout, owner recovery, owner resets staff password, forced password change, long sessions, sessions screen with revoke, disabling accounts (see "Login design check").
- No public sign-up. A one-time setup screen creates the first owner.
- App shell:
  - mobile-first
  - Tunisian Arabic (right-to-left), French and English, remembered per user
  - light/dark follows the device, with a manual switch
  - subtle yellow/red/black/white branding
- Separate owner and staff dashboards. Tiles from later phases are clearly marked "Not yet available". Nothing pretends to work.
- Shared form tools: live and on-save checks, leave-page confirmation (Stay / Discard, no Save option), local form drafts, offline submit blocking, brief success message then return to the list.
- Audit mechanism: recording, repeated-failure counter (3 failures in a row), and security events logged immediately.
- Synthetic test data only.
- Tests: 13–18 as far as these tables allow, 16, 17, 24, and lockout.

### Phase B — Financial ledger
- **Suppliers:**
  - name required, phone, optional address and notes
  - duplicate warning by name or phone
  - pending-approval status when staff create a possible duplicate during purchase entry
  - disable/reactivate rules, including the decision on pending purchases and the outstanding-balance warning
- **Items:**
  - fixed unit
  - duplicate warning
  - edit name or unit only while unused
  - unit locked once used
  - owner can delete an unused item
  - owner can bulk-edit
  - recently and frequently purchased items
- **Opening balance:** one per supplier, never negative (D4), with an effective date. Counted in the balance, not in spending.
- **Supplier-reported balance check:** recorded with the discrepancy. The ledger is never changed to match it.
- **Purchases (standard and quick entry):**
  - most-recent supplier preselected per staff member
  - quantity always blank
  - price blank in standard mode; prefilled in quick entry, with confirmation required
  - previous price and difference shown
  - 5% price highlight
  - rounding on blur
  - line-total override with reason (calculated total, overridden total, who, when and why are all kept)
  - date rules: future blocked; older than 7 days warns; before supplier creation warns
  - optional invoice/reference number, invoice date, notes, attachments
  - unsaved lines can be removed
  - duplicate purchase and duplicate line detection with full comparison
  - stable transaction IDs
- **Payments:**
  - supplier field starts blank
  - date warnings, including "earlier than the latest payment"
  - duplicate warning
  - overpayment warning showing the excess, with a review flag
  - owner allocation and reallocation, partial and multiple per delivery
- **Returns:**
  - supplier field starts blank
  - date warnings, including "earlier than the latest return"
  - implied-price warning
  - excess warning with a review flag
  - no duplicate-return detector
- **Balance and ledger:** server-side balance and running ledger on the supplier page. Each record keeps its effective date and its entry time.
- **48-hour corrections** for purchases, payments and returns, with original values kept. The owner is notified of each correction; correction notifications are stored now and shown in the notification centre built in Phase D.
- **Attachments** on purchases and payments:
  - JPG, PNG or PDF, up to 5 MB
  - camera or file picker
  - photo compression
  - changed only through corrections
- **Purchase history:** basic search, advanced search and sorting.
- **Payment history:** filters and sorting.
- Tests: 1–12, 19–23, 25–27.

### Phase C — Operational stock
- Required stock count on purchase lines. The previous count is not shown, and low or zero counts get no warning.
- **Standalone count sessions:**
  - partial, resumable, can be discarded before saving
  - tracks counted versus remaining items
  - no default zeros
  - changes made before finalizing are logged
  - summary shown after finalizing
  - finalized sessions cannot be deleted
- 48-hour snapshot corrections.
- Item stock history: latest 10 plus basic search, no charts.
- Owner dashboard shows the latest session.
- Tests: 30–34.

### Phase D — Controls, reports, exports
- **Notification centre:** category filters, mark one or all read. Owner category settings never affect recording.
- **Approval queues:**
  - inactive-item exceptions: one per line, bulk processing, a rejected line stays pending until cancelled or replaced
  - cancellations, with a mandatory reason
  - item renames: the owner can rename directly, and only staff who used the item in the last 7 days are notified
  - duplicate suppliers: decided one at a time, matches not re-checked, optional reason
- Staff dashboard shows a count of their own pending lines. Each view of a pending line is logged in the audit log.
- **Audit log screen:** filters, compact list, detail view, no export.
- **Owner reports:**
  - spending by date, item and supplier
  - daily, weekly and monthly totals, with % comparisons to the previous period
  - price history
  - option to inspect entry times
  - CSV/Excel export
- **Search and activity:** permission-aware global search, 5 recent activities, 30-day activity history.
- **PDFs:**
  - purchase
  - supplier ledger, with the "All history" rule and the exact content rules in §14
  - stock session
  - item history, with a required date range and the "No snapshots found in this date range." message
- First-time staff walkthrough and contextual help.
- Tests: 28, 29, 43.

### Phase E — Backup, archive, recovery, hardening
- **Manual backup:**
  - progress shown; who ran it and when is recorded
  - unencrypted download with stable IDs, relationships and a format version
- **Daily 04:00 Tunisia-time Google Drive archive** (see "Google Drive archive"):
  - only transactions confirmed by the server
  - tracks status
  - one archive per day, no false success
  - automatic retries, then an owner notification
  - manual retry
- **Import:** three modes (catalogue only; transactions with checks; transactions with balance reconciliation). Preview, duplicate and conflict warnings, owner confirmation.
- **Restore:** preview, confirmation, recovery audit trail, duplicate protection.
- Technical error logs kept for 30 days.
- Full permission, phone/desktop, language and connection-loss tests: 35–42.

## Connectivity (simplest reliable approach)
- Each form keeps a draft in the device's local storage as the user types. The draft is tied to that form and to a transaction ID created when the form opens.
- When the device is offline, an "Offline — your entries are kept" banner appears and the Save button is disabled.
- Saving shows success only after the server confirms the save. If the network fails during a save, the form shows "Not saved — try again" and the draft is kept.
- Retrying reuses the same transaction ID, so a save that reached the server is never recorded twice. If the server already has that ID, it returns the existing record.
- After a confirmed save, the draft is deleted. Drafts never sync on their own and never count as recorded.
- When the user signs out, or the account is disabled, drafts on that device are cleared.

## Login design check
| Requirement | How | Verified feasible / limitation |
|---|---|---|
| Staff username login | Owner creates the account through a secure server action, using an internal address and auto-confirm | Feasible. Usernames must be unique and use simple characters. |
| Owner recovery email | The owner's real email and a reset-password page | Feasible. It uses Lovable Cloud's built-in email, so no extra service. |
| Owner resets staff password | Server action, owner only: sets a temporary password and a "must change" flag | Feasible. The app forces the password change before anything else. |
| 5 failures → 15-minute lock | Sign-in goes through a server action that counts failures per username and refuses while locked | **Limitation:** someone with technical skill could skip the app and call the sign-in service directly. Those attempts would not be counted. The built-in protection against this (a "password attempt" hook) needs a paid plan. A partial free safeguard refuses access for locked or disabled accounts when a session is issued; I will confirm it works in Phase A. Built-in rate limits still apply. |
| Disable account, revoke sessions immediately | Sign-in blocked on the account, all its sessions removed, and every data rule checks that the account is active and the session still exists | Feasible. Access stops at the next request. To be proven by test 16. |
| Sessions screen and single revoke | Owner-only read of active sessions (device/browser, login time, last refresh) | **Limitation:** "last activity" shows when the session was last refreshed, not each individual click. |
| Long sessions until logout | Automatic session refresh | Feasible. |

## Google Drive archive
- Uses the Lovable Google Drive connector, connected to a dedicated DayDay Google account. You will need to approve that connection when Phase E starts.
- A daily schedule built into the database calls a protected server endpoint at 03:00 UTC (04:00 Tunis; Tunisia has no daylight saving time).
- No paid service is expected. Limits: the Google account's free 15 GB of storage, and checking in Phase E that scheduled jobs are available on the current Cloud plan.
- If either is not available, I will tell you before building, and manual download remains the fallback.

## Hosting limitations
- **365-day database backup retention:** depends on the Lovable Cloud plan. The app cannot guarantee it. App backups and archives are labelled separately from the hosting provider's backups.
- **Test 36 (restore into a separate environment):** needs a second test project. Otherwise it is reported as not verified.
- **Staff email recovery:** not possible with internal addresses. The owner resets staff passwords instead, as the spec intends.
- **Tunisian Arabic wording:** drafted by me; needs review by a native speaker.

## Recorded decisions (all resolved by the owner)
- **D1 — Price changes:** no price-change notification. Only the on-screen price difference is shown, highlighted at 5% or more.
- **D2 — Credit balance:** when payments or returns exceed what DayDay owes, the balance reads "Credit in DayDay's favour", shows the amount, and is flagged for review. The ledger arithmetic and history are kept exactly as recorded.
- **D3 — Duplicate purchases:** a purchase is flagged as a possible duplicate when the supplier and effective date match, and either the total matches or the items and quantities match. The existing purchase is shown for comparison and confirmation is required. Legitimate repeat deliveries are never blocked.
- **D4 — Opening balances:** cannot be negative. This is checked on screen and on the server.
- **D5 — Stock counts:** required on every purchase line, including quick entry. The count is never prefilled and never assumed to be zero.
- **D6 — Unused items:** an item with no history can be permanently deleted, and the deletion is logged in the audit log. An item with history can never be deleted.
- **Note:** "pending offline entries" and "unsynchronized data" (§3, §15, §19) have nothing to act on while v1 has no offline sync. The warning hooks stay in place.

## Phase A readiness review
**Blockers:** none found. Lovable Cloud provides sign-in with internal addresses and auto-confirm, admin account creation and password updates from secure server functions, account bans, the ability to delete a user's sessions, and recovery emails. Every security item below is marked "to be verified in Phase A" until a test proves it.

| Capability | Status |
|---|---|
| Staff username login | Supported, to be verified by test |
| Owner-created accounts, public sign-up off, one-time owner setup | Supported, to be verified |
| Owner resets staff password, forced change at next login | Supported, to be verified |
| Owner recovery by email | Supported, to be verified with a real inbox |
| Disable account and revoke its sessions immediately | Supported, test 16 |
| Lockout after 5 failures for 15 minutes | **Limitation (not a blocker):** the count covers sign-ins through the app. Someone calling the sign-in service directly could skip the counter. Safeguard to be tested: refuse a session to locked or disabled accounts when it is issued. That does not count failures made directly against the sign-in service. The complete fix needs a paid-plan feature, and that requires your approval. |
| Sessions screen | **Limitation:** "last activity" means the last session refresh (about hourly), not every action |

Phase A creates no supplier, item or transaction features and does not change the approved scope.

**Recommendation: proceed with Phase A only** once you approve this plan.

## Requirements checklist (restored items marked)
- §2 Atomic transactions, idempotency, form preservation (restored detail)
- §3 All auth items, sessions screen, disable
- §4 Dashboards, 5 recent activities, 30-day history, global search, walkthrough
- §5 Every listed entity; TND numeric with 3 decimals; quantities with 3 decimals; integer-only units where appropriate (restored)
- §6 Ledger formula, effective date vs entry time, no future dates, opening balance, reported-balance check, disabled suppliers counted
- §7 Catalogue rules, including bulk edit (restored) and owner direct rename with notification to recent users (restored)
- §8 All purchase rules, including invoice date (restored) and quick-entry price confirmation (restored)
- §9 Inactive-item exceptions, all bullets
- §10 History searches and sorting, purchase PDF, cancellations, 48-hour corrections
- §11 Payments, including the "earlier than latest payment" warning and allocation rules
- §12 Returns, all bullets
- §13 Stock sessions and PDFs, including the exact PDF content rules (restored)
- §14 Ledger screen and PDF content rules (restored in full)
- §15 Notification categories, owner settings, audit rules including logging pending-line views (restored) and 30-day/indefinite retention (restored)
- §16 Duplicate-supplier approval flow, disabling with pending purchases
- §17 Attachments
- §18 Reports and search
- §19 Daily Google Drive archive (restored), manual backup, import modes, restore
- §20 Validation, leave confirmation, success message
- §21 After each phase: summary, migrations and access rules, tests, failures, checklist, known issues
- §22 Tests 1–43, assigned above
- §23 Definition of done

## Technical details
- TanStack Start with Lovable Cloud. Postgres functions handle atomic money operations, with money stored as `numeric(14,3)`. The client generates a UUID per transaction, with a unique constraint.
- `user_roles` table plus `has_role()`. Access rules on every table and storage bucket. The audit log is insert-only through security-definer functions and triggers.
- Lockout: a `login_attempts` table plus a server sign-in function. A custom access-token hook is tested to refuse locked or disabled users.
- Disabling: the account is banned through the admin API and its rows in `auth.sessions` are deleted. Data rules check `profiles.active` and that the JWT's `session_id` still exists.
- Archive: `pg_cron` and `pg_net` call `/api/public/archive`, which checks a shared secret and uploads through the Google Drive connector gateway.
- Tests: Vitest for the ledger and permissions, Playwright for phone and desktop screen sizes.
