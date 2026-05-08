import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight, FileText, MessageSquareText, Sparkles, TrendingUp } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";

export const Route = createFileRoute("/_app/more/")({ component: MorePage });

const items = [
  { to: "/more/leads", label: "Lead pipeline", desc: "Track prospects from new to won", icon: TrendingUp },
  { to: "/more/invoices", label: "Invoices", desc: "Generate & track payments", icon: FileText },
  { to: "/more/messages", label: "Quick messages", desc: "Deposit, reschedule, delays, thanks", icon: MessageSquareText },
  { to: "/more/templates", label: "Pricing templates", desc: "Flat rates, included, conditions, warranty", icon: Sparkles },
];

function MorePage() {
  return (
    <div>
      <PageHeader title="More" subtitle="Pipeline, invoices & templates" />
      <div className="px-4 pt-4 space-y-2">
        {items.map((it) => (
          <Link key={it.to} to={it.to} className="flex items-center gap-3 surface rounded-2xl p-4 border border-border shadow-card">
            <div className="grid place-items-center h-11 w-11 rounded-xl gradient-primary text-primary-foreground shadow-glow"><it.icon className="h-5 w-5" /></div>
            <div className="flex-1">
              <p className="font-semibold">{it.label}</p>
              <p className="text-xs text-muted-foreground">{it.desc}</p>
            </div>
            <ChevronRight className="h-5 w-5 text-muted-foreground" />
          </Link>
        ))}
      </div>
    </div>
  );
}
