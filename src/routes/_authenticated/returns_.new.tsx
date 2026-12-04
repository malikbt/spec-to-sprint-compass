import { createFileRoute } from "@tanstack/react-router";
import { FinancialForm } from "@/components/ledger/financial-form";
import { recordsOptions } from "@/lib/ledger-records";
export const Route = createFileRoute("/_authenticated/returns_/new")({
 head:()=>({meta:[{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, {title:"New return — DayDay"},{name:"description",content:"Record a DayDay supplier return."},{property:"og:title",content:"New return — DayDay"},{property:"og:description",content:"Record a DayDay supplier return."}]}),
 loader:({context})=>context.queryClient.ensureQueryData(recordsOptions("return")),component:()=> <FinancialForm kind="return"/>
});
