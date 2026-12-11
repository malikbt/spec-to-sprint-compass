# DayDay — Phase B results

## Milestone status
**Phase B is not yet a completed or production-ready milestone.** Financial screens are connected and the staff workflows below have been exercised through the real application. Owner-only workflows remain unverified through the screens. Phase C has not started and remains blocked on your review.

The original specification and approved revision 3 remain authoritative. No requirements have been removed. Stock sessions, approval queues, notification centre, reports/PDFs, and backups remain in their approved later phases.

## Your four decisions
- Supplier phone is optional on creation and editing. Supplied numbers still require 8–15 digits. Empty numbers do not produce phone-duplicate matches.
- Invoice duplicate warnings are supplier-scoped, never global. Same-supplier invoice matches also warn across different dates; total/items-based duplicate checks retain the same supplier/date rule.
- Matching payments show the existing payment and require explicit confirmation; legitimate repeated payments are allowed. Transaction-ID retries remain idempotent.
- Purchase, payment, return, and opening-balance corrections require a nonblank reason. The original financial record, before/after values, actor, time, and reason remain recorded.

## QB activity and owner-account checks
- The original 33 QB audit events (IDs 81–113) were verified against their supplier, purchase, payment, and item IDs. Some original summaries did **not** explicitly identify themselves as test activity; therefore the earlier blanket claim of clear identification was not accurate.
- All 33 now have permanent companion labels: **TEST ACTIVITY — NOT A BUSINESS TRANSACTION**, with the QB test-run identity. The original append-only audit records were not altered. Any future audit screen must join and show these labels; that screen is scheduled for Phase D and is not yet built.
- New synthetic screen-test activity is labelled the same way before cleanup.
- Latest database verification: **0 QB accounts, 0 QB suppliers, 0 QB items, 0 attachment objects, and 0 owner sessions** remain. There are no remaining temporary owner sessions.
- Before screen work, one owner session existed, created before the earlier QB run. At final verification there are no owner sessions at all. The disappearance of that original session was not traced; **I cannot claim it was preserved or explain why it ended**. You will need to sign in normally again if your preview is signed out.
- No owner password update was issued by this work, no password was requested, and no owner password-change audit event exists. The earlier temporary link sign-in does not change a password. I did not expose credentials in source or reports; this is not an independent historical secret-exposure audit.
- The consented testing sign-in token lacks the provider-managed session ID required by DayDay. The app correctly rejects it. A provider-link workaround was refused; it is not used or retained in the final tests, and session checks were not weakened.

## Actually implemented and connected
- Suppliers: listing/search, optional phone, creation, editing, status, balance and chronological running ledger; owner controls for opening balance, reported-balance verification, disable/reactivate and pending-supplier decisions.
- Items: listing/search, creation, duplicate warnings, fixed units, history-based edit restrictions, recent/frequent item selection; owner individual and bulk administration and named unused-item deletion.
- Standard multi-line and single-item quick purchases: individual last supplier, blank new quantities/counts, standard blank price, quick last-price prefill and confirmation, previous price/difference, ≥5% highlight, blur normalization, reason-required line-total override, invoice fields, notes, receipts, duplicate comparison and explicit confirmation.
- Payment and return entry: blank supplier initially, server date checks/warnings, duplicate-payment confirmation, full overpayment/excess-return recording with review flag and explicit credit-balance wording.
- Financial histories: search, date/reference/creator/supplier/item/amount filters and sorting, record details, original correction snapshots, cancellation request history, 48-hour eligible staff correction controls.
- Owner payment allocation/reallocation controls. These connect to existing checked financial operations but are **not screen-verified**.
- Local text drafts and IndexedDB receipt drafts, Stay/Discard protection, offline save blocking, stable transaction IDs and confirmed-save readback.
- Navigation and owner daily spending/supplier-debt figures. Owner figures are connected but not screen-verified.
- English, French, and Tunisian Arabic strings and per-page metadata. English staff workflows and mobile/desktop layouts were tested; full French/Arabic review remains open.

