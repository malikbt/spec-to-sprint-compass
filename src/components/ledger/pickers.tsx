import { useMemo, useState } from "react";
import { Check, ChevronsUpDown, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useI18n } from "@/lib/i18n";
import { callLedger, newId, UNITS, unitIsInteger, type SaveResult } from "@/lib/ledger";
import { useItems, useRecentItems, useSuppliers, type ItemRow } from "@/hooks/use-ledger-data";
import { useSession } from "@/hooks/use-session";
import { useOnline } from "@/hooks/use-online";
import { Field, StatusBadge, useTk } from "./bits";
import { useFormDraft } from "@/hooks/use-form-draft";
import { OfflineBanner } from "@/components/form-tools";
import { useDraftClose } from "./draft-close";
import { useLedgerSave } from "./save-flow";

/** Supplier selector. Only active suppliers (plus the user's own pending ones when allowPending) can be chosen. */
export function SupplierPicker({ value, onChange, allowPending, allowCreate, createContext = "standalone", invalid, disabled }: {
  value: string; onChange: (id: string) => void; allowPending?: boolean; allowCreate?: boolean; createContext?: "standalone" | "purchase"; invalid?: boolean; disabled?: boolean;
}) {
  const { t } = useI18n();
  const { me } = useSession();
  const suppliers = useSuppliers();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState<string | null>(null);
  const list = (suppliers.data ?? []).filter((s) => s.status === "active" || (allowPending && s.status === "pending" && s.created_by === me?.id));
  const selected = suppliers.data?.find((s) => s.id === value);
  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button type="button" variant="outline" disabled={disabled} role="combobox" aria-label={t("supplier")} aria-invalid={invalid || undefined} className="w-full justify-between font-normal">
            <span className="truncate">{selected ? selected.name : t("chooseSupplier")}</span>
            <span className="flex items-center gap-2">{selected && selected.status !== "active" && <StatusBadge status={selected.status} />}<ChevronsUpDown className="size-4 opacity-50" /></span>
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
          <Command>
            <CommandInput placeholder={t("search")} value={query} onValueChange={setQuery} />
            <CommandList>
              <CommandEmpty>{t("noResults")}</CommandEmpty>
              <CommandGroup>
                {list.map((s) => (
                  <CommandItem key={s.id} value={`${s.name} ${s.phone} ${s.id}`} onSelect={() => { onChange(s.id); setOpen(false); }}>
                    <Check className={`size-4 ${value === s.id ? "opacity-100" : "opacity-0"}`} />
                    <span className="flex-1">{s.name}</span>
                    <span className="text-xs text-muted-foreground">{s.phone}</span>
                    {s.status !== "active" && <StatusBadge status={s.status} />}
                  </CommandItem>
                ))}
              </CommandGroup>
              {allowCreate && (
                <CommandGroup>
                  <CommandItem value={`__create ${query}`} onSelect={() => { setCreating(query); setOpen(false); }}>
                    <Plus className="size-4" /> {query.trim() ? t("createNewNamed", { name: query.trim() }) : t("newSupplier")}
                  </CommandItem>
                </CommandGroup>
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {creating !== null && (
        <SupplierDialog
          initialName={creating}
          context={createContext}
          onClose={() => setCreating(null)}
          onCreated={(id) => { setCreating(null); onChange(id); }}
        />
      )}
    </>
  );
}

/** Create a supplier. Duplicates (name/phone) are warned; staff creating one during purchase entry makes it pending owner approval. */
export function SupplierDialog({ initialName = "", context, onClose, onCreated }: { initialName?: string; context: "standalone" | "purchase"; onClose: () => void; onCreated: (id: string) => void }) {
  const { t } = useI18n();
  const online = useOnline();
  const {me}=useSession();
  const draft=useFormDraft(`${me?.id}.supplier.new.${context}`,{id:newId(),name:initialName,phone:"",address:"",notes:""});
  const v=draft.values;const setV=draft.update;
  const closeDraft=useDraftClose(draft.dirty,draft.clear,onClose);
  const [tried, setTried] = useState(false);
  const save = useLedgerSave("supplier.create");
  const errs = { name: !v.name.trim() ? t("required") : null, phone: !!v.phone.trim() && (v.phone.replace(/\D/g, "").length < 8 || v.phone.replace(/\D/g, "").length > 15) ? t("err_phone_invalid") : null };
  function submit() {
    setTried(true);
    if (errs.name || errs.phone) return;
    save.run((ack) => callLedger<SaveResult>("create_supplier", { _p: { ...v, context }, _ack: ack }), (r) => {
      if (r.status !== "saved") return;
      draft.clear();
      toast.success(r["supplier_status"] === "pending" ? t("pendingSupplierNote") : t("savedOk"));
      onCreated(v.id);
    });
  }
  return (
    <Dialog open onOpenChange={(o) => !o && closeDraft.close()}>
      <DialogContent>
        <DialogHeader><DialogTitle>{t("newSupplier")}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <Field label={t("name")} error={tried ? errs.name : null}><Input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} /></Field>
          <Field label={t("phone")} error={tried || v.phone ? errs.phone : null}><Input inputMode="tel" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} /></Field>
          <Field label={t("address")}><Input value={v.address} onChange={(e) => setV({ ...v, address: e.target.value })} /></Field>
          <Field label={t("notesOptional")}><Textarea value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} /></Field>
          {context === "purchase" && <p className="text-xs text-muted-foreground">{t("dupSupplierPurchaseNote")}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={closeDraft.close}>{t("cancel")}</Button>
          <Button onClick={submit} disabled={!online || save.busy}>{save.busy ? t("saving") : t("save")}</Button>
        </DialogFooter>
        <OfflineBanner/>{closeDraft.guard}{save.dialog}
      </DialogContent>
    </Dialog>
  );
}

