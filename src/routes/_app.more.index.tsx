import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ChevronRight, FileText, LogOut, MessageSquareText, Sparkles, TrendingUp, Layers, Banknote, Cog, BookOpen, Network, Package, Zap, Shield, Inbox } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { useAuth } from "@/features/auth/AuthProvider";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/more/")({ component: MorePage });

const items = [
  { to: "/more/document-intake", label: "Document Intake", desc: "Upload quotes, invoices & receipts — auto-extract & route", icon: Inbox },
  { to: "/more/live-quotes", label: "Interactive quotes", desc: "SOP-driven, customer-facing quotes", icon: Layers },
  { to: "/more/library", label: "Smart Quote Library", desc: "Trade reference templates & intent suggestions", icon: BookOpen },
  { to: "/more/services", label: "Service Library", desc: "Pricebook engine · master service catalogue", icon: Sparkles },
  { to: "/more/supplier-hub", label: "Supplier Hub", desc: "PowerPass Connect · procurement OS", icon: Zap },
  { to: "/more/vendors", label: "Vendors & wishlist", desc: "Suppliers, sales reps, procurement wishlist", icon: Package },
  { to: "/more/ip-archive", label: "IP Archive", desc: "Future systems, inventions & strategic IP vault", icon: Shield },
  { to: "/more/logic", label: "Logic layer", desc: "Business rules · statuses · Trade Assistant", icon: Cog },
  { to: "/more/system-map", label: "System Map", desc: "Cellular DBMS · architecture overview", icon: Network },
  { to: "/more/finance", label: "Finance hub", desc: "ANNA Business · CSV / manual import", icon: Banknote },
  { to: "/more/leads", label: "Lead pipeline", desc: "Track prospects from new to won", icon: TrendingUp },
  { to: "/more/invoices", label: "Invoices", desc: "Generate & track payments", icon: FileText },
  { to: "/more/messages", label: "Quick messages", desc: "Deposit, reschedule, delays, thanks", icon: MessageSquareText },
  { to: "/more/templates", label: "Pricing templates", desc: "Flat rates, included, conditions, warranty", icon: Sparkles },
];


function MorePage() {
  const { user, signOut } = useAuth();
  const nav = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    toast.success("Signed out");
    nav({ to: "/login" });
  };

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

      <div className="px-4 pt-8 pb-4">
        <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground mb-2">Account</p>
        <div className="surface rounded-2xl border border-border shadow-card p-4 space-y-3">
          {user?.email && (
            <div>
              <p className="text-xs text-muted-foreground">Signed in as</p>
              <p className="text-sm font-medium truncate">{user.email}</p>
            </div>
          )}
          <button
            onClick={handleSignOut}
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-border bg-background hover:bg-muted transition-colors py-2.5 text-sm font-semibold"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}
