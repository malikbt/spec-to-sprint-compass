import { useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { useI18n } from "@/lib/i18n";
import { callLedger, newId, todayTunis, lineTotal, money, priceChangePct, isBigPriceChange, unitIsInteger } from "@/lib/ledger";
import { recordsOptions, type Kind, type FinancialRecord } from "@/lib/ledger-records";
import { useSession } from "@/hooks/use-session";
import { useLastPrices, useSupplierBalance, useItems } from "@/hooks/use-ledger-data";
import { useFileDraft } from "@/hooks/use-file-draft";
import { useFormDraft } from "@/hooks/use-form-draft";
import { useOnline } from "@/hooks/use-online";
import { OfflineBanner, UnsavedChangesGuard } from "@/components/form-tools";
import { Field, NumField, Money, BalanceText } from "./bits";
import { SupplierPicker, ItemPicker } from "./pickers";
import { FilePicker, AttachmentList, useAttachments, uploadFiles, type UploadedFile } from "./attachments";
import { useLedgerSave } from "./save-flow";
interface DraftLine { id:string;item_id:string;unit:string;quantity:string;unit_price:string;stock_count:string;override_total:string;override_reason:string }
const blankLine = (): DraftLine => ({id:newId(),item_id:"",unit:"",quantity:"",unit_price:"",stock_count:"",override_total:"",override_reason:""});
export function FinancialForm({kind, record, quick=false}: {kind:Kind;record?:FinancialRecord;quick?:boolean}) {
  const {t} = useI18n(); const {me}=useSession(); const navigate=useNavigate(); const online=useOnline();
  const {data:records}=useSuspenseQuery(recordsOptions(kind));
  const [initial] = useState(()=>({id:record?.id ?? newId(),correction_id:newId(),supplier_id:record?.supplier_id ?? (kind==="purchase" ? [...records].filter(r=>r.created_by===me?.id).sort((a,b)=>b.created_at.localeCompare(a.created_at))[0]?.supplier_id ?? "" : ""), effective_date:record?.effective_date ?? todayTunis(),invoice_ref:record?.invoice_ref ?? "",invoice_date:record?.invoice_date ?? "",notes:record?.notes ?? "",reference:record?.reference ?? "",amount:record ? money(record.total).replaceAll(",","") : "",item_id:record?.item_id ?? "",quantity:record?.quantity?.toString() ?? "",reason:record?.reason ?? "",correction_reason:"",price_confirmed:false,attachments_remove:[] as string[],lines:record?.lines.map(l=>({id:l.id,item_id:l.item_id,unit:l.unit,quantity:String(l.quantity),unit_price:String(l.unit_price),stock_count:String(l.stock_count),override_total:l.override_total?.toString() ?? "",override_reason:l.override_reason ?? ""})) ?? [blankLine()]}));
  const draft=useFormDraft(`${me?.id}.${kind}.${record?.id ?? (quick?"quick":"new")}`,initial); const v=draft.values;
  const fileDraft=useFileDraft(`${me?.id}.${kind}.${record?.id??(quick?"quick":"new")}`);const files=fileDraft.files;const setFiles=fileDraft.update; const uploaded=useRef<UploadedFile[] | null>(null); const [saved,setSaved]=useState(false);
  const save=useLedgerSave(`${kind}.${record?"correct":"create"}`);
  const items=useItems();
  const prices=useLastPrices(quick?(items.data??[]).map(i=>i.id):kind==="purchase"?v.lines.map(l=>l.item_id):[v.item_id]); const balance=useSupplierBalance(v.supplier_id);
  const attachments=useAttachments(kind==="payment"?"payment":"purchase",record?.id ?? "");
  const title=record?t("correct"):kind==="purchase"?(quick?t("quickEntry"):t("newPurchase")):kind==="payment"?t("newPayment"):t("newReturn");
  const patchLine=(id:string,patch:Partial<DraftLine>)=>draft.update({lines:v.lines.map(l=>l.id===id?{...l,...patch}:l),price_confirmed:false});
  async function submit(e:React.FormEvent) {
    e.preventDefault(); if(!online || save.busy || !me) return;
    const payload={...v,mode:quick?"quick":"standard",total_value:v.amount,lines:v.lines.map(({unit,...l})=>l)};
    await save.run(async ack=>{
      if(!uploaded.current) uploaded.current = await uploadFiles(files,me.id);
      const p={...payload,...(record?{attachments_add:uploaded.current}:{attachments:uploaded.current})};
      return callLedger(record?`correct_${kind}`:`create_${kind}`,record?{_correction_id:v.correction_id,...(kind==="purchase"?{_pid:record.id}:{_id:record.id}),_p:p,_reason:v.correction_reason}:{_p:p,_ack:ack});
    },r=>{if(r.status!=="saved") return; setSaved(true);draft.clear();setFiles([]);toast.success(t("savedOk"));});
  }
  function goBack(){ if(kind==="purchase") navigate({to:"/purchases"}); else if(kind==="payment") navigate({to:"/payments"});else navigate({to:"/returns"}); }
  // Navigate after dirty state has cleared, so a successful save never prompts to discard.
  if(saved) return <div className="space-y-3"><p role="status">{t("savedOk")}</p><Button onClick={goBack}>{t("backToList")}</Button><Finish go={goBack}/></div>;
  return <form onSubmit={submit} className="space-y-6 max-w-4xl">
    <div className="flex flex-wrap items-center justify-between gap-2"><h1 className="text-2xl font-semibold">{title}</h1><Button type="button" variant="outline" onClick={goBack}>{t("backToList")}</Button></div>
    <OfflineBanner/><UnsavedChangesGuard when={(draft.dirty||files.length>0)&&!saved} onDiscard={()=>{draft.clear();setFiles([]);}}/>
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label={t("supplier")}><SupplierPicker disabled={!!record} value={v.supplier_id} onChange={id=>draft.update({supplier_id:id})} allowPending={kind==="purchase"} allowCreate={!record} createContext={kind==="purchase"?"purchase":"standalone"}/></Field>
      <Field label={t("effectiveDate")}><Input aria-label={t("effectiveDate")} type="date" required max={todayTunis()} value={v.effective_date} onChange={e=>draft.update({effective_date:e.target.value})}/></Field>
    </div>
    {balance.data!=null&&<BalanceText value={Number(balance.data)}/>}
    {kind==="purchase" ? <>
      <div className="grid gap-4 sm:grid-cols-2"><Field label={t("invoiceRef")}><Input aria-label={t("invoiceRef")} value={v.invoice_ref} onChange={e=>draft.update({invoice_ref:e.target.value})}/></Field><Field label={t("invoiceDate")}><Input aria-label={t("invoiceDate")} type="date" max={todayTunis()} value={v.invoice_date} onChange={e=>draft.update({invoice_date:e.target.value})}/></Field></div>
      <div className="divide-y border-y">{v.lines.map((l,index)=>{
        const last=prices.data?.[l.item_id]?.unit_price;const pct=priceChangePct(last,l.unit_price?Number(l.unit_price):null);const total=lineTotal(l.quantity,l.unit_price);
        return <fieldset key={l.id} className="py-5 space-y-3" disabled={save.busy}>
          <div className="flex items-center justify-between"><legend className="font-semibold">{t("item")} {index+1}</legend>{!quick&&v.lines.length>1&&<Button type="button" size="icon" variant="ghost" aria-label={t("removeLine")} onClick={()=>draft.update({lines:v.lines.filter(x=>x.id!==l.id)})}><Trash2 className="size-4"/></Button>}</div>
          <ItemPicker disabled={quick && (items.isPending || prices.isPending)} value={l.item_id} allowCreate allowInactive={!!record} onChange={item=>patchLine(l.id,{item_id:item.id,unit:item.unit,unit_price:quick?(prices.data?.[item.id]?.unit_price?.toString() ?? ""):"",quantity:"",stock_count:""})}/>
          <div className="grid gap-3 sm:grid-cols-3"><Field label={t("quantity")}><NumField ariaLabel={t("quantity")} value={l.quantity} onChange={quantity=>patchLine(l.id,{quantity})} integer={unitIsInteger(l.unit)}/></Field><Field label={t("unitPrice")}><NumField ariaLabel={t("unitPrice")} value={l.unit_price} onChange={unit_price=>patchLine(l.id,{unit_price})}/></Field><Field label={t("stockCount")}><NumField ariaLabel={t("stockCount")} value={l.stock_count} onChange={stock_count=>patchLine(l.id,{stock_count})} integer={unitIsInteger(l.unit)}/></Field></div>
          <p className={isBigPriceChange(pct)?"text-brand-red font-medium text-sm":"text-muted-foreground text-sm"}>{last==null?t("noPrevPrice"): <>{t("prevPrice")}: <Money value={last}/>{pct!=null&&<> · {t("priceDiff")}: {pct.toFixed(2)}% {isBigPriceChange(pct)&&t("priceChanged5")}</>}</>}</p>
          <div className="grid gap-3 sm:grid-cols-2"><Field label={t("overrideTotal")}><NumField ariaLabel={t("overrideTotal")} value={l.override_total} onChange={override_total=>patchLine(l.id,{override_total})}/></Field>{l.override_total&&<Field label={t("overrideReason")}><Input required aria-label={t("overrideReason")} value={l.override_reason} onChange={e=>patchLine(l.id,{override_reason:e.target.value})}/></Field>}</div>
          <p className="text-end font-semibold">{t("calcTotal")}: <Money value={total}/> · {t("lineTotal")}: <Money value={l.override_total||total}/></p>
        </fieldset>;
      })}</div>
      {!quick&&<Button type="button" variant="outline" onClick={()=>draft.update({lines:[...v.lines,blankLine()]})}><Plus className="size-4"/>{t("addLine")}</Button>}
      {quick&&<label className="flex items-center gap-2"><Checkbox checked={v.price_confirmed} onCheckedChange={checked=>draft.update({price_confirmed:checked===true})}/>{t("confirmPrice")}</label>}
      <p className="text-xl font-semibold text-end">{t("total")}: <Money value={v.lines.reduce((sum,l)=>sum+Number(l.override_total||lineTotal(l.quantity,l.unit_price)||0),0)}/></p>
    </> : <>
      {kind==="return"&&<><Field label={t("item")}><ItemPicker value={v.item_id} onChange={item=>draft.update({item_id:item.id})}/></Field><Field label={t("quantity")}><NumField ariaLabel={t("quantity")} value={v.quantity} onChange={quantity=>draft.update({quantity})} integer={unitIsInteger(items.data?.find(i=>i.id===v.item_id)?.unit)}/></Field></>}
      <Field label={kind==="return"?t("returnValue"):t("amount")}><NumField ariaLabel={kind==="return"?t("returnValue"):t("amount")} value={v.amount} onChange={amount=>draft.update({amount})}/></Field>
      {kind==="payment"&&<Field label={t("reference")}><Input aria-label={t("reference")} value={v.reference} onChange={e=>draft.update({reference:e.target.value})}/></Field>}
      {kind==="return"&&<Field label={t("reason")}><Textarea required aria-label={t("reason")} value={v.reason} onChange={e=>draft.update({reason:e.target.value})}/></Field>}
    </>}
    {kind!=="return"&&<><Field label={t("notesOptional")}><Textarea aria-label={t("notesOptional")} value={v.notes} onChange={e=>draft.update({notes:e.target.value})}/></Field><Field label={t("attachments")}><AttachmentList rows={attachments.data??[]} removable removed={v.attachments_remove} onToggle={id=>draft.update({attachments_remove:v.attachments_remove.includes(id)?v.attachments_remove.filter(x=>x!==id):[...v.attachments_remove,id]})}/><FilePicker files={files} onChange={f=>{setFiles(f);uploaded.current=null;}} disabled={!online||save.busy}/></Field></>}
    {record&&<Field label={t("correctionReasonOpt")}><Textarea required aria-label={t("correctionReasonOpt")} value={v.correction_reason} onChange={e=>draft.update({correction_reason:e.target.value})}/></Field>}
    <Button type="submit" disabled={!online||save.busy||!v.supplier_id}>{save.busy?t("saving"):t("save")}</Button>{save.dialog}
  </form>;
}
import { useEffect } from "react";
function Finish({go}:{go:()=>void}){useEffect(()=>{go();},[]);return null;}
