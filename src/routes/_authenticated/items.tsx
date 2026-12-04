import { createFileRoute } from "@tanstack/react-router";
import { ItemPage } from "@/components/ledger/item-page";
export const Route=createFileRoute("/_authenticated/items")({head:()=>({meta:[{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, {title:"Item catalogue — DayDay"},{name:"description",content:"DayDay catalogue, fixed units and item administration."},{property:"og:title",content:"Item catalogue — DayDay"},{property:"og:description",content:"DayDay catalogue, fixed units and item administration."}]}),component:ItemPage});
