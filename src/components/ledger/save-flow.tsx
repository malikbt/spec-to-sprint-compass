import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useI18n } from "@/lib/i18n";
import { errorKey, LedgerError, money, reportActionResult, type SaveResult, type Warning } from "@/lib/ledger";
import { LEDGER_KEYS } from "@/hooks/use-ledger-data";
import { useOnline } from "@/hooks/use-online";
import { useTk } from "./bits";

type Call = (ack: string[]) => Promise<SaveResult>;

/**
 * Save flow shared by every financial form:
 * 1. call the server with no acknowledgements; 2. if it returns warnings, show them with the matching records;
 * 3. only an explicit confirmation resubmits (same transaction ID) with those warnings acknowledged.
 * Success is shown only after the server confirms. Server rejections count toward the 3-failure audit rule.
 */
export function useLedgerSave(action: string) {
  const { t } = useI18n();
  const tk = useTk();
  const qc = useQueryClient();
  const online = useOnline();
  const busyRef = useRef(false);
  const [warnings, setWarnings] = useState<Warning[] | null>(null);
  const [busy, setBusy] = useState(false);
  const callRef = useRef<Call | null>(null);
  const doneRef = useRef<((r: SaveResult) => void) | null>(null);

  async function attempt(ack: string[]) {
    if (!callRef.current || busyRef.current || !online) return;
    busyRef.current=true;
    setBusy(true);
    try {
      const r = await callRef.current(ack);
      if (r.status === "warnings") {
        setWarnings(r.warnings);
        return;
      }
      setWarnings(null);
      if (r.status === "saved") {
        void reportActionResult(action, true);
        for (const k of LEDGER_KEYS) qc.invalidateQueries({ queryKey: [k] });
      }
      doneRef.current?.(r);
    } catch (e) {
      const code = e instanceof LedgerError ? e.code : "";
      if (/^[a-z0-9_]+$/.test(code)) {
        void reportActionResult(action, false, code);
        toast.error(tk(errorKey(code), undefined, "error"));
      } else {
        toast.error(t("notSavedRetry"));
      }
    } finally {
      busyRef.current=false;
      setBusy(false);
    }
  }

  return {
    busy,
    run(call: Call, onDone: (r: SaveResult) => void) {
      callRef.current = call;
      doneRef.current = onDone;
      return attempt([]);
    },
    dialog: (
      <WarningsDialog
        warnings={warnings}
        busy={busy || !online}
        onCancel={() => setWarnings(null)}
        onConfirm={() => attempt((warnings ?? []).map((w) => w.code))}
      />
    ),
  };
}

const DUP_CODES = new Set(["duplicate_purchase", "duplicate_line", "duplicate_payment", "duplicate_supplier", "duplicate_item"]);

type Line = { item_name: string; unit: string; quantity: number; unit_price: number; line_total: number };
type PurchaseMatch = { id: string; effective_date: string; supplier_name: string; invoice_ref: string | null; total: number; creator_name: string; created_at: string; status: string; lines: Line[] };

