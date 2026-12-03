import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useI18n } from "@/lib/i18n";
import { callLedger, UNITS } from "@/lib/ledger";
import { useFormDraft } from "@/hooks/use-form-draft";
import { useSession } from "@/hooks/use-session";
import { useOnline } from "@/hooks/use-online";
import type { ItemRow } from "@/hooks/use-ledger-data";
import { Field, useTk } from "./bits";
import { useLedgerSave } from "./save-flow";
import { useDraftClose } from "./draft-close";
import { OfflineBanner } from "@/components/form-tools";
export function BulkItems({items,hasHistory,close}:{items:ItemRow[];hasHistory:(id:string)=>boolean;close:()=>void}){
 const {t}=useI18n();const tk=useTk();const {me}=useSession();const online=useOnline();const draft=useFormDraft(`${me?.id}.items.bulk`,{rows:items.map(i=>({id:i.id,name:i.name,unit:i.unit,is_active:i.is_active}))});const save=useLedgerSave("item.bulk");const guard=useDraftClose(draft.dirty,draft.clear,close);
 const patch=(id:string,p:Partial<(typeof draft.values.rows)[number]>)=>draft.update({rows:draft.values.rows.map(i=>i.id===id?{...i,...p}:i)});
 return <Dialog open onOpenChange={o=>!o&&guard.close()}><DialogContent className="max-h-[85vh] overflow-y-auto"><DialogHeader><DialogTitle>{t("bulkEdit")}</DialogTitle></DialogHeader><OfflineBanner/>{draft.values.rows.map(i=><div key={i.id} className="space-y-3 border-b py-3"><Field label={t("name")}><Input aria-label={t("name")} value={i.name} onChange={e=>patch(i.id,{name:e.target.value})}/></Field><Field label={t("unit")}><Select value={i.unit} disabled={hasHistory(i.id)} onValueChange={unit=>patch(i.id,{unit})}><SelectTrigger aria-label={t("unit")}><SelectValue/></SelectTrigger><SelectContent>{UNITS.map(unit=><SelectItem value={unit} key={unit}>{tk(`unit_${unit}`)}</SelectItem>)}</SelectContent></Select></Field><label className="flex items-center gap-2"><Checkbox checked={i.is_active} onCheckedChange={v=>patch(i.id,{is_active:v===true})}/>{t("active")}</label></div>)}<DialogFooter><Button variant="outline" onClick={guard.close}>{t("cancel")}</Button><Button disabled={!online||save.busy||!draft.dirty} onClick={()=>save.run(ack=>callLedger("bulk_update_items",{_changes:draft.values.rows,_ack:ack}),r=>{if(r.status==="saved"){draft.clear();toast.success(t("savedOk"));close();}})}>{t("applyChanges")}</Button></DialogFooter>{guard.guard}{save.dialog}</DialogContent></Dialog>;
}
