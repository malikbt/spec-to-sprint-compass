import { createFileRoute } from "@tanstack/react-router";
import { SupplierDetail } from "@/components/ledger/supplier-pages";
import { ledgerOptions } from "@/lib/ledger-records";
export const Route=createFileRoute("/_authenticated/suppliers_/$id")({head:()=>({meta:[{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, {title:"Supplier ledger — DayDay"},{name:"description",content:"DayDay supplier running ledger and balance checks."},{property:"og:title",content:"Supplier ledger — DayDay"},{property:"og:description",content:"DayDay supplier running ledger and balance checks."}]}),loader:({context,params})=>context.queryClient.ensureQueryData(ledgerOptions(params.id)),component:Page});
function Page(){const {id}=Route.useParams();return <SupplierDetail id={id}/>;}