export function WarningsDialog({ warnings, busy, onCancel, onConfirm }: { warnings: Warning[] | null; busy: boolean; onCancel: () => void; onConfirm: () => void }) {
  const { t } = useI18n();
  const tk = useTk();
  const hasDup = (warnings ?? []).some((w) => DUP_CODES.has(w.code));
  return (
    <Dialog open={!!warnings} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><AlertTriangle className="size-5 text-warning" />{t("warningsTitle")}</DialogTitle>
        </DialogHeader>
        <ul className="space-y-3 text-sm">
          {(warnings ?? []).map((w, i) => (
            <li key={i} className="rounded-md border border-warning/60 bg-warning/10 p-3">
              <WarningBody w={w} tk={tk} />
            </li>
          ))}
        </ul>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onCancel} disabled={busy}>{t("cancel")}</Button>
          <Button onClick={onConfirm} disabled={busy}>{busy ? t("saving") : hasDup ? t("confirmSeparate") : t("saveAnyway")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function WarningBody({ w, tk }: { w: Warning; tk: ReturnType<typeof useTk> }) {
  const s = (v: unknown) => String(v ?? "");
  switch (w.code) {
    case "before_supplier_created":
      return <p>{tk("w_before_supplier_created", { date: s(w["supplier_created"]) })}</p>;
    case "before_latest_payment":
    case "before_latest_return":
      return <p>{tk(`w_${w.code}`, { date: s(w["latest_date"]) })}</p>;
    case "overpayment":
    case "excess_return":
      return <p>{tk(`w_${w.code}`, { balance: money(w["balance"] as number) + " TND", excess: money(w["excess"] as number) + " TND" })}</p>;
    case "outstanding_balance":
      return <p>{tk("w_outstanding_balance", { balance: money(w["balance"] as number) + " TND" })}</p>;
    case "implied_price":
      return <p>{tk("w_implied_price", { implied: money(w["implied"] as number), last: money(w["last_price"] as number) })}</p>;
    case "duplicate_purchase":
      return (
        <div className="space-y-2">
          <p className="font-medium">{tk("w_duplicate_purchase")}</p>
          {(w["matches"] as PurchaseMatch[]).map((m) => (
            <div key={m.id} className="rounded border bg-card p-2">
              <div className="flex flex-wrap justify-between gap-2">
                <span>{m.effective_date} · {m.supplier_name}{m.invoice_ref ? ` · #${m.invoice_ref}` : ""}</span>
                <span className="font-semibold tabular-nums">{money(m.total)} TND</span>
              </div>
              <ul className="mt-1 text-xs text-muted-foreground">
                {m.lines.map((l, i) => (
                  <li key={i}>{l.item_name}: {money(l.quantity)} {tk(`unit_${l.unit}`, undefined, "unit")} × {money(l.unit_price)} = {money(l.line_total)}</li>
                ))}
              </ul>
              <p className="mt-1 text-xs text-muted-foreground">{m.creator_name} · {new Date(m.created_at).toLocaleString()}</p>
            </div>
          ))}
        </div>
      );
    case "duplicate_line":
      return (
        <div className="space-y-1">
          <p className="font-medium">{tk("w_duplicate_line")}</p>
          {(w["matches"] as (Line & { effective_date: string; invoice_ref: string | null; creator_name: string })[]).map((l, i) => (
            <p key={i} className="text-xs">{l.effective_date} · {l.item_name}: {money(l.quantity)} {tk(`unit_${l.unit}`, undefined, "unit")} × {money(l.unit_price)} = {money(l.line_total)} TND{l.invoice_ref ? ` · #${l.invoice_ref}` : ""} · {l.creator_name}</p>
          ))}
        </div>
      );
    case "duplicate_payment":
      return (
        <div className="space-y-1">
          <p className="font-medium">{tk("w_duplicate_payment")}</p>
          {(w["matches"] as { id: string; effective_date: string; supplier_name: string; amount: number; reference: string | null; notes: string | null; creator_name: string; created_at: string }[]).map((p) => (
            <p key={p.id} className="text-xs">{p.effective_date} · {p.supplier_name} · <b>{money(p.amount)} TND</b>{p.reference ? ` · ${p.reference}` : ""}{p.notes ? ` · ${p.notes}` : ""} · {p.creator_name} · {new Date(p.created_at).toLocaleString()}</p>
          ))}
        </div>
      );
    case "duplicate_supplier":
      return (
        <div className="space-y-1">
          <p className="font-medium">{tk("w_duplicate_supplier")}</p>
          {(w["matches"] as { id: string; name: string; phone: string; status: string; match: string }[]).map((m) => (
            <p key={m.id} className="text-xs">{m.name} · {m.phone} · {tk(`st_${m.status}`, undefined, "status")} ({tk(m.match === "name" ? "matchName" : "matchPhone")})</p>
          ))}
        </div>
      );
    case "duplicate_item":
      return (
        <div className="space-y-1">
          <p className="font-medium">{tk("w_duplicate_item")}</p>
          {(w["matches"] as { id: string; name: string; unit: string; is_active: boolean }[]).map((m) => (
            <p key={m.id} className="text-xs">{m.name} · {tk(`unit_${m.unit}`, undefined, "unit")}{m.is_active ? "" : ` · ${tk("inactive")}`}</p>
          ))}
        </div>
      );
    default:
      return <p>{tk(`w_${w.code}`, undefined, "warningsTitle")}</p>;
  }
}
