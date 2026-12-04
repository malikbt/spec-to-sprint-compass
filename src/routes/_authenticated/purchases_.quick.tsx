import { createFileRoute } from "@tanstack/react-router";
import { FinancialForm } from "@/components/ledger/financial-form";
import { recordsOptions } from "@/lib/ledger-records";
export const Route=createFileRoute("/_authenticated/purchases_/quick")({head:()=>({meta:[{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, {title:"Quick purchase — DayDay"},{name:"description",content:"Record a single-item DayDay purchase."},{property:"og:title",content:"Quick purchase — DayDay"},{property:"og:description",content:"Record a single-item DayDay purchase."}]}),loader:({context})=>context.queryClient.ensureQueryData(recordsOptions("purchase")),component:()=> <FinancialForm kind="purchase" quick/>});
