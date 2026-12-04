import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { LANGS, useI18n, type Lang } from "@/lib/i18n";
import { useTheme, type ThemePref } from "@/lib/theme";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { title: "Settings — DayDay" }, { name: "description", content: "Language and appearance." }, { property: "og:title", content: "Settings — DayDay" }, { property: "og:description", content: "Language and appearance." }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const { t, lang, setLang } = useI18n();
  const { theme, setTheme } = useTheme();
  const qc = useQueryClient();

  async function save(patch: { _language?: Lang; _theme?: ThemePref }) {
    const { error } = await supabase.rpc("update_my_preferences", patch);
    if (error) { toast.error(t("error")); return; }
    await qc.invalidateQueries({ queryKey: ["me"] });
    toast.success(t("saved"));
  }

  const opt = (active: boolean) =>
    `rounded-lg border px-4 py-2 text-sm ${active ? "border-brand-yellow bg-accent font-medium" : "bg-card hover:bg-muted"}`;

  return (
    <div className="max-w-lg space-y-8">
      <h1 className="text-2xl font-semibold">{t("settings")}</h1>
      <section>
        <h2 className="mb-2 font-medium">{t("language")}</h2>
        <div className="flex flex-wrap gap-2">
          {LANGS.map((l) => (
            <button key={l.code} className={opt(lang === l.code)} onClick={() => { setLang(l.code); save({ _language: l.code }); }}>
              {l.label}
            </button>
          ))}
        </div>
      </section>
      <section>
        <h2 className="mb-2 font-medium">{t("appearance")}</h2>
        <div className="flex flex-wrap gap-2">
          {(["system", "light", "dark"] as ThemePref[]).map((th) => (
            <button key={th} className={opt(theme === th)} onClick={() => { setTheme(th); save({ _theme: th }); }}>
              {t(th === "system" ? "themeSystem" : th === "light" ? "themeLight" : "themeDark")}
            </button>
          ))}
        </div>
      </section>
      <section>
        <Link to="/change-password" className="text-sm underline underline-offset-4">{t("newPassword")}</Link>
      </section>
    </div>
  );
}
