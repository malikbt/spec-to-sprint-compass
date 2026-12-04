import { createFileRoute } from "@tanstack/react-router";
import { FinancialForm } from "@/components/ledger/financial-form";
import { recordsOptions } from "@/lib/ledger-records";
export const Route = createFileRoute("/_authenticated/payments_/new")({
 head:()=>({meta:[{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, {title:"New payment — DayDay"},{name:"description",content:"Record a DayDay supplier payment."},{property:"og:title",content:"New payment — DayDay"},{property:"og:description",content:"Record a DayDay supplier payment."}]}),
 loader:({context})=>context.queryClient.ensureQueryData(recordsOptions("payment")),component:()=> <FinancialForm kind="payment"/>
});
