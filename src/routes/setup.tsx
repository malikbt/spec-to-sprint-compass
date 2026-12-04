import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthCard } from "@/components/auth-card";
import { FieldError, OfflineBanner } from "@/components/form-tools";
import { useI18n } from "@/lib/i18n";
import { useOnline } from "@/hooks/use-online";
import { isValidPassword, isValidUsername } from "@/lib/auth-logic";
import { getSetupStatus, setupOwner } from "@/lib/auth.functions";

export const Route = createFileRoute("/setup")({
  head: () => ({
    meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, 
      { title: "Setup — DayDay" },
      { name: "description", content: "Create the DayDay owner account." },
      { property: "og:title", content: "Setup — DayDay" },
      { property: "og:description", content: "Create the DayDay owner account." },
    ],
  }),
  component: SetupPage,
});

function SetupPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const online = useOnline();
  const status = useServerFn(getSetupStatus);
  const create = useServerFn(setupOwner);
  const [f, setF] = useState({ username: "", displayName: "", email: "", password: "", confirm: "" });
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    status().then((s) => { if (s.ownerExists) void navigate({ to: "/login", replace: true }); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const errors = {
    username: !isValidUsername(f.username) ? t("invalidUsername") : null,
    displayName: !f.displayName.trim() ? t("required") : null,
    email: !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email) ? t("invalidEmail") : null,
    password: !isValidPassword(f.password) ? t("passwordRule") : null,
    confirm: f.confirm !== f.password ? t("passwordsDiffer") : null,
  };
  const valid = Object.values(errors).every((e) => !e);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (!valid) return;
    setBusy(true);
    setErr(null);
    try {
      await create({ data: { username: f.username, displayName: f.displayName, email: f.email, password: f.password } });
      toast.success(t("setupDone"));
      navigate({ to: "/login", replace: true });
    } catch (e) {
      setErr(e instanceof Error ? e.message : t("error"));
    } finally {
      setBusy(false);
    }
  }

  const field = (k: keyof typeof f, label: string, type = "text", hint?: string) => (
    <div>
      <Label htmlFor={k}>{label}</Label>
      <Input id={k} type={type} dir={k === "displayName" ? undefined : "ltr"} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} onBlur={() => setTouched(true)} className="mt-1" />
      {hint && !touched && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      {touched && <FieldError msg={errors[k]} />}
    </div>
  );

  return (
    <AuthCard title={t("setupTitle")} intro={t("setupIntro")}>
      <form onSubmit={submit} className="space-y-4">
        <OfflineBanner />
        {field("username", t("username"))}
        {field("displayName", t("displayName"))}
        {field("email", t("recoveryEmail"), "email")}
        {field("password", t("password"), "password", t("passwordRule"))}
        {field("confirm", t("confirmPassword"), "password")}
        {err && <p role="alert" className="text-sm text-destructive">{err}</p>}
        <Button type="submit" className="w-full" disabled={busy || !online}>
          {t("createOwner")}
        </Button>
      </form>
    </AuthCard>
  );
}
