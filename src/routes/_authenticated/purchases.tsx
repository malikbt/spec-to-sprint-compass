import { createFileRoute } from "@tanstack/react-router";
import { RecordList } from "@/components/ledger/record-pages";
import { recordsOptions } from "@/lib/ledger-records";
export const Route = createFileRoute("/_authenticated/purchases")({
 head:()=>({meta:[{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, {title:"Purchases — DayDay"},{name:"description",content:"DayDay purchase history and financial records."},{property:"og:title",content:"Purchases — DayDay"},{property:"og:description",content:"DayDay purchase history and financial records."}]}),
 loader:({context})=>context.queryClient.ensureQueryData(recordsOptions("purchase")),
 component:()=> <RecordList kind="purchase"/>
});
