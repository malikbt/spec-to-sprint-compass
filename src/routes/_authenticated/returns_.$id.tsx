import { createFileRoute } from "@tanstack/react-router";
import { RecordDetail } from "@/components/ledger/record-pages";
import { recordsOptions } from "@/lib/ledger-records";
export const Route = createFileRoute("/_authenticated/returns_/$id")({
 head:()=>({meta:[{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, {title:"Returns record — DayDay"},{name:"description",content:"View a DayDay return and its original correction history."},{property:"og:title",content:"Returns record — DayDay"},{property:"og:description",content:"View a DayDay return and its original correction history."}]}),
 loader:({context})=>context.queryClient.ensureQueryData(recordsOptions("return")),component:Page
});
function Page(){const {id}=Route.useParams();return <RecordDetail kind="return" id={id}/>;}
