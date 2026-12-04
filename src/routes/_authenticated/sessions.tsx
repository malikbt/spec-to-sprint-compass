import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { OwnerOnly } from "@/components/app-shell";
import { useI18n } from "@/lib/i18n";
import { useSession } from "@/hooks/use-session";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/sessions")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { title: "Active sessions — DayDay" }, { name: "description", content: "Review and revoke sign-in sessions." }, { property: "og:title", content: "Active sessions — DayDay" }, { property: "og:description", content: "Review and revoke sign-in sessions." }] }),
  component: () => (
    <OwnerOnly>
      <SessionsPage />
    </OwnerOnly>
  ),
});

function shortAgent(ua: string | null) {
  if (!ua) return "—";
  const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const os = /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Windows/.test(ua) ? "Windows" : /Mac OS/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "";
  return `${browser}${os ? " · " + os : ""}`;
}

function currentSessionId(token?: string) {
  try {
    return token ? (JSON.parse(atob((token.split(".")[1] ?? "").replace(/-/g, "+").replace(/_/g, "/"))).session_id as string) : null;
  } catch {
    return null;
  }
}

function SessionsPage() {
  const { t } = useI18n();
  const { session } = useSession();
  const qc = useQueryClient();
  const mine = currentSessionId(session?.access_token);
  const q = useQuery({
    queryKey: ["sessions"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("owner_list_sessions");
      if (error) throw error;
      return data;
    },
  });

  async function revoke(id: string) {
    const { error } = await supabase.rpc("owner_revoke_session", { _session_id: id });
    if (error) { toast.error(t("error")); return; }
    toast.success(t("sessionRevoked"));
    qc.invalidateQueries({ queryKey: ["sessions"] });
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{t("sessions")}</h1>
      <p className="text-xs text-muted-foreground">{t("lastActivityNote")}</p>
      {q.isLoading ? (
        <p className="text-muted-foreground">{t("loading")}</p>
      ) : !q.data?.length ? (
        <p className="text-muted-foreground">{t("noSessions")}</p>
      ) : (
        <ul className="divide-y rounded-xl border bg-card">
          {q.data.map((s) => (
            <li key={s.session_id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
              <div className="space-y-0.5">
                <div className="font-medium">
                  {s.display_name} <span className="text-muted-foreground" dir="ltr">@{s.username}</span>
                  {s.session_id === mine && <span className="ms-2 rounded bg-accent px-2 py-0.5 text-xs">{t("thisDevice")}</span>}
                </div>
                <div className="text-muted-foreground">{t("device")}: {shortAgent(s.user_agent)}</div>
                <div className="text-muted-foreground">{t("loginTime")}: {new Date(s.created_at).toLocaleString()}</div>
                <div className="text-muted-foreground">{t("lastActivity")}: {new Date(s.last_refreshed_at).toLocaleString()}</div>
              </div>
              {s.session_id !== mine && (
                <Button size="sm" variant="destructive" onClick={() => revoke(s.session_id)}>{t("revoke")}</Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
