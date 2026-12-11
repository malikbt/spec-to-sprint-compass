<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## DayDay architecture rules
- The original DayDay specification plus the approved plan in `.lovable/plan/` are the source of truth; build phase by phase (A→E) and never drop requirements.
- Roles live only in `public.user_roles` (enum owner/staff, single-owner unique index); check with `has_role()` / `is_owner()`, never from profile or client state — prevents privilege escalation.
- Every protected RLS policy must include `public.is_active_session()` so disabling an account or deleting its session cuts access at the next request.
- App roles get SELECT only on Phase A tables; all writes go through server functions (service role after an owner/active check) or narrow security-definer RPCs — the database is the enforcement layer, not the UI.
- `audit_log` is append-only (triggers block update/delete/truncate); write it via `write_audit` from server code only.
- Staff sign in with a username mapped to `<username>@dayday.internal`; the owner signs in with a username mapped server-side to a real email. Sign-in goes through `signInWithUsername` so the 5-failure/15-minute lockout applies.
- UI strings go through `src/lib/i18n.tsx` (ar RTL default, fr, en); never hardcode user-facing text.
- Forms use `useFormDraft` (never store passwords), `OfflineBanner`, disabled save while offline, and `UnsavedChangesGuard` (Stay/Discard only). A save is shown as successful only after the server confirms.
- Money uses `numeric(14,3)` and client-generated transaction UUIDs with unique constraints (Phase B onward).
- `tests/e2e/phase_a_e2e.py` needs a database with no owner and synthetic accounts that are deleted afterwards.

- Financial screens share typed record query options and one save/confirmation flow; database RPCs remain the sole financial authority.
- Financial record histories use bounded range requests ordered by effective_date, created_at and unique id; continue until an empty batch and propagate failures so service row caps never silently truncate a successful result.
- Persist attachment drafts in IndexedDB alongside account-scoped text drafts; clear both on logout to avoid cross-account exposure.
- Historical synthetic audit events have append-only companion labels, never edits to the original audit log, so test provenance remains explicit.
- Browser tests use synthetic staff credentials through normal username sign-in; never generate owner sign-in links or weaken active-session validation for tests.
- Account creation returns a safe password-rejection result for translated form feedback; keep provider password protection and automatic Staff assignment unchanged.
