import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/features/auth/AuthProvider";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export const Route = createFileRoute("/portal/")({
  head: () => ({ meta: [{ title: "Customer portal — Home Trades Co" }] }),
  component: PortalIndex,
});

function PortalIndex() {
  const nav = useNavigate();
  const { user, loading, isStaff } = useAuth();
  const [msg, setMsg] = useState("Loading your portal…");

  useEffect(() => {
    if (loading) return;
    if (!user) { nav({ to: "/login" }); return; }
    if (isStaff) { nav({ to: "/dashboard" }); return; }
    void (async () => {
      const { data, error } = await supabase
        .from("customers")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();
      if (error) { toast.error(error.message); setMsg("Could not load portal."); return; }
      if (data?.id) {
        nav({ to: "/portal/$customerId", params: { customerId: data.id } });
      } else {
        setMsg("Your account isn't linked to a customer record yet. Your tradesperson will link you shortly — please check back, or contact us.");
      }
    })();
  }, [user, loading, isStaff, nav]);

  return (
    <div className="min-h-screen grid place-items-center bg-background px-6">
      <div className="max-w-sm text-center text-sm text-muted-foreground">{msg}</div>
    </div>
  );
}
