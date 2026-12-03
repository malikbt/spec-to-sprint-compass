import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useI18n } from "@/lib/i18n";
import { callLedger } from "@/lib/ledger";
import { useItems, type ItemRow } from "@/hooks/use-ledger-data";
import { useSession } from "@/hooks/use-session";
import { useOnline } from "@/hooks/use-online";
import { BulkItems } from "./bulk-items";
import { ItemDialog } from "./pickers";
import { StatusBadge, useTk } from "./bits";
import { useLedgerSave } from "./save-flow";
export function ItemPage(){
 const {t}=useI18n();const tk=useTk();const {me}=useSession();const online=useOnline();const items=useItems();const [search,setSearch]=useState("");const [inactive,setInactive]=useState(false);const [edit,setEdit]=useState<ItemRow|null|undefined>();const [del,setDel]=useState<ItemRow|null>(null);const [confirm,setConfirm]=useState("");const [selected,setSelected]=useState<string[]>([]);const save=useLedgerSave("item.manage");const owner=me?.role==="owner";const [bulk,setBulk]=useState(false);
 const flags=useQuery({queryKey:["item-flags",items.data?.map(i=>i.id)],enabled:!!items.data?.length,queryFn:()=>callLedger<{item_id:string;has_history:boolean}[]>("item_history_flags",{_item_ids:items.data?.map(i=>i.id)??[]})});
 const history=(id:string)=>flags.data?.find(i=>i.item_id===id)?.has_history??true;
 return <div className="space-y-5"><div className="flex justify-between"><h1 className="text-2xl font-semibold">{t("items")}</h1><Button onClick={()=>setEdit(null)}>{t("newItem")}</Button></div><Input aria-label={t("search")} placeholder={t("search")} value={search} onChange={e=>setSearch(e.target.value)}/><label className="flex gap-2 items-center"><input type="checkbox" checked={inactive} onChange={e=>setInactive(e.target.checked)}/>{t("showInactive")}</label>
 {owner&&selected.length>0&&<div className="flex flex-wrap gap-2"><Button variant="outline" onClick={()=>setBulk(true)}>{t("bulkEdit")}</Button>{[false,true].map(is_active=><Button key={String(is_active)} disabled={!online||save.busy} onClick={()=>save.run(ack=>callLedger("bulk_update_items",{_changes:selected.map(id=>({id,is_active})),_ack:ack}),()=>{setSelected([]);toast.success(t("savedOk"));})}>{t(is_active?"reactivate":"deactivate")} ({selected.length})</Button>)}</div>}
 <div className="divide-y">{items.data?.filter(i=>(inactive||i.is_active)&&i.name.toLowerCase().includes(search.toLowerCase())).map(i=><div key={i.id} className="flex flex-wrap justify-between gap-3 py-4"><div className="flex items-center gap-3">{owner&&<input type="checkbox" aria-label={i.name} checked={selected.includes(i.id)} onChange={e=>setSelected(e.target.checked?[...selected,i.id]:selected.filter(id=>id!==i.id))}/>}<div><h2 className="font-medium">{i.name}</h2><span className="text-muted-foreground text-sm">{tk(`unit_${i.unit}`)} · </span><StatusBadge status={i.is_active?"active":"disabled"}/></div></div><div className="flex flex-wrap gap-2"><Button variant="outline" onClick={()=>setEdit(i)}>{t("edit")}</Button>{owner&&<><Button variant="ghost" disabled={!online||save.busy} onClick={()=>save.run(ack=>callLedger("update_item",{_p:{id:i.id,name:i.name,unit:i.unit,is_active:!i.is_active},_ack:ack}),()=>toast.success(t("savedOk")))}>{t(i.is_active?"deactivate":"reactivate")}</Button>{!history(i.id)&&<Button variant="ghost" onClick={()=>{setDel(i);setConfirm("");}}>{t("deleteItem")}</Button>}</>}</div></div>)}</div>
 {bulk&&<BulkItems items={(items.data??[]).filter(i=>selected.includes(i.id))} hasHistory={history} close={()=>setBulk(false)}/>}
 {edit!==undefined&&<ItemDialog {...(edit?{item:edit,hasHistory:history(edit.id)}:{})} onClose={()=>setEdit(undefined)} onSaved={()=>setEdit(undefined)}/>}
 {del&&<Dialog open onOpenChange={o=>!o&&setDel(null)}><DialogContent><DialogHeader><DialogTitle>{t("deleteItem")}</DialogTitle></DialogHeader><p>{t("typeNameToConfirm",{name:del.name})}</p><Input aria-label={t("name")} value={confirm} onChange={e=>setConfirm(e.target.value)}/><DialogFooter><Button variant="outline" onClick={()=>setDel(null)}>{t("cancel")}</Button><Button disabled={!online||save.busy||confirm!==del.name} onClick={()=>save.run(()=>callLedger("delete_unused_item",{_iid:del.id,_confirm_name:confirm}),()=>{setDel(null);toast.success(t("savedOk"));})}>{t("deleteItem")}</Button></DialogFooter></DialogContent></Dialog>}{save.dialog}</div>;
}
