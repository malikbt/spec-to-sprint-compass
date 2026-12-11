import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { recordsOptions, type Kind } from "./ledger-records";

const mocks = vi.hoisted(() => ({ from: vi.fn(), callLedger: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: mocks.from } }));
vi.mock("./ledger", () => ({ callLedger: mocks.callLedger }));

function source(count: number, cap = 1000, failAt?: number) {
  // Every record ties on both dates: only the unique id can stabilize pages.
  const rows = Array.from({ length: count }, (_, i) => ({
    id: String(i).padStart(5, "0"), effective_date: "2026-12-11", created_at: "2026-12-11T00:00:00Z",
    created_by: "staff", supplier_id: "supplier", suppliers: { name: "Supplier" },
    amount: "12.345", total_value: "7.890", items: { name: "Item" },
    purchase_lines: [
      { id: "active", status: "active", line_no: 2, line_total: "12.345", items: { name: "Item", unit: "kg" } },
      { id: "removed", status: "removed", line_no: 1, line_total: "99.000", items: null },
    ],
  }));
  const ranges: number[][] = [];
  const orders: { key: string; ascending: boolean }[][] = [];
  mocks.from.mockImplementation(() => {
    const ordering: { key: string; ascending: boolean }[] = [];
    orders.push(ordering);
    const builder = {
      select: vi.fn(() => builder),
      order: vi.fn((key: string, options: { ascending: boolean }) => { ordering.push({ key, ...options }); return builder; }),
      range: vi.fn(async (from: number, to: number) => {
        ranges.push([from, to]);
        if (from === failAt) return { data: null, error: new Error("session revoked") };
        const sorted = [...rows].sort((a, b) => {
          for (const { key, ascending } of ordering) {
            const delta = String(a[key as keyof typeof a]).localeCompare(String(b[key as keyof typeof b]));
            if (delta) return ascending ? delta : -delta;
          }
          return 0;
        });
        return { data: sorted.slice(from, Math.min(to + 1, from + cap)), error: null };
      }),
    };
    return builder;
  });
  return { rows, ranges, orders };
}
async function load(kind: Kind) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  try { return await client.fetchQuery(recordsOptions(kind)); } finally { client.clear(); }
}
beforeEach(() => { vi.clearAllMocks(); mocks.callLedger.mockResolvedValue([{ id: "staff", display_name: "Staff" }]); });
describe.each(["purchase", "payment", "return"] as const)("%s history batches", kind => {
  it("retrieves every record beyond the 1000-row service limit with a unique tie-breaker", async () => {
    const { rows, ranges, orders } = source(1205);
    const result = await load(kind);
    expect(result.map(r => r.id)).toEqual(rows.map(r => r.id).reverse());
    expect(new Set(result.map(r => r.id)).size).toBe(1205);
    expect(ranges).toEqual([[0,499],[500,999],[1000,1499],[1205,1704]]);
    for (const order of orders) expect(order).toEqual([
      { key: "effective_date", ascending: false }, { key: "created_at", ascending: false }, { key: "id", ascending: false },
    ]);
    expect(result[0]).toMatchObject({ supplier_name: "Supplier", creator_name: "Staff", total: kind === "return" ? 7.89 : 12.345 });
    if (kind === "purchase") expect(result[0]?.lines.map(l => l.id)).toEqual(["active"]);
  });
  it("continues after a full final batch and handles an empty history", async () => {
    const full = source(1000);
    expect(await load(kind)).toHaveLength(1000);
    expect(full.ranges).toEqual([[0,499],[500,999],[1000,1499]]);
    const empty = source(0);
    expect(await load(kind)).toEqual([]);
    expect(empty.ranges).toEqual([[0,499]]);
  });
  it("continues when the service returns fewer rows than requested", async () => {
    source(605, 200);
    expect(await load(kind)).toHaveLength(605);
  });
  it("rejects a later batch failure instead of presenting partial history as complete", async () => {
    source(1205, 1000, 500);
    await expect(load(kind)).rejects.toThrow("session revoked");
  });
});