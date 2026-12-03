import { createFileRoute } from "@tanstack/react-router";
import { SupplierList } from "@/components/ledger/supplier-pages";
export const Route=createFileRoute("/_authenticated/suppliers")({head:()=>({meta:[{title:"Suppliers — DayDay"},{name:"description",content:"DayDay suppliers and outstanding balances."},{property:"og:title",content:"Suppliers — DayDay"},{property:"og:description",content:"DayDay suppliers and outstanding balances."}]}),component:SupplierList});