## Database changes in this request
1. `0004_phase_b_owner_decisions_and_test_labels.sql`: read-only owner-accessible companion audit test labels with active-session RLS and immutable update/delete trigger; labels for the verified historical QB run; optional-phone RPC validation; supplier-scoped invoice checks; mandatory financial correction reasons and insertion trigger.
2. `0005_allow_empty_optional_supplier_phone.sql`: repaired the supplier phone CHECK constraint so blank optional phone values are accepted, retaining validation for supplied values.

Earlier Phase B migrations remain in place: financial entities, numeric(14,3) amounts, unique transaction IDs, read-only authenticated table grants, active-session RLS, atomic checked operations, append-only audit logging, and private receipt storage. No direct browser writes to financial tables were added.

## Tests actually run
| Test set | Result | Scope / qualification |
|---|---:|---|
| Final unit and routing run | **20 passed, 0 failed** | Money/rounding, ≥5% highlight, Tunisia date, auth logic, exact 48-hour correction boundaries, colleague/owner eligibility, cancelled records, route matching |
| Final expanded real-screen run | **49 passed, 0 failed** | Synthetic staff and colleague accounts, actual username login and connected financial screens, 390×844 and 1023×668 viewports |
| Earlier updated database regression run during this work | **80 passed, 0 failed** | Financial calculations, optional phone, supplier-scoped invoice warnings, mandatory correction reasons, idempotency, corrections, cancellations, allocations, permissions and disabled-user access; see qualification below |
| Owner-only screen checks | **Not tested** | Consented testing token lacks DayDay's active session ID |

**Database-run qualification:** the successful 80-check run used a temporary provider session before the session-mint restriction was surfaced. That workaround was subsequently removed from the test. The final database test requires a legitimately active, consented session and fails clearly when unavailable. The 80-pass result is a historical result of this work, not a successful rerun of the final test version, and is not owner-screen evidence.

### Real-screen evidence (49 checks)
- Staff normal username login and visible identity.
- Optional-phone supplier and item creation.
- Standard blank quantity/price, required count blocked, 100.000 purchase saved and read back.
- Quick last supplier/price, blank quantity/count, ≥5% price highlight, required explicit price confirmation, saved quick purchase.
- Stay keeps normalized input; Discard exits without recording; prompt has only Stay/Discard.
- Payments/returns start with supplier blank; 40.000 payment and 10.000 return read back through history.
- Matching payment comparison and legitimate-repeat confirmation.
- Supplier ledger reads the expected 10.000 balance after purchase/payment/return.
- Required correction reason and saved purchase/payment/return corrections with visible original history.
- Staff cancellation request records without deleting the purchase.
- Offline editable input, disabled Save, local text restoration after reload.
- Three failed screen saves create the repeated-failure audit event.
- Purchase reference filtering and full duplicate purchase comparison.
- Receipt survives pre-save reload, saves with payment, and opens through authorized private storage.
- Response lost **after server commit** keeps the form; retry produces exactly one payment through the history screen.
- Multi-line purchase and mandatory invoice-override reason retain calculated and overridden totals.
- Overpayment warning/excess, full saved amount, review flag and explicit credit-in-DayDay's-favour wording.
- Colleague can read shared purchases but cannot correct/cancel another person's purchase; no staff bulk/deactivate controls.
- Financial history fits mobile and current desktop viewport; no browser runtime errors on the tested staff flows.

The final script removes captured synthetic records/accounts/uploads and labels its audit activity. Screenshots were inspected for the tested phone and desktop layouts.

## Issues found and addressed
- Optional-phone RPC changes initially still hit the old required-phone CHECK constraint; fixed and retested.
- Quick-entry item selection could occur before the last-price read completed, leaving price blank; selection now waits for price loading, and the workflow passed.
- Purchase-form JSX and nullable line-total type errors were repaired; the latest application check reports **build OK**.
- Initial test failures also exposed incorrect selectors, missing readback waits, and test-script errors; corrected before the final passing screen run. They were not counted as passed.

