import { createFileRoute } from "@tanstack/react-router";
import { ItemPage } from "@/components/ledger/item-page";
export const Route=createFileRoute("/_authenticated/items")({head:()=>({meta:[{title:"Item catalogue — DayDay"},{name:"description",content:"DayDay catalogue, fixed units and item administration."},{property:"og:title",content:"Item catalogue — DayDay"},{property:"og:description",content:"DayDay catalogue, fixed units and item administration."}]}),component:ItemPage});
