import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/features/auth/AuthProvider";

export const Route = createFileRoute("/_app")({
  component: StaffArea,
});

function StaffArea() {
  const nav = useNavigate();
  const { user, loading, isStaff, isCustomer } = useAuth();

  useEffect(() => {
    if (loading) return;
    if (!user) { nav({ to: "/login" }); return; }
    if (!isStaff && isCustomer) { nav({ to: "/portal" }); return; }
    if (!isStaff) { nav({ to: "/login" }); return; }
  }, [user, loading, isStaff, isCustomer, nav]);

  if (loading || !user || !isStaff) {
    return (
      <div className="min-h-screen grid place-items-center bg-background">
        <div className="text-sm text-muted-foreground">Loading…</div>
      </div>
    );
  }
  return <AppShell />;
}
