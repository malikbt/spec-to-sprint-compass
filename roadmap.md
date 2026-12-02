# DayDay roadmap
Source of truth: the original DayDay specification + approved plan (.lovable/plan/).

- [x] Phase A — Foundation (approved by owner as completed milestone)
- [ ] Phase B — Financial ledger (in progress)
  - [ ] B1 Database: suppliers, items, opening balances, verifications, purchases, lines, payments, allocations, returns, corrections, cancellations, notifications (stored), attachments
  - [ ] B2 Server rules: warnings, idempotency, 48-hour corrections, permissions, ledger/balance
  - [ ] B3 Automated tests: purchases, payments, returns, duplicates, corrections, permissions, acceptance tests 1–12, 19–23, 25–27
  - [ ] B4 Screens: suppliers, items, purchases (standard + quick), payments, returns, histories, corrections, attachments
  - [ ] Owner decisions: optional supplier phone; supplier-scoped invoice duplicates; confirmable duplicate payments; mandatory financial correction reasons
  - [ ] Verify historical QB audit identification and temporary owner session cleanup before screen testing
  - [ ] Actual screen workflow tests, including financial readback, offline drafts, and Stay / Discard
  - [ ] B5 Report Phase B test results + limitations to owner (blocks Phase C)
- [ ] Phase C — Operational stock (blocked: waits on owner review of Phase B)
- [ ] Phase D — Controls, reports, exports
- [ ] Phase E — Backup, Google Drive archive, recovery, hardening

## Open items kept explicitly (from Phase A)
- Test owner password recovery with a real inbox (needs the owner's real mailbox).
- Complete automated testing of the unsaved-changes prompt (Stay / Discard).
- Verify the repeated-failure (3x) audit requirement once a screen uses it (Phase B forms).
- Known security limitation: direct sign-in calls bypass the 5-failure lockout; the full fix is a paid feature — not enabled without owner approval.
- Tunisian Arabic wording needs native review.
