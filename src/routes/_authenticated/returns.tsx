import { createFileRoute } from "@tanstack/react-router";
import { RecordList } from "@/components/ledger/record-pages";
import { recordsOptions } from "@/lib/ledger-records";
export const Route = createFileRoute("/_authenticated/returns")({
 head:()=>({meta:[{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, {title:"Returns — DayDay"},{name:"description",content:"DayDay return history and financial records."},{property:"og:title",content:"Returns — DayDay"},{property:"og:description",content:"DayDay return history and financial records."}]}),
 loader:({context})=>context.queryClient.ensureQueryData(recordsOptions("return")),
 component:()=> <RecordList kind="return"/>
});
