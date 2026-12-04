import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useSession } from "@/hooks/use-session";
import { BrandMark } from "@/components/brand";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, 
      { title: "DayDay" },
      { name: "description", content: "DayDay operations: suppliers, purchases, payments and stock." },
      { property: "og:title", content: "DayDay" },
      { property: "og:description", content: "DayDay operations: suppliers, purchases, payments and stock." },
    ],
  }),
  component: Index,
});

function Index() {
  const { ready, session } = useSession();
  const navigate = useNavigate();
  useEffect(() => {
    if (!ready) return;
    navigate({ to: session ? "/dashboard" : "/login", replace: true });
  }, [ready, session, navigate]);
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <BrandMark className="text-xl" />
    </div>
  );
}
