import { createFileRoute, Link } from "@tanstack/react-router";
import { ClipboardList, Package, Receipt, RotateCcw, Users, MonitorSmartphone, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { callLedger, todayTunis } from "@/lib/ledger";
import { useBalances } from "@/hooks/use-ledger-data";
import { Money } from "@/components/ledger/bits";
import { useSession } from "@/hooks/use-session";
import { useI18n, type Dict } from "@/lib/i18n";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { title: "Home — DayDay" }, { name: "description", content: "DayDay dashboard." }, { property: "og:title", content: "Home — DayDay" }, { property: "og:description", content: "DayDay dashboard." }] }),
  component: Dashboard,
});

function PlannedTile({ label, icon: Icon, big }: { label: keyof Dict; icon?: LucideIcon; big?: boolean }) {
  const { t } = useI18n();
  return (
    <div aria-disabled className={`rounded-xl border border-dashed bg-card p-4 opacity-80 ${big ? "min-h-24" : ""}`}>
      <div className="flex items-center gap-2 font-medium">
        {Icon && <Icon className="size-5 text-muted-foreground" />}
        {t(label)}
      </div>
      <p className="mt-2 inline-block rounded bg-muted px-2 py-0.5 text-xs text-muted-foreground">{t("notYet")}</p>
    </div>
  );
}

function Dashboard() {
  const { me } = useSession();
  const { t } = useI18n();
  const balances=useBalances();
  const spending=useQuery({queryKey:["spending",todayTunis()],enabled:me?.role==="owner",queryFn:()=>callLedger<number>("purchase_spending",{_from:todayTunis(),_to:todayTunis()})});
  if (!me) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">{t("hello", { name: me.displayName })}</h1>
        
      </div>

      <div className="flex flex-wrap gap-2"><Button asChild><Link to="/purchases/new"><Receipt className="size-4"/>{t("recordPurchase")}</Link></Button><Button asChild variant="outline"><Link to="/payments/new"><ClipboardList className="size-4"/>{t("recordPayment")}</Link></Button><Button asChild variant="outline"><Link to="/returns/new"><RotateCcw className="size-4"/>{t("recordReturn")}</Link></Button></div>
      {me.role === "staff" ? (
        <>
          <div className="grid grid-cols-2 gap-3">

            <PlannedTile label="recordStock" icon={Package} big />


          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <PlannedTile label="recentActivity" />
            <PlannedTile label="myPendingLines" />
          </div>
        </>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <section className="border-b py-4"><h2 className="text-sm text-muted-foreground">{t("todaySpending")}</h2><p className="text-2xl font-semibold"><Money value={spending.data}/></p></section>
            <PlannedTile label="spendingTrends" />
            <section className="border-b py-4"><h2 className="text-sm text-muted-foreground">{t("supplierDebt")}</h2><p className="text-2xl font-semibold"><Money value={balances.data?.reduce((sum,b)=>sum+Math.max(Number(b.balance),0),0)}/></p><Link to="/suppliers" className="text-sm underline">{t("viewAll")}</Link></section>
            <PlannedTile label="alertsQueues" />
            <PlannedTile label="latestStockCount" />
            <PlannedTile label="recentActivity" />
            <PlannedTile label="reports" />
          </div>
          <section>
            <h2 className="mb-2 text-sm font-semibold text-muted-foreground">{t("administration")}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <Link to="/users" className="flex items-center gap-2 rounded-xl border bg-card p-4 font-medium hover:border-brand-yellow">
                <Users className="size-5" /> {t("users")}
              </Link>
              <Link to="/sessions" className="flex items-center gap-2 rounded-xl border bg-card p-4 font-medium hover:border-brand-yellow">
                <MonitorSmartphone className="size-5" /> {t("sessions")}
              </Link>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