## Phase B checklist
| Requirement | Status |
|---|---|
| Supplier/item creation and optional supplier phone | **Passed through screens** |
| Supplier-scoped invoice duplicate rule | **Passed in earlier database run; cross-supplier screen test outstanding** |
| Multi-line purchases and quick entry | **Passed through screens** |
| Count required on every new purchase line; never prefilled | **Passed through screens** |
| Prior price, confirmation, ≥5% highlight, normalization | **Passed on tested English flows** |
| Line-total override and reason, original calculated total | **Passed through screens** |
| Purchases/payments/returns and running ledger | **Passed through screens for tested scenarios** |
| Matching payment warning and legitimate-repeat confirmation | **Passed through screens** |
| Duplicate purchase comparison | **Passed through screens; confirm-to-save repeat purchase not separately screen-tested** |
| Transaction retry after lost committed response | **Passed through screens for payments; purchase retries passed in earlier database run** |
| All financial correction reasons and original history | **Passed through screens for purchase/payment/return; opening correction owner-screen test outstanding** |
| Staff own/colleague and 48-hour correction permissions | **Screen colleague check and unit boundary checks passed; earlier database checks passed** |
| Cancellation request/history | **Passed through staff screen; owner approval/rejection screen tests outstanding** |
| Receipt draft/save/open | **Passed through payment screen** |
| Offline draft, Stay/Discard, repeated-failure audit | **Passed through tested staff screens** |
| Opening balance and reported balance checks | **Implemented; owner-screen verification outstanding** |
| Disable/reactivate with debt and pending-purchase decision | **Implemented; owner-screen verification outstanding** |
| Partial/multiple allocations and reallocation | **Implemented; owner-screen verification outstanding** |
| Unused delete, unit lock, owner rename and complete bulk edits | **Implemented; owner-screen verification outstanding** |
| Search/filter/sort | **Implemented; reference filtering tested; complete filter/sort matrix outstanding** |
| Photo compression, 5MB/type rejection, camera and correction replacement | **Implemented; exhaustive screen testing outstanding** |
| Arabic/French, dark mode and all phone forms | **Implemented; full language/theme/device matrix outstanding** |

## Known limitations and outstanding work
- **Phase B remains open** until owner-only workflows can be tested through a normal signed-in owner session. Owner account recovery still needs a real inbox; no recovery email was sent as part of these screen tests.
- Five-failure/15-minute lockout covers the application username login. Direct sign-in-service calls can bypass the counter. No paid feature was enabled and no additional service purchased.
- Session “last activity” remains last token refresh, not every click.
- Purchase/payment/return histories now fetch sequential batches of at most 500 rows, ordered by effective date, creation time and unique ID, until an empty batch. A later request failure rejects the entire retrieval rather than returning a partial history. Existing mappings, totals, screens and filters are unchanged. Focused tests on 2026-12-11: 12 mocked retrieval checks passed, including 1,205 tied-date records for each history, exact batch boundaries, empty histories, smaller service caps and later-batch failures; 5 existing correction-eligibility tests also passed. Compilation reported build OK. No live large-history screen test was run and no business records or accounts were created for this increment.
- Complete history still accumulates in browser memory; server-side search and large-scale performance verification remain open. Unique ordering stabilizes an unchanged dataset, but separate range requests are not a transactional snapshot: concurrent insertions, deletions or date corrections can shift offsets during retrieval. This increment does not guarantee snapshot consistency under concurrent changes.
- Local drafts depend on browser storage availability/quota. If browser storage is unavailable, current input stays editable but reload preservation is not guaranteed. Uploaded files left by a failed pre-record upload can become orphaned; no automatic orphan-cleanup schedule was introduced.
- Owner cancellation decision queues, notification centre/preferences, audit screen and its visible test-label integration are still Phase D. Phase B stores their records; it does not claim those later-phase screens exist.
- Stock sessions and stock history are Phase C; PDFs/reports/global search/walkthrough remain Phase D; archive/backup/restore remain Phase E, including the daily 04:00 Tunisia-time Google Drive archive.

**Next required verification:** sign in normally as the owner and exercise opening/correction, discrepancy verification, allocations/reallocation, supplier state/pending decisions, catalogue bulk/delete/history locks, and owner cancellation outcomes before accepting Phase B. Do not start Phase C yet.
