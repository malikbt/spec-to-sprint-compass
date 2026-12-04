import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError, OfflineBanner } from "@/components/form-tools";
import { useI18n } from "@/lib/i18n";
import { useOnline } from "@/hooks/use-online";
import { useSession } from "@/hooks/use-session";
import { isValidPassword } from "@/lib/auth-logic";
import { changeOwnPassword } from "@/lib/auth.functions";

export const Route = createFileRoute("/_authenticated/change-password")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { title: "Change password — DayDay" }, { name: "description", content: "Change your DayDay password." }, { property: "og:title", content: "Change password — DayDay" }, { property: "og:description", content: "Change your DayDay password." }] }),
  component: ChangePassword,
});

function ChangePassword() {
  const { t } = useI18n();
  const { me } = useSession();
  const online = useOnline();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const change = useServerFn(changeOwnPassword);
  const [cur, setCur] = useState("");
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  // Leave only once the refreshed account status is committed, so the forced-change guard does not bounce back.
  useEffect(() => {
    if (done && me && !me.mustChangePassword) navigate({ to: "/dashboard", replace: true });
  }, [done, me, navigate]);
  const pwErr = !isValidPassword(pw) ? t("passwordRule") : null;
  const cErr = pw !== confirm ? t("passwordsDiffer") : null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (pwErr || cErr || !cur) return;
    setBusy(true);
    try {
      await change({ data: { currentPassword: cur, newPassword: pw } });
      await qc.cancelQueries({ queryKey: ["me"] });
      await qc.refetchQueries({ queryKey: ["me"] });
      toast.success(t("passwordSaved"));
      setDone(true);
    } catch {
      toast.error(t("error"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-sm">
      <h1 className="text-xl font-semibold">{t("mustChangeTitle")}</h1>
      {me?.mustChangePassword && <p className="mt-1 text-sm text-muted-foreground">{t("mustChangeIntro")}</p>}
      <form onSubmit={submit} className="mt-5 space-y-4">
        <OfflineBanner />
        <div>
          <Label htmlFor="cur">{t("currentPassword")}</Label>
          <Input id="cur" type="password" dir="ltr" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} className="mt-1" />
          {touched && !cur && <FieldError msg={t("required")} />}
        </div>
        <div>
          <Label htmlFor="pw">{t("newPassword")}</Label>
          <Input id="pw" type="password" dir="ltr" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} className="mt-1" />
          {touched ? <FieldError msg={pwErr} /> : <p className="mt-1 text-xs text-muted-foreground">{t("passwordRule")}</p>}
        </div>
        <div>
          <Label htmlFor="c">{t("confirmPassword")}</Label>
          <Input id="c" type="password" dir="ltr" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="mt-1" />
          {touched && <FieldError msg={cErr} />}
        </div>
        <Button type="submit" className="w-full" disabled={busy || !online}>{t("savePassword")}</Button>
      </form>
    </div>
  );
}
