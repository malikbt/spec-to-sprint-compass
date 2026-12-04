import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthCard } from "@/components/auth-card";
import { OfflineBanner } from "@/components/form-tools";
import { useI18n } from "@/lib/i18n";
import { useSession } from "@/hooks/use-session";
import { useOnline } from "@/hooks/use-online";
import { supabase } from "@/integrations/supabase/client";
import { getSetupStatus, signInWithUsername } from "@/lib/auth.functions";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, 
      { title: "Sign in — DayDay" },
      { name: "description", content: "Sign in to DayDay." },
      { property: "og:title", content: "Sign in — DayDay" },
      { property: "og:description", content: "Sign in to DayDay." },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const { t } = useI18n();
  const { session, ready } = useSession();
  const navigate = useNavigate();
  const online = useOnline();
  const signIn = useServerFn(signInWithUsername);
  const setupStatus = useServerFn(getSetupStatus);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (sessionStorage.getItem("dayday.sessionEnded")) {
      sessionStorage.removeItem("dayday.sessionEnded");
      setErr(t("sessionEnded"));
    }
    setupStatus().then((s) => {
      if (!s.ownerExists) navigate({ to: "/setup", replace: true });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (ready && session) navigate({ to: "/dashboard", replace: true });
  }, [ready, session, navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!username.trim() || !password) return setErr(t("required"));
    setBusy(true);
    setErr(null);
    try {
      const r = await signIn({ data: { username, password } });
      if (!r.ok) {
        if (r.reason === "locked")
          setErr(t("lockedLogin", { time: new Date(r.lockedUntil!).toLocaleTimeString() }));
        else if (r.reason === "disabled") setErr(t("disabledLogin"));
        else setErr(t("invalidLogin"));
        return;
      }
      const { error } = await supabase.auth.setSession({ access_token: r.accessToken, refresh_token: r.refreshToken });
      if (error) throw error;
      navigate({ to: "/dashboard", replace: true });
    } catch {
      setErr(t("error"));
    } finally {
      setBusy(false);
      setPassword("");
    }
  }

  return (
    <AuthCard title={t("signIn")} intro={t("tagline")}>
      <form onSubmit={submit} className="space-y-4">
        <OfflineBanner />
        <div>
          <Label htmlFor="username">{t("username")}</Label>
          <Input id="username" autoComplete="username" autoCapitalize="none" dir="ltr" value={username} onChange={(e) => setUsername(e.target.value)} className="mt-1" />
        </div>
        <div>
          <Label htmlFor="password">{t("password")}</Label>
          <Input id="password" type="password" autoComplete="current-password" dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1" />
        </div>
        {err && <p role="alert" className="text-sm text-destructive">{err}</p>}
        <Button type="submit" className="w-full" disabled={busy || !online}>
          {busy ? t("signingIn") : t("signIn")}
        </Button>
        <Link to="/forgot-password" className="block text-center text-sm text-muted-foreground underline-offset-4 hover:underline">
          {t("forgotPassword")}
        </Link>
      </form>
    </AuthCard>
  );
}
