import { createFileRoute, Link } from "@tanstack/react-router";
import { ClipboardList, Package, Receipt, RotateCcw, Users, MonitorSmartphone, type LucideIcon } from "lucide-react";
import { useSession } from "@/hooks/use-session";
import { useI18n, type Dict } from "@/lib/i18n";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Home — DayDay" }, { name: "description", content: "DayDay dashboard." }, { property: "og:title", content: "Home — DayDay" }, { property: "og:description", content: "DayDay dashboard." }] }),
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
  if (!me) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">{t("hello", { name: me.displayName })}</h1>
        <p className="text-sm text-muted-foreground">{t("notYetHint")}</p>
      </div>

      {me.role === "staff" ? (
        <>
          <div className="grid grid-cols-2 gap-3">
            <PlannedTile label="recordPurchase" icon={Receipt} big />
            <PlannedTile label="recordStock" icon={Package} big />
            <PlannedTile label="recordPayment" icon={ClipboardList} big />
            <PlannedTile label="recordReturn" icon={RotateCcw} big />
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <PlannedTile label="recentActivity" />
            <PlannedTile label="myPendingLines" />
          </div>
        </>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <PlannedTile label="todaySpending" />
            <PlannedTile label="spendingTrends" />
            <PlannedTile label="supplierDebt" />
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
