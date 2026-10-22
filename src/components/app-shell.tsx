import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { Home, LogOut, MonitorSmartphone, Settings, Users } from "lucide-react";
import { BrandMark } from "./brand";
import { useSession } from "@/hooks/use-session";
import { useI18n } from "@/lib/i18n";

export function AppShell({ children }: { children: ReactNode }) {
  const { me, meLoading, session, ready, signOut } = useSession();
  const { t } = useI18n();
  const navigate = useNavigate();
  const loc = useLocation();

  useEffect(() => {
    if (ready && !session) navigate({ to: "/login", replace: true });
  }, [ready, session, navigate]);

  // Forced password change comes before anything else.
  useEffect(() => {
    if (me?.mustChangePassword && loc.pathname !== "/change-password") navigate({ to: "/change-password", replace: true });
  }, [me?.mustChangePassword, loc.pathname, navigate]);

  if (!ready || meLoading || !me) {
    return <div className="flex min-h-screen items-center justify-center text-muted-foreground">{t("loading")}</div>;
  }

  const nav = [
    { to: "/dashboard" as const, label: t("dashboard"), icon: Home },
    ...(me.role === "owner"
      ? [
          { to: "/users" as const, label: t("users"), icon: Users },
          { to: "/sessions" as const, label: t("sessions"), icon: MonitorSmartphone },
        ]
      : []),
    { to: "/settings" as const, label: t("settings"), icon: Settings },
  ];
  const locked = me.mustChangePassword;

  return (
    <div className="min-h-screen bg-background pb-20 md:pb-0">
      <header className="sticky top-0 z-20 border-b bg-card/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4">
          <Link to="/dashboard"><BrandMark /></Link>
          {!locked && (
            <nav className="hidden gap-1 md:flex">
              {nav.map((n) => (
                <Link key={n.to} to={n.to} className="rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted" activeProps={{ className: "bg-accent text-accent-foreground font-medium" }}>
                  {n.label}
                </Link>
              ))}
            </nav>
          )}
          <div className="flex items-center gap-2 text-sm">
            <span className="hidden text-muted-foreground sm:inline">
              {me.displayName} · {me.role === "owner" ? t("owner") : t("staff")}
            </span>
            <button onClick={() => signOut().then(() => navigate({ to: "/login", replace: true }))} className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-muted-foreground hover:bg-muted" aria-label={t("signOut")}>
              <LogOut className="size-4" />
              <span className="hidden sm:inline">{t("signOut")}</span>
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
      {!locked && (
        <nav className="fixed inset-x-0 bottom-0 z-20 grid border-t bg-card md:hidden" style={{ gridTemplateColumns: `repeat(${nav.length}, 1fr)` }}>
          {nav.map((n) => (
            <Link key={n.to} to={n.to} className="flex flex-col items-center gap-0.5 py-2 text-xs text-muted-foreground" activeProps={{ className: "text-foreground font-medium" }}>
              <n.icon className="size-5" />
              {n.label}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}

export function OwnerOnly({ children }: { children: ReactNode }) {
  const { me } = useSession();
  const { t } = useI18n();
  if (me?.role !== "owner") return <p className="text-muted-foreground">{t("ownerOnly")}</p>;
  return <>{children}</>;
}
