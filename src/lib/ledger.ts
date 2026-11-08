// Client helpers for the financial ledger. All rules are enforced again on the server; these only guide entry.
import { supabase } from "@/integrations/supabase/client";

export const UNITS = ["kg", "g", "l", "ml", "piece", "box", "pack", "bottle", "can", "bag", "crate", "bunch", "tray"] as const;
export type Unit = (typeof UNITS)[number];
const INTEGER_UNITS = new Set<string>(["piece", "box", "pack", "bottle", "can", "bag", "crate", "bunch", "tray"]);
export const unitIsInteger = (u: string | null | undefined) => !!u && INTEGER_UNITS.has(u);

export const newId = () => crypto.randomUUID();

/** Today's date in Tunisia (UTC+1, no daylight saving), as YYYY-MM-DD. */
export function todayTunis(now = new Date()): string {
  return new Date(now.getTime() + 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** Formats TND with exactly three decimals. */
export function money(v: number | string | null | undefined): string {
  const n = typeof v === "string" ? Number(v) : v ?? 0;
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString("en-US", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
}

/**
 * Normalises a typed number on blur: rounds to 3 decimals (or to a whole number for whole-item units)
 * and returns the final text shown to the user before saving. Empty stays empty.
 */
export function normalizeNumber(raw: string, opts: { integer?: boolean } = {}): string {
  const s = raw.trim().replace(",", ".");
  if (s === "") return "";
  const n = Number(s);
  if (!Number.isFinite(n)) return raw;
  if (opts.integer) return String(Math.round(n));
  return (Math.round((n + Number.EPSILON) * 1000) / 1000).toFixed(3);
}

/** Exact 3-decimal multiplication using integer thousandths (avoids floating-point drift). */
export function lineTotal(qty: string, price: string): number | null {
  const q = Number(qty), p = Number(price);
  if (!qty || !price || !Number.isFinite(q) || !Number.isFinite(p)) return null;
  const qi = Math.round(q * 1000), pi = Math.round(p * 1000);
  // qi*pi is in millionths; round half away from zero to thousandths like the database.
  const millionths = qi * pi;
  const thousandths = Math.sign(millionths) * Math.round(Math.abs(millionths) / 1000);
  return thousandths / 1000;
}

export function priceChangePct(prev: number | null | undefined, next: number | null | undefined): number | null {
  if (prev == null || next == null || prev === 0 || !Number.isFinite(next)) return null;
  return ((next - prev) / prev) * 100;
}
export const isBigPriceChange = (pct: number | null) => pct != null && Math.abs(pct) >= 5;

export function daysBetween(a: string, b: string) {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
}

export type Warning = { code: string; [k: string]: unknown };
export type SaveResult =
  | { status: "saved"; id?: string; replayed?: boolean; [k: string]: unknown }
  | { status: "warnings"; warnings: Warning[] }
  | { status: "decision_required"; pending_count: number };

/** Calls a ledger database function. Errors come back as short codes (e.g. "future_date"). */
export async function callLedger<T = SaveResult>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await (supabase.rpc as unknown as (f: string, a: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>)(fn, args);
  if (error) throw new LedgerError(error.message);
  return data as T;
}

export class LedgerError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

/** Maps a server error code to a translation key. */
export function errorKey(code: string): string {
  const direct = `err_${code}`;
  if (/_precision$/.test(code)) return "err_precision";
  if (/_required$/.test(code) && !["override_reason_required", "price_confirmation_required", "reason_required", "lines_required"].includes(code)) return "err_required";
  if (/_positive$/.test(code)) return "err_positive";
  if (/_integer$/.test(code)) return "err_integer";
  if (/_invalid$/.test(code) && code !== "phone_invalid") return "err_invalid";
  if (/^attachment_/.test(code)) return "err_attachment";
  if (/_too_large$/.test(code)) return "err_positive";
  return direct;
}

/** Records success/failure of a save so three consecutive failures of the same action create an audit entry. */
export async function reportActionResult(action: string, success: boolean, detail?: string) {
  try {
    await supabase.rpc("record_action_result", { _action: action, _success: success, _detail: detail ?? "" });
  } catch {
    /* never block the user on audit reporting */
  }
}
