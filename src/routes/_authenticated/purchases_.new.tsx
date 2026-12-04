import { createFileRoute } from "@tanstack/react-router";
import { FinancialForm } from "@/components/ledger/financial-form";
import { recordsOptions } from "@/lib/ledger-records";
export const Route = createFileRoute("/_authenticated/purchases_/new")({
 head:()=>({meta:[{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, {title:"New purchase — DayDay"},{name:"description",content:"Record a DayDay supplier purchase."},{property:"og:title",content:"New purchase — DayDay"},{property:"og:description",content:"Record a DayDay supplier purchase."}]}),
 loader:({context})=>context.queryClient.ensureQueryData(recordsOptions("purchase")),component:()=> <FinancialForm kind="purchase"/>
});
