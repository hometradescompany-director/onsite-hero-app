import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/features/auth/AuthProvider";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "HTC Hub — Mobile-first CRM for residential trades" },
      { name: "description", content: "Manage residential maintenance and renovation jobs, quotes, invoices and customer communication from one mobile-friendly app." },
      { property: "og:title", content: "HTC Hub — Mobile-first CRM for residential trades" },
      { property: "og:description", content: "Jobs, quotes, invoices and customer communication in one connected operating system for residential trades." },
      { property: "og:url", content: "/" },
    ],
    links: [{ rel: "canonical", href: "/" }],
  }),
  component: IndexPage,
});

function IndexPage() {
  const nav = useNavigate();
  const { user, loading, isStaff, isCustomer } = useAuth();

  useEffect(() => {
    if (loading) return;
    if (!user) { nav({ to: "/login" }); return; }
    if (isStaff) { nav({ to: "/dashboard" }); return; }
    if (isCustomer) { nav({ to: "/portal" }); return; }
    nav({ to: "/login" });
  }, [user, loading, isStaff, isCustomer, nav]);

  return (
    <div className="min-h-screen grid place-items-center bg-background">
      <div className="text-sm text-muted-foreground">Loading…</div>
    </div>
  );
}
