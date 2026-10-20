// Server-only helpers. Never imported by browser code.
import { createClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/integrations/supabase/types";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export function publicAuthClient() {
  const url = process.env["SUPABASE_URL"]!;
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

export async function audit(entry: {
  actor: string | null;
  category: "security" | "account" | "financial" | "catalogue" | "approval" | "system";
  action: string;
  entityType?: string;
  entityId?: string;
  summary: string;
  before?: Json;
  after?: Json;
  reason?: string;
  metadata?: Json;
}) {
  const { error } = await supabaseAdmin.rpc("write_audit", {
    _actor: entry.actor as string,
    _category: entry.category,
    _action: entry.action,
    _entity_type: entry.entityType ?? (null as unknown as string),
    _entity_id: entry.entityId ?? (null as unknown as string),
    _summary: entry.summary,
    _before: entry.before ?? null,
    _after: entry.after ?? null,
    _reason: entry.reason ?? (null as unknown as string),
    _metadata: entry.metadata ?? null,
  });
  if (error) throw new Error(`Audit write failed: ${error.message}`);
}

export async function ownerExists(): Promise<boolean> {
  const { count, error } = await supabaseAdmin
    .from("user_roles")
    .select("id", { count: "exact", head: true })
    .eq("role", "owner");
  if (error) throw new Error(error.message);
  return (count ?? 0) > 0;
}
