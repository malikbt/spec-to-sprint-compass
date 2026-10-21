import type { ReactNode } from "react";
import { BrandMark } from "./brand";
import { LANGS, useI18n } from "@/lib/i18n";

export function AuthCard({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  const { lang, setLang } = useI18n();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center justify-between">
          <BrandMark className="text-lg" />
          <select
            aria-label="Language"
            value={lang}
            onChange={(e) => setLang(e.target.value as typeof lang)}
            className="rounded-md border border-input bg-card px-2 py-1 text-sm"
          >
            {LANGS.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </div>
        <div className="rounded-xl border bg-card p-6 shadow-sm">
          <h1 className="text-xl font-semibold">{title}</h1>
          {intro && <p className="mt-1 text-sm text-muted-foreground">{intro}</p>}
          <div className="mt-5">{children}</div>
        </div>
        <div className="mt-4 h-1 w-full rounded-full bg-gradient-to-r from-brand-yellow via-brand-yellow to-brand-red opacity-70" />
      </div>
    </div>
  );
}