/** Item selector with recent and frequent items. Inactive items stay visible with a label but cannot be chosen. */
export function ItemPicker({ value, onChange, allowInactive, allowCreate, invalid, disabled }: {
  value: string; onChange: (item: ItemRow) => void; allowInactive?: boolean; allowCreate?: boolean; invalid?: boolean; disabled?: boolean;
}) {
  const { t } = useI18n();
  const tk = useTk();
  const items = useItems();
  const recent = useRecentItems();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState<string | null>(null);
  const byId = useMemo(() => new Map((items.data ?? []).map((i) => [i.id, i])), [items.data]);
  const selected = byId.get(value);
  const recentItems = (recent.data ?? []).slice(0, 6).map((r) => byId.get(r.item_id)).filter(Boolean) as ItemRow[];
  const frequentItems = [...(recent.data ?? [])].filter((r) => r.uses_30d > 1).sort((a, b) => b.uses_30d - a.uses_30d).slice(0, 6)
    .map((r) => byId.get(r.item_id)).filter(Boolean) as ItemRow[];
  const pick = (i: ItemRow) => {
    if (!i.is_active && !allowInactive) return;
    onChange(i);
    setOpen(false);
  };
  const row = (i: ItemRow, prefix: string) => (
    <CommandItem key={prefix + i.id} value={`${prefix} ${i.name} ${i.id}`} disabled={!i.is_active && !allowInactive} onSelect={() => pick(i)}>
      <Check className={`size-4 ${value === i.id ? "opacity-100" : "opacity-0"}`} />
      <span className="flex-1">{i.name}</span>
      <span className="text-xs text-muted-foreground">{tk(`unit_${i.unit}`, undefined, "unit")}</span>
      {!i.is_active && <span className="rounded bg-muted px-1.5 text-xs">{t("inactive")}</span>}
    </CommandItem>
  );
  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button type="button" variant="outline" disabled={disabled} role="combobox" aria-label={t("item")} aria-invalid={invalid || undefined} className="w-full justify-between font-normal">
            <span className="truncate">{selected ? `${selected.name} (${tk(`unit_${selected.unit}`, undefined, "unit")})` : t("chooseItem")}</span>
            <ChevronsUpDown className="size-4 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[--radix-popover-trigger-width] min-w-72 p-0" align="start">
          <Command>
            <CommandInput placeholder={t("search")} value={query} onValueChange={setQuery} />
            <CommandList>
              <CommandEmpty>{t("noResults")}</CommandEmpty>
              {!query && recentItems.length > 0 && <CommandGroup heading={t("recent")}>{recentItems.map((i) => row(i, "r"))}</CommandGroup>}
              {!query && frequentItems.length > 0 && <CommandGroup heading={t("frequent")}>{frequentItems.map((i) => row(i, "f"))}</CommandGroup>}
              <CommandGroup heading={t("items")}>{(items.data ?? []).map((i) => row(i, "a"))}</CommandGroup>
              {allowCreate && (
                <CommandGroup>
                  <CommandItem value={`__create ${query}`} onSelect={() => { setCreating(query); setOpen(false); }}>
                    <Plus className="size-4" /> {query.trim() ? t("createNewNamed", { name: query.trim() }) : t("newItem")}
                  </CommandItem>
                </CommandGroup>
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {creating !== null && (
        <ItemDialog initialName={creating} onClose={() => setCreating(null)} onSaved={(it) => { setCreating(null); onChange(it); }} />
      )}
    </>
  );
}

/** Create or edit an item. Name and unit can change only while the item is unused (owner may rename used items). */
export function ItemDialog({ initialName = "", item, hasHistory, onClose, onSaved }: {
  initialName?: string; item?: ItemRow; hasHistory?: boolean; onClose: () => void; onSaved: (it: ItemRow) => void;
}) {
  const { t } = useI18n();
  const tk = useTk();
  const { me } = useSession();
  const online = useOnline();
  const owner = me?.role === "owner";
  const draft=useFormDraft(`${me?.id}.item.${item?.id??"new"}`,{id:item?.id??newId(),name:item?.name??initialName,unit:item?.unit??""});
  const v=draft.values;const setV=draft.update;
  const closeDraft=useDraftClose(draft.dirty,draft.clear,onClose);
  const [tried, setTried] = useState(false);
  const save = useLedgerSave(item ? "item.update" : "item.create");
  const nameLocked = !!item && !!hasHistory && !owner;
  const unitLocked = !!item && !!hasHistory;
  const errs = { name: !v.name.trim() ? t("required") : null, unit: !v.unit ? t("required") : null };
  function submit() {
    setTried(true);
    if (errs.name || errs.unit) return;
    const fn = item ? "update_item" : "create_item";
    save.run((ack) => callLedger<SaveResult>(fn, { _p: v, _ack: ack }), (r) => {
      if (r.status !== "saved") return;
      draft.clear();
      toast.success(t("savedOk"));
      onSaved({ id: v.id, name: v.name.trim(), unit: v.unit, is_active: item?.is_active ?? true, created_at: item?.created_at ?? new Date().toISOString(), created_by: item?.created_by ?? me?.id ?? "" });
    });
  }
  return (
    <Dialog open onOpenChange={(o) => !o && closeDraft.close()}>
      <DialogContent>
        <DialogHeader><DialogTitle>{item ? t("edit") : t("newItem")}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <Field label={t("name")} error={tried ? errs.name : null}>
            <Input value={v.name} disabled={nameLocked} onChange={(e) => setV({ ...v, name: e.target.value })} />
          </Field>
          <Field label={t("unit")} error={tried ? errs.unit : null}>
            <Select value={v.unit} onValueChange={(u) => setV({ ...v, unit: u })} disabled={unitLocked}>
              <SelectTrigger aria-label={t("unit")}><SelectValue placeholder={t("unit")} /></SelectTrigger>
              <SelectContent>
                {UNITS.map((u) => (
                  <SelectItem key={u} value={u}>{tk(`unit_${u}`)}{unitIsInteger(u) ? ` (${t("integerOnly")})` : ""}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          {item && hasHistory && <p className="text-xs text-muted-foreground">{t("usedLocked")} {!owner && t("renameLaterPhase")}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={closeDraft.close}>{t("cancel")}</Button>
          <Button onClick={submit} disabled={!online || save.busy || (nameLocked && unitLocked)}>{save.busy ? t("saving") : t("save")}</Button>
        </DialogFooter>
        <OfflineBanner/>{closeDraft.guard}{save.dialog}
      </DialogContent>
    </Dialog>
  );
}
