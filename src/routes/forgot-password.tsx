import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthCard } from "@/components/auth-card";
import { OfflineBanner } from "@/components/form-tools";
import { useI18n } from "@/lib/i18n";
import { useOnline } from "@/hooks/use-online";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({
    meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, 
      { title: "Password recovery — DayDay" },
      { name: "description", content: "Owner password recovery for DayDay." },
      { property: "og:title", content: "Password recovery — DayDay" },
      { property: "og:description", content: "Owner password recovery for DayDay." },
    ],
  }),
  component: ForgotPage,
});

function ForgotPage() {
  const { t } = useI18n();
  const online = useOnline();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.endsWith("@dayday.internal")) return setErr(t("invalidEmail"));
    setBusy(true);
    setErr(null);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setBusy(false);
    if (error) setErr(t("error"));
    else setSent(true);
  }

  return (
    <AuthCard title={t("forgotTitle")} intro={t("forgotIntro")}>
      {sent ? (
        <p className="text-sm">{t("linkSent")}</p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <OfflineBanner />
          <div>
            <Label htmlFor="email">{t("recoveryEmail")}</Label>
            <Input id="email" type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1" />
          </div>
          {err && <p role="alert" className="text-sm text-destructive">{err}</p>}
          <Button type="submit" className="w-full" disabled={busy || !online}>
            {t("sendLink")}
          </Button>
        </form>
      )}
      <Link to="/login" className="mt-4 block text-center text-sm text-muted-foreground hover:underline">
        {t("backToLogin")}
      </Link>
    </AuthCard>
  );
}
