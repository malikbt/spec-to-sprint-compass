import { cloneElement, isValidElement, useId, type ReactNode, type ReactElement } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/components/form-tools";
import { __dicts, useI18n, type Dict } from "@/lib/i18n";
import { money, normalizeNumber } from "@/lib/ledger";

/** Translate a key that may not exist (server codes, units, statuses). */
export function useTk() {
  const { t } = useI18n();
  return (key: string, vars?: Record<string, string>, fallback: keyof Dict = "notSavedRetry") => {
    return key in __dicts.en ? t(key as keyof Dict, vars) : t(fallback, vars);
  };
}

export function Field({ label, error, children, hint, htmlFor }: { label: string; error?: string | null; children: ReactNode; hint?: string; htmlFor?: string }) {
  const fieldId = useId();
  const id = htmlFor ?? fieldId;
  const child = isValidElement(children) ? cloneElement(children as ReactElement<Record<string, unknown>>, { id }) : children;
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      {child}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      <FieldError msg={error ?? null} />
    </div>
  );
}

/** Numeric input: shows the rounded final value on blur (3 decimals, or whole numbers for whole-item units). */
export function NumField({ id, value, onChange, integer, placeholder, invalid, ariaLabel }: {
  id?: string; value: string; onChange: (v: string) => void; integer?: boolean; placeholder?: string; invalid?: boolean; ariaLabel?: string;
}) {
  return (
    <Input
      id={id}
      aria-label={ariaLabel}
      inputMode="decimal"
      value={value}
      placeholder={placeholder}
      aria-invalid={invalid || undefined}
      onChange={(e) => onChange(e.target.value.replace(/[^\d.,-]/g, ""))}
      onBlur={(e) => onChange(normalizeNumber(e.target.value, { integer: !!integer }))}
      className="tabular-nums"
    />
  );
}

export function Money({ value, className = "" }: { value: number | string | null | undefined; className?: string }) {
  return <span className={`tabular-nums ${className}`}>{money(value)} <span className="text-xs text-muted-foreground">TND</span></span>;
}

/** Positive = DayDay owes the supplier; negative = credit in DayDay's favour (flagged). */
export function BalanceText({ value, needsReview }: { value: number; needsReview?: boolean }) {
  const { t } = useI18n();
  const credit = Number(value) < 0;
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      {credit ? (
        <span className="font-semibold text-brand-red">{t("creditInFavour")}: <Money value={Math.abs(Number(value))} /></span>
      ) : (
        <span className="font-semibold">{t("owed")}: <Money value={value} /></span>
      )}
      {(credit || needsReview) && <span className="rounded bg-warning/25 px-2 py-0.5 text-xs">{t("needsReview")}</span>}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const tk = useTk();
  const tone =
    status === "active" || status === "finalized" ? "bg-muted text-muted-foreground"
    : status === "pending" ? "bg-warning/25 text-foreground"
    : "bg-brand-red/15 text-brand-red";
  return <span className={`rounded px-2 py-0.5 text-xs ${tone}`}>{tk(`st_${status}`, undefined, "status")}</span>;
}

export function fmtDateTime(iso: string | null | undefined) {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleString(undefined, { timeZone: "Africa/Tunis", dateStyle: "medium", timeStyle: "short" });
}
