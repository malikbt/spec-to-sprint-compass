# DayDay roadmap
Source of truth: the original DayDay specification + approved plan (.lovable/plan/).

- [x] Phase A — Foundation (approved by owner as completed milestone)
- [ ] Phase B — Financial ledger (in progress)
  - [ ] B1 Database: suppliers, items, opening balances, verifications, purchases, lines, payments, allocations, returns, corrections, cancellations, notifications (stored), attachments
  - [ ] B2 Server rules: warnings, idempotency, 48-hour corrections, permissions, ledger/balance
  - [ ] B3 Automated tests: purchases, payments, returns, duplicates, corrections, permissions, acceptance tests 1–12, 19–23, 25–27
  - [ ] B4 Screens: suppliers, items, purchases (standard + quick), payments, returns, histories, corrections, attachments
  - [x] Owner decisions: optional supplier phone; supplier-scoped invoice duplicates; confirmable duplicate payments; mandatory financial correction reasons
  - [x] Verified historical QB audit labels and no temporary owner sessions remain (original owner session also absent; reason untraced)
  - [x] Staff screen tests: 49 passed, including readback, offline drafts, Stay/Discard, repeated-failure audit, receipts and lost-response retry
  - [ ] Owner-only screen tests — blocked: consented test token lacks active-session ID; needs normal owner sign-in
  - [ ] Complete history pagination at scale and remaining filter/language/attachment test matrix
    - [x] Bounded purchase/payment/return retrieval with unique ordering; 12 focused mocked retrieval tests passed (live large-history screen verification remains open)
  - [x] B5 Results and limitations documented in docs/phase-b-results.md; Phase B not declared complete
- [ ] Phase C — Operational stock (blocked: waits on owner review of Phase B)
- [ ] Phase D — Controls, reports, exports
- [ ] Phase E — Backup, Google Drive archive, recovery, hardening

## Open items kept explicitly (from Phase A)
- Test owner password recovery with a real inbox (needs the owner's real mailbox).
- [x] Automated Stay / Discard checks passed through staff purchase forms.
- [x] Three failed staff payment saves created the repeated-failure audit event.
- Known security limitation: direct sign-in calls bypass the 5-failure lockout; the full fix is a paid feature — not enabled without owner approval.
- Tunisian Arabic wording needs native review.
