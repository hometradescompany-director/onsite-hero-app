import { pageHead } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import {
  PowerPassLaunchPanel,
  SuppliersList,
  WishlistBoard,
  ProcurementDashboard,
  VendorCommsPanel,
  AIAssistantPlaceholder,
} from "@/modules/supplier-hub";
import { Zap, Building2, ListChecks, BarChart3, MessageSquare } from "lucide-react";

export const Route = createFileRoute("/_app/more/supplier-hub")({
  head: () => pageHead("Supplier hub", "Suppliers, their price lists and purchasing history."),
  component: SupplierHubPage,
});

type Tab = "powerpass" | "suppliers" | "wishlists" | "procurement" | "comms";

const TABS: { id: Tab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "powerpass", label: "PowerPass", icon: Zap },
  { id: "suppliers", label: "Suppliers", icon: Building2 },
  { id: "wishlists", label: "Wishlists", icon: ListChecks },
  { id: "procurement", label: "Orders", icon: BarChart3 },
  { id: "comms", label: "Comms", icon: MessageSquare },
];

function SupplierHubPage() {
  const [tab, setTab] = useState<Tab>("powerpass");

  return (
    <div className="pb-10">
      <PageHeader
        title="Supplier Hub"
        subtitle="PowerPass Connect · procurement OS"
        back="/more"
      />

      <div className="sticky top-[57px] z-20 bg-background/85 backdrop-blur-xl border-b border-border">
        <div className="px-2 py-2 overflow-x-auto no-scrollbar">
          <div className="flex gap-1 min-w-max">
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`flex items-center gap-1.5 px-3 h-9 rounded-full text-xs font-semibold transition-colors border ${
                    active
                      ? "bg-primary text-primary-foreground border-transparent shadow-glow"
                      : "bg-background border-border text-muted-foreground"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="px-4 pt-4 space-y-4">
        {tab === "powerpass" && (
          <>
            <PowerPassLaunchPanel />
            <AIAssistantPlaceholder />
          </>
        )}
        {tab === "suppliers" && <SuppliersList />}
        {tab === "wishlists" && <WishlistBoard />}
        {tab === "procurement" && <ProcurementDashboard />}
        {tab === "comms" && <VendorCommsPanel />}
      </div>
    </div>
  );
}
