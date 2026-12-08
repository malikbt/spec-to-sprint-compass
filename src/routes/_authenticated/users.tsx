import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FieldError, OfflineBanner, UnsavedChangesGuard } from "@/components/form-tools";
import { OwnerOnly } from "@/components/app-shell";
import { useI18n } from "@/lib/i18n";
import { useOnline } from "@/hooks/use-online";
import { useSession } from "@/hooks/use-session";
import { useFormDraft } from "@/hooks/use-form-draft";
import { isValidPassword, isValidUsername } from "@/lib/auth-logic";
import { supabase } from "@/integrations/supabase/client";
import { createStaffAccount, resetStaffPassword, setUserActive } from "@/lib/auth.functions";

export const Route = createFileRoute("/_authenticated/users")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { title: "Users — DayDay" }, { name: "description", content: "Manage DayDay staff accounts." }, { property: "og:title", content: "Users — DayDay" }, { property: "og:description", content: "Manage DayDay staff accounts." }] }),
  component: () => (
    <OwnerOnly>
      <UsersPage />
    </OwnerOnly>
  ),
});

interface Row { id: string; username: string; display_name: string; is_active: boolean; must_change_password: boolean; role: string }

function UsersPage() {
  const { t } = useI18n();
  const { me } = useSession();
  const qc = useQueryClient();
  const online = useOnline();
  const setActive = useServerFn(setUserActive);
  const [adding, setAdding] = useState(false);
  const [confirmUser, setConfirmUser] = useState<Row | null>(null);
  const [resetUser, setResetUser] = useState<Row | null>(null);

  const users = useQuery({
    queryKey: ["users"],
    queryFn: async (): Promise<Row[]> => {
      const [{ data: p, error }, { data: r }] = await Promise.all([
        supabase.from("profiles").select("id, username, display_name, is_active, must_change_password").order("created_at"),
        supabase.from("user_roles").select("user_id, role"),
      ]);
      if (error) throw error;
      return (p ?? []).map((x) => ({ ...x, role: r?.find((y) => y.user_id === x.id)?.role ?? "staff" }));
    },
  });

  async function toggle(u: Row, active: boolean) {
    try {
      await setActive({ data: { userId: u.id, active } });
      toast.success(active ? t("accountEnabled") : t("accountDisabled"));
      qc.invalidateQueries({ queryKey: ["users"] });
    } catch {
      toast.error(t("error"));
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{t("users")}</h1>
        <Button onClick={() => setAdding(true)} disabled={!online}>{t("addStaff")}</Button>
      </div>
      <OfflineBanner />
      {users.isLoading ? (
        <p className="text-muted-foreground">{t("loading")}</p>
      ) : (
        <ul className="divide-y rounded-xl border bg-card">
          {users.data?.map((u) => (
            <li key={u.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <div className="font-medium">{u.display_name}</div>
                <div className="text-sm text-muted-foreground" dir="ltr">@{u.username}</div>
                <div className="mt-1 flex flex-wrap gap-1 text-xs">
                  <span className="rounded bg-muted px-2 py-0.5">{u.role === "owner" ? t("owner") : t("staff")}</span>
                  <span className={`rounded px-2 py-0.5 ${u.is_active ? "bg-accent" : "bg-destructive/15 text-destructive"}`}>{u.is_active ? t("active") : t("disabled")}</span>
                  {u.must_change_password && <span className="rounded bg-warning/20 px-2 py-0.5">{t("mustChange")}</span>}
                </div>
              </div>
              {u.id !== me?.id && u.role !== "owner" && (
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" disabled={!online} onClick={() => setResetUser(u)}>{t("resetPassword")}</Button>
                  {u.is_active ? (
                    <Button size="sm" variant="destructive" disabled={!online} onClick={() => setConfirmUser(u)}>{t("disable")}</Button>
                  ) : (
                    <Button size="sm" variant="outline" disabled={!online} onClick={() => toggle(u, true)}>{t("enable")}</Button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <AlertDialog open={!!confirmUser} onOpenChange={(o) => !o && setConfirmUser(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("disable")}</AlertDialogTitle>
            <AlertDialogDescription>{t("confirmDisable", { name: confirmUser?.display_name ?? "" })}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (confirmUser) toggle(confirmUser, false); setConfirmUser(null); }}>{t("disable")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t("addStaff")}</DialogTitle></DialogHeader>
          {adding && <AddStaffForm onDone={() => { setAdding(false); qc.invalidateQueries({ queryKey: ["users"] }); }} />}
        </DialogContent>
      </Dialog>

      <Dialog open={!!resetUser} onOpenChange={(o) => !o && setResetUser(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t("resetPassword")} — {resetUser?.display_name}</DialogTitle></DialogHeader>
          {resetUser && <ResetForm user={resetUser} onDone={() => { setResetUser(null); qc.invalidateQueries({ queryKey: ["users"] }); }} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AddStaffForm({ onDone }: { onDone: () => void }) {
  const { t } = useI18n();
  const online = useOnline();
  const create = useServerFn(createStaffAccount);
  // Draft keeps name fields on this device; the password is never stored.
  const draft = useFormDraft("add-staff", { username: "", displayName: "" });
  const [pw, setPw] = useState("");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const errors = {
    username: !isValidUsername(draft.values.username) ? t("invalidUsername") : null,
    displayName: !draft.values.displayName.trim() ? t("required") : null,
    pw: !isValidPassword(pw) ? t("passwordRule") : null,
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (Object.values(errors).some(Boolean)) return;
    setBusy(true);
    setErr(null);
    try {
      const result = await create({ data: { username: draft.values.username, displayName: draft.values.displayName, temporaryPassword: pw } });
      if (result.error === "PASSWORD_REJECTED") {
        setErr(t("passwordRejected"));
        return;
      }
      draft.clear();
      toast.success(t("staffCreated"));
      onDone();
    } catch (e) {
      setErr(e instanceof Error && e.message.includes("USERNAME_TAKEN") ? t("usernameTaken") : t("error"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-sm text-muted-foreground">{t("staffAccountHint")}</p>
      <UnsavedChangesGuard when={draft.dirty && !busy} onDiscard={draft.clear} />
      <OfflineBanner />
      <div>
        <Label htmlFor="su">{t("username")}</Label>
        <Input id="su" dir="ltr" autoCapitalize="none" value={draft.values.username} onChange={(e) => draft.update({ username: e.target.value })} onBlur={() => setTouched(true)} className="mt-1" />
        {touched && <FieldError msg={errors.username} />}
      </div>
      <div>
        <Label htmlFor="sd">{t("displayName")}</Label>
        <Input id="sd" value={draft.values.displayName} onChange={(e) => draft.update({ displayName: e.target.value })} className="mt-1" />
        {touched && <FieldError msg={errors.displayName} />}
      </div>
      <div>
        <Label htmlFor="sp">{t("temporaryPassword")}</Label>
        <Input id="sp" type="text" dir="ltr" autoComplete="off" value={pw} onChange={(e) => setPw(e.target.value)} className="mt-1" />
        <p className="mt-1 text-xs text-muted-foreground">{t("tempPasswordHint")}</p>
        {touched && <FieldError msg={errors.pw} />}
      </div>
      {err && <p role="alert" className="text-sm text-destructive">{err}</p>}
      <Button type="submit" className="w-full" disabled={busy || !online}>{t("create")}</Button>
    </form>
  );
}

function ResetForm({ user, onDone }: { user: Row; onDone: () => void }) {
  const { t } = useI18n();
  const online = useOnline();
  const reset = useServerFn(resetStaffPassword);
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const bad = !isValidPassword(pw);
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (bad) return;
        setBusy(true);
        try {
          await reset({ data: { userId: user.id, temporaryPassword: pw } });
          toast.success(t("passwordReset"));
          onDone();
        } catch {
          toast.error(t("error"));
        } finally {
          setBusy(false);
        }
      }}
    >
      <div>
        <Label htmlFor="rp">{t("temporaryPassword")}</Label>
        <Input id="rp" dir="ltr" autoComplete="off" value={pw} onChange={(e) => setPw(e.target.value)} className="mt-1" />
        <p className="mt-1 text-xs text-muted-foreground">{t("passwordRule")} {t("tempPasswordHint")}</p>
      </div>
      <Button type="submit" className="w-full" disabled={busy || bad || !online}>{t("resetPassword")}</Button>
    </form>
  );
}
