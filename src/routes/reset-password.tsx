import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthCard } from "@/components/auth-card";
import { FieldError } from "@/components/form-tools";
import { useI18n } from "@/lib/i18n";
import { isValidPassword } from "@/lib/auth-logic";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, 
      { title: "New password — DayDay" },
      { name: "description", content: "Set a new DayDay owner password." },
      { property: "og:title", content: "New password — DayDay" },
      { property: "og:description", content: "Set a new DayDay owner password." },
    ],
  }),
  component: ResetPage,
});

function ResetPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [recovery, setRecovery] = useState(false);
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (window.location.hash.includes("type=recovery")) setRecovery(true);
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const pwErr = !isValidPassword(pw) ? t("passwordRule") : null;
  const cErr = pw !== confirm ? t("passwordsDiffer") : null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (pwErr || cErr) return;
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) { toast.error(t("error")); return; }
    toast.success(t("passwordSaved"));
    navigate({ to: "/dashboard", replace: true });
  }

  return (
    <AuthCard title={t("resetTitle")}>
      {!recovery ? (
        <p className="text-sm text-muted-foreground">{t("waitingRecovery")}</p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <div>
            <Label htmlFor="pw">{t("newPassword")}</Label>
            <Input id="pw" type="password" dir="ltr" value={pw} onChange={(e) => setPw(e.target.value)} className="mt-1" />
            {touched && <FieldError msg={pwErr} />}
          </div>
          <div>
            <Label htmlFor="c">{t("confirmPassword")}</Label>
            <Input id="c" type="password" dir="ltr" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="mt-1" />
            {touched && <FieldError msg={cErr} />}
          </div>
          <Button type="submit" className="w-full" disabled={busy}>
            {t("savePassword")}
          </Button>
        </form>
      )}
    </AuthCard>
  );
}
