import { createFileRoute } from "@tanstack/react-router";
import { RecordDetail } from "@/components/ledger/record-pages";
import { recordsOptions } from "@/lib/ledger-records";
export const Route = createFileRoute("/_authenticated/payments_/$id")({
 head:()=>({meta:[{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, {title:"Payments record — DayDay"},{name:"description",content:"View a DayDay payment and its original correction history."},{property:"og:title",content:"Payments record — DayDay"},{property:"og:description",content:"View a DayDay payment and its original correction history."}]}),
 loader:({context})=>context.queryClient.ensureQueryData(recordsOptions("payment")),component:Page
});
function Page(){const {id}=Route.useParams();return <RecordDetail kind="payment" id={id}/>;}
