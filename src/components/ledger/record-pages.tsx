import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/lib/i18n";
import { recordsOptions, canCorrect, type Kind, type FinancialRecord } from "@/lib/ledger-records";
import { useFormDraft } from "@/hooks/use-form-draft";
import { OfflineBanner } from "@/components/form-tools";
import { useDraftClose } from "./draft-close";
import { callLedger, newId } from "@/lib/ledger";
import { useSession } from "@/hooks/use-session";
import { useOnline } from "@/hooks/use-online";
import { Field, Money, StatusBadge, fmtDateTime, useTk, NumField } from "./bits";
import { useLedgerSave } from "./save-flow";
import { AttachmentList, useAttachments } from "./attachments";
import { FinancialForm } from "./financial-form";
export function RecordLink({kind,id,children}:{kind:Kind;id:string;children:React.ReactNode}){
  if(kind==="purchase") return <Link to="/purchases/$id" params={{id}} className="underline underline-offset-4">{children}</Link>;
  if(kind==="payment") return <Link to="/payments/$id" params={{id}} className="underline underline-offset-4">{children}</Link>;
  return <Link to="/returns/$id" params={{id}} className="underline underline-offset-4">{children}</Link>;
}
export function RecordList({kind}:{kind:Kind}) {
  const {t}=useI18n();const {data}=useSuspenseQuery(recordsOptions(kind));
  const [f,setF]=useState({search:"",supplier:"",item:"",creator:"",reference:"",from:"",to:"",min:"",max:"",sort:"date"});const [advanced,setAdvanced]=useState(false);
  const rows=data.filter(r=>{
    const text=`${r.supplier_name} ${r.item_name??""} ${r.lines.map(l=>l.item_name).join(" ")} ${r.invoice_ref??r.reference??""} ${r.notes??""}`.toLowerCase();
    return text.includes(f.search.toLowerCase())&&r.supplier_name.toLowerCase().includes(f.supplier.toLowerCase())&&`${r.item_name??""} ${r.lines.map(l=>l.item_name).join(" ")}`.toLowerCase().includes(f.item.toLowerCase())&&r.creator_name.toLowerCase().includes(f.creator.toLowerCase())&&`${r.invoice_ref??r.reference??""} ${r.notes??""}`.toLowerCase().includes(f.reference.toLowerCase())&&(!f.from||r.effective_date>=f.from)&&(!f.to||r.effective_date<=f.to)&&(!f.min||r.total>=Number(f.min))&&(!f.max||r.total<=Number(f.max));
  }).sort((a,b)=>f.sort==="amount"?b.total-a.total:f.sort==="supplier"?a.supplier_name.localeCompare(b.supplier_name):f.sort==="creator"?a.creator_name.localeCompare(b.creator_name):f.sort==="entry"?b.created_at.localeCompare(a.created_at):b.effective_date.localeCompare(a.effective_date)||b.created_at.localeCompare(a.created_at));
  return <div className="space-y-5"><div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-semibold">{t(kind==="purchase"?"purchases":kind==="payment"?"payments":"returns")}</h1><div className="flex flex-wrap gap-2">
    {kind==="purchase"?<><Button asChild><Link to="/purchases/new">{t("newPurchase")}</Link></Button><Button asChild variant="outline"><Link to="/purchases/quick">{t("quickEntry")}</Link></Button></>:kind==="payment"?<Button asChild><Link to="/payments/new">{t("newPayment")}</Link></Button>:<Button asChild><Link to="/returns/new">{t("newReturn")}</Link></Button>}
  </div></div><div className="flex gap-2"><Input aria-label={t("searchSupplierItem")} placeholder={t("searchSupplierItem")} value={f.search} onChange={e=>setF({...f,search:e.target.value})}/><Button variant="outline" onClick={()=>setAdvanced(!advanced)}>{t("advancedSearch")}</Button></div>
  {advanced&&<div className="grid gap-3 sm:grid-cols-3">{([['supplier','supplier'],['item','item'],['creator','creator'],['reference',kind==="purchase"?'invoiceRef':'reference'],['from','fromDate'],['to','toDate'],['min','minAmount'],['max','maxAmount']] as const).map(([key,label])=><Field key={key} label={t(label)}><Input aria-label={t(label)} type={key==="from"||key==="to"?"date":"text"} value={f[key]} onChange={e=>setF({...f,[key]:e.target.value})}/></Field>)}</div>}
  <Select value={f.sort} onValueChange={sort=>setF({...f,sort})}><SelectTrigger aria-label={t("sortBy")} className="w-52"><SelectValue/></SelectTrigger><SelectContent>{([['date','sortDate'],['amount','sortAmount'],['supplier','sortSupplier'],['creator','sortCreator'],['entry','sortEntry']] as const).map(([value,label])=><SelectItem key={value} value={value}>{t(label)}</SelectItem>)}</SelectContent></Select>
  <div className="overflow-x-auto"><table className="w-full text-start text-sm"><thead><tr className="border-b text-muted-foreground"><th className="p-3 text-start">{t("date")}</th><th className="p-3 text-start">{t("supplier")}</th><th className="p-3 text-start">{t("total")}</th><th className="p-3 text-start">{t("creator")}</th><th className="p-3 text-start">{t("status")}</th></tr></thead><tbody>{rows.map(r=><tr key={r.id} className="border-b"><td className="p-3 whitespace-nowrap"><RecordLink kind={kind} id={r.id}>{r.effective_date}</RecordLink></td><td className="p-3"><RecordLink kind={kind} id={r.id}>{r.supplier_name}</RecordLink><p className="text-xs text-muted-foreground">{r.invoice_ref??r.reference??r.item_name}</p></td><td className="p-3 whitespace-nowrap"><Money value={r.total}/></td><td className="p-3">{r.creator_name}</td><td className="p-3"><StatusBadge status={r.status}/>{r.needs_review&&<p className="text-brand-red">{t("needsReview")}</p>}</td></tr>)}</tbody></table></div>{!rows.length&&<p className="text-muted-foreground">{t("noResults")}</p>}</div>;
}
export function RecordDetail({kind,id}:{kind:Kind;id:string}){
  const {t}=useI18n();const {me}=useSession();const {data}=useSuspenseQuery(recordsOptions(kind));const record=data.find(r=>r.id===id);const [editing,setEditing]=useState(false);const [action,setAction]=useState<"cancel"|"allocate"|null>(null);
  const corrections=useQuery({queryKey:["corrections",id],queryFn:async()=>{const {data,error}=await supabase.from("corrections").select("*").eq("entity_id",id).order("corrected_at");if(error)throw error;return data??[];}});
  const cancellation=useQuery({queryKey:["cancellations",id],enabled:kind==="purchase",queryFn:async()=>{const {data,error}=await supabase.from("cancellation_requests").select("*").eq("purchase_id",id).order("created_at");if(error)throw error;return data??[];}});
  const attachments=useAttachments(kind==="payment"?"payment":"purchase",id);
  if(!record||!me)return <p>{t("noResults")}</p>;
  if(editing)return <FinancialForm kind={kind} record={record}/>;
  const owner=me.role==="owner";
  return <div className="space-y-5"><div className="flex flex-wrap justify-between gap-3"><h1 className="text-2xl font-semibold">{record.supplier_name}</h1><div className="flex flex-wrap gap-2">{canCorrect(record,me.id,owner)&&<Button onClick={()=>setEditing(true)}>{t("correct")}</Button>}{kind==="purchase"&&record.status!=="cancelled"&&(owner||me.id===record.created_by)&&<Button variant="outline" onClick={()=>setAction("cancel")}>{t(owner?"cancelPurchase":"requestCancellation")}</Button>}{kind==="payment"&&owner&&<Button variant="outline" onClick={()=>setAction("allocate")}>{t("allocate")}</Button>}</div></div>
    <StatusBadge status={record.status}/>{record.status==="pending"&&<p>{t("pendingPurchaseNote")}</p>}
    <dl className="grid gap-3 sm:grid-cols-3">{[[t("effectiveDate"),record.effective_date],[t("entryTime"),fmtDateTime(record.created_at)],[t("creator"),record.creator_name],[t("invoiceRef"),record.invoice_ref??record.reference??"—"],[t("notes"),record.notes??record.reason??"—"]].map(([label,value])=><div key={label}><dt className="text-sm text-muted-foreground">{label}</dt><dd>{value}</dd></div>)}</dl>
    {record.lines.map(l=><div key={l.id} className="border-b py-3"><h2 className="font-semibold">{l.item_name}</h2><p><Money value={l.quantity}/> {l.unit} × <Money value={l.unit_price}/> = <Money value={l.line_total}/></p><p className="text-sm text-muted-foreground">{t("stockCount")}: {l.stock_count}</p>{l.override_total!=null&&<p>{t("overriddenBy",{calc:String(l.calculated_total),total:String(l.override_total),reason:l.override_reason??""})}</p>}</div>)}
    {kind==="return"&&<p>{record.item_name} · {record.quantity}</p>}<p className="text-xl font-semibold">{t("total")}: <Money value={record.total}/></p>{record.needs_review&&<p className="text-brand-red">{t("needsReview")} · <Money value={record.excess_amount}/></p>}
    {kind!=="return"&&<AttachmentList rows={attachments.data??[]}/>}
    <h2 className="font-semibold">{t("corrections")}</h2>{corrections.data?.map(c=><details key={c.id} className="border-b pb-3"><summary>{fmtDateTime(c.corrected_at)} · {c.reason}</summary><div className="grid gap-4 sm:grid-cols-2"><Snapshot label={t("originalValues")} value={c.before_data}/><Snapshot label={t("correctedValues")} value={c.after_data}/></div></details>)}
    {kind==="purchase"&&<><h2 className="font-semibold">{t("cancellationRequests")}</h2>{cancellation.data?.map(c=><div key={c.id} className="border-b py-3 text-sm"><p>{fmtDateTime(c.created_at)} · {c.reason}</p><StatusBadge status={c.status}/>{c.status==="pending"&&<p>{t("cancellationPending")}</p>}{c.decided_at&&<p>{fmtDateTime(c.decided_at)} · {c.decision_reason}</p>}</div>)}</>}
    {action&&<RecordAction kind={kind} record={record} action={action} owner={owner} close={()=>setAction(null)}/>}
  </div>;
}
function Snapshot({label,value}:{label:string;value:unknown}){const tk=useTk();if(!value||typeof value!=="object")return null;return <div className="min-w-0"><h3 className="font-semibold">{label}</h3>{Object.entries(value).filter(([k,v])=>!k.endsWith("id")&&!k.endsWith("_by")&&!['attachments','lines'].includes(k)&&v!=null).map(([key,v])=><p key={key} className="break-words text-sm"><span className="text-muted-foreground">{tk(key,undefined,"details")}: </span>{String(v)}</p>)}{"lines" in value&&Array.isArray(value.lines)&&value.lines.map((l:Record<string,unknown>,i:number)=><p key={i} className="text-sm">{String(l['item_name'])} · {String(l['quantity'])} × {String(l['unit_price'])} = {String(l['line_total'])}</p>)}</div>}
function RecordAction({record,kind,action,owner,close}:{record:FinancialRecord;kind:Kind;action:"cancel"|"allocate";owner:boolean;close:()=>void}){
 const {t}=useI18n();const online=useOnline();const save=useLedgerSave(action);const {me}=useSession();const draft=useFormDraft(`${me?.id}.${record.id}.${action}`,{reason:"",requestId:newId(),values:{} as Record<string,string>});const {reason,requestId,values}=draft.values;const setReason=(reason:string)=>draft.update({reason});const setValues=(values:Record<string,string>)=>draft.update({values});const guard=useDraftClose(draft.dirty,draft.clear,close);
 const {data:purchases}=useSuspenseQuery(recordsOptions("purchase"));
 const existing=useQuery({queryKey:["allocations",record.id],queryFn:async()=>{const {data,error}=await supabase.from("payment_allocations").select("*").eq("payment_id",record.id);if(error)throw error;return data??[];}});
 return <Dialog open onOpenChange={o=>!o&&guard.close()}><DialogContent className="max-h-[85vh] overflow-y-auto"><DialogHeader><DialogTitle>{t(action==="allocate"?"allocations":"cancellationReason")}</DialogTitle></DialogHeader><OfflineBanner/>{action==="cancel"?<Textarea required aria-label={t("cancellationReason")} value={reason} onChange={e=>setReason(e.target.value)}/>:<><p className="text-sm">{t("allocationNote")}</p>{purchases.filter(p=>p.supplier_id===record.supplier_id&&p.status==="finalized").map(p=><Field key={p.id} label={`${p.effective_date} · ${p.invoice_ref??p.supplier_name}`}><NumField value={values[p.id]??existing.data?.find(x=>x.purchase_id===p.id)?.amount.toString()??""} onChange={v=>setValues({...values,[p.id]:v})}/></Field>)}</>}
 <DialogFooter><Button variant="outline" onClick={guard.close}>{t("cancel")}</Button><Button disabled={!online||save.busy||(action==="cancel"&&!reason.trim())} onClick={()=>save.run(()=>callLedger(action==="allocate"?"set_payment_allocations":owner?"owner_cancel_purchase":"request_purchase_cancellation",action==="allocate"?{_payment_id:record.id,_allocations:purchases.filter(p=>p.supplier_id===record.supplier_id).map(p=>({purchase_id:p.id,amount:values[p.id]??existing.data?.find(x=>x.purchase_id===p.id)?.amount.toString()??"0"})).filter(a=>Number(a.amount)>0)}:{_request_id:requestId,_pid:record.id,_reason:reason}),r=>{if(r.status==="saved"){draft.clear();toast.success(t("savedOk"));close();}})}>{t("save")}</Button></DialogFooter>{guard.guard}{save.dialog}</DialogContent></Dialog>;
}
