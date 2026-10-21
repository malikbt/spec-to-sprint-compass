import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { useI18n, type Lang } from "@/lib/i18n";
import { useTheme, type ThemePref } from "@/lib/theme";
import { clearAllDrafts } from "@/hooks/use-form-draft";

export interface Me {
  id: string;
  username: string;
  displayName: string;
  role: "owner" | "staff";
  mustChangePassword: boolean;
  language: Lang;
  theme: ThemePref;
}

interface SessionCtx {
  session: Session | null;
  ready: boolean;
  me: Me | null;
  meLoading: boolean;
  signOut: () => Promise<void>;
}
const Ctx = createContext<SessionCtx | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const qc = useQueryClient();
  const { setLang } = useI18n();
  const { setTheme } = useTheme();

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === "SIGNED_OUT") {
        qc.cancelQueries();
        qc.clear();
        clearAllDrafts();
      }
    });
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    return () => sub.subscription.unsubscribe();
  }, [qc]);

  const uid = session?.user.id;
  const meQuery = useQuery({
    queryKey: ["me", uid],
    enabled: !!uid,
    refetchOnWindowFocus: true,
    refetchInterval: 60_000,
    queryFn: async (): Promise<Me | null> => {
      const [{ data: p, error }, { data: r }] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", uid!).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", uid!),
      ]);
      if (error) throw error;
      // Row-level rules hide the profile when the account is disabled or the session was revoked.
      if (!p || !p.is_active) return null;
      const role = r?.some((x) => x.role === "owner") ? "owner" : "staff";
      return {
        id: p.id,
        username: p.username,
        displayName: p.display_name,
        role,
        mustChangePassword: p.must_change_password,
        language: p.language as Lang,
        theme: p.theme as ThemePref,
      };
    },
  });

  // Apply remembered per-user preferences once loaded.
  const me = meQuery.data ?? null;
  useEffect(() => {
    if (me) {
      setLang(me.language);
      setTheme(me.theme);
    }
  }, [me?.id, me?.language, me?.theme, setLang, setTheme]);

  // Access withdrawn: sign this device out.
  useEffect(() => {
    if (uid && meQuery.isFetched && !meQuery.isFetching && meQuery.data === null) {
      sessionStorage.setItem("dayday.sessionEnded", "1");
      supabase.auth.signOut({ scope: "local" });
    }
  }, [uid, meQuery.isFetched, meQuery.isFetching, meQuery.data]);

  const signOut = async () => {
    await qc.cancelQueries();
    qc.clear();
    clearAllDrafts();
    await supabase.auth.signOut();
  };

  return (
    <Ctx.Provider value={{ session, ready, me, meLoading: !!uid && meQuery.isLoading, signOut }}>
      {children}
    </Ctx.Provider>
  );
}

export function useSession() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useSession outside provider");
  return c;
}
