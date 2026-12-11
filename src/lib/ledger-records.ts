import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { callLedger } from "./ledger";
export type Kind = "purchase" | "payment" | "return";
export interface RecordLine { id: string; item_id: string; item_name: string; unit: string; quantity: number; unit_price: number; calculated_total: number; override_total: number | null; override_reason: string | null; line_total: number; stock_count: number; status: string }
export interface FinancialRecord { id: string; supplier_id: string; supplier_name: string; effective_date: string; created_at: string; created_by: string; creator_name: string; invoice_ref?: string | null; invoice_date?: string | null; reference?: string | null; notes?: string | null; status: string; total: number; lines: RecordLine[]; item_id?: string; item_name?: string; quantity?: number; reason?: string; needs_review?: boolean; excess_amount?: number | null }
const HISTORY_BATCH_SIZE = 500;
async function allHistoryRows<T>(fetchBatch: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await fetchBatch(rows.length, rows.length + HISTORY_BATCH_SIZE - 1);
    if (error) throw error;
    if (!data?.length) return rows;
    rows.push(...data);
  }
}
export const recordsOptions = (kind: Kind) => queryOptions({
  queryKey: [kind === "purchase" ? "purchases" : kind === "payment" ? "payments" : "returns"],
  queryFn: async (): Promise<FinancialRecord[]> => {
    const directory = await callLedger<{id:string;display_name:string}[]>("user_directory", {});
    const names = new Map(directory.map(d => [d.id,d.display_name]));
    if (kind === "purchase") {
      const data = await allHistoryRows((from, to) => supabase.from("purchases").select("*, suppliers(name), purchase_lines(*, items(name, unit))").order("effective_date",{ascending:false}).order("created_at",{ascending:false}).order("id",{ascending:false}).range(from, to));
      return (data ?? []).map(p => ({...p, supplier_name:p.suppliers?.name ?? "",creator_name:names.get(p.created_by) ?? "—",total:p.purchase_lines.filter(l=>l.status==="active").reduce((s,l)=>s+Number(l.line_total),0),lines:p.purchase_lines.filter(l=>l.status!=="removed").sort((a,b)=>a.line_no-b.line_no).map(l=>({...l,line_total:Number(l.line_total ?? 0),item_name:l.items?.name ?? "",unit:l.items?.unit ?? ""}))}));
    }
    if(kind === "payment") {
      const data = await allHistoryRows((from, to) => supabase.from("payments").select("*, suppliers(name)").order("effective_date",{ascending:false}).order("created_at",{ascending:false}).order("id",{ascending:false}).range(from, to));
      return (data ?? []).map(p=>({...p,supplier_name:p.suppliers?.name ?? "",creator_name:names.get(p.created_by) ?? "—",total:Number(p.amount),status:"active",lines:[]}));
    }
    const data = await allHistoryRows((from, to) => supabase.from("supplier_returns").select("*, suppliers(name), items(name)").order("effective_date",{ascending:false}).order("created_at",{ascending:false}).order("id",{ascending:false}).range(from, to));
    return (data ?? []).map(p=>({...p,supplier_name:p.suppliers?.name ?? "",item_name:p.items?.name ?? "",creator_name:names.get(p.created_by) ?? "—",total:Number(p.total_value),status:"active",lines:[]}));
  }
});
export const ledgerOptions = (id:string) => queryOptions({queryKey:["ledger",id],queryFn:()=>callLedger<LedgerEntry[]>("supplier_ledger",{_sid:id})});
export interface LedgerEntry { entry_type:string;entry_id:string;effective_date:string;entered_at:string;reference:string|null;detail:string|null;status:string;amount:number;effect:number;balance:number;needs_review:boolean }
export function canCorrect(record: Pick<FinancialRecord,"created_by"|"created_at"|"status">, userId:string, owner:boolean, now = Date.now()) {
  return record.status !== "cancelled" && (owner || (record.created_by===userId && now-Date.parse(record.created_at)<=48*3600000));
}
