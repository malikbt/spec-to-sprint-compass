import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { callLedger } from "@/lib/ledger";

export interface SupplierRow { id: string; name: string; phone: string; status: string; created_at: string; created_by: string; address: string | null; notes: string | null }
export interface ItemRow { id: string; name: string; unit: string; is_active: boolean; created_at: string; created_by: string }

export function useSuppliers() {
  return useQuery({
    queryKey: ["suppliers"],
    queryFn: async (): Promise<SupplierRow[]> => {
      const { data, error } = await supabase.from("suppliers").select("id, name, phone, status, created_at, created_by, address, notes").order("name");
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useItems() {
  return useQuery({
    queryKey: ["items"],
    queryFn: async (): Promise<ItemRow[]> => {
      const { data, error } = await supabase.from("items").select("id, name, unit, is_active, created_at, created_by").order("name");
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useRecentItems() {
  return useQuery({
    queryKey: ["recent-items"],
    queryFn: () => callLedger<{ item_id: string; last_used: string; uses_30d: number }[]>("recent_frequent_items", { _limit: 30 }),
  });
}

export function useLastPrices(itemIds: string[]) {
  const key = [...new Set(itemIds.filter(Boolean))].sort();
  return useQuery({
    queryKey: ["last-prices", key],
    enabled: key.length > 0,
    queryFn: async () => {
      const rows = await callLedger<{ item_id: string; unit_price: number; effective_date: string }[]>("item_last_prices", { _item_ids: key });
      return Object.fromEntries(rows.map((r) => [r.item_id, r])) as Record<string, { item_id: string; unit_price: number; effective_date: string }>;
    },
  });
}

export function useBalances() {
  return useQuery({
    queryKey: ["balances"],
    queryFn: () => callLedger<{ supplier_id: string; name: string; status: string; balance: number; needs_review: boolean }[]>("supplier_balances", {}),
  });
}

export function useSupplierBalance(supplierId: string | null | undefined) {
  return useQuery({
    queryKey: ["balance", supplierId],
    enabled: !!supplierId,
    queryFn: () => callLedger<number>("supplier_balance", { _sid: supplierId }),
  });
}

export function useDirectory() {
  return useQuery({
    queryKey: ["directory"],
    queryFn: async () => {
      const rows = await callLedger<{ id: string; display_name: string; username: string }[]>("user_directory", {});
      return rows;
    },
    staleTime: 5 * 60_000,
  });
}

/** Query keys that change whenever a financial record is saved. */
export const LEDGER_KEYS = ["suppliers", "items", "balances", "balance", "purchases", "payments", "returns", "ledger", "recent-items", "last-prices", "purchase", "payment", "return", "spending", "corrections", "verifications", "opening", "allocations", "item-flags", "cancellations"];
