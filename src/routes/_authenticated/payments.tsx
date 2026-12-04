import { createFileRoute } from "@tanstack/react-router";
import { RecordList } from "@/components/ledger/record-pages";
import { recordsOptions } from "@/lib/ledger-records";
export const Route = createFileRoute("/_authenticated/payments")({
 head:()=>({meta:[{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, {title:"Payments — DayDay"},{name:"description",content:"DayDay payment history and financial records."},{property:"og:title",content:"Payments — DayDay"},{property:"og:description",content:"DayDay payment history and financial records."}]}),
 loader:({context})=>context.queryClient.ensureQueryData(recordsOptions("payment")),
 component:()=> <RecordList kind="payment"/>
});
