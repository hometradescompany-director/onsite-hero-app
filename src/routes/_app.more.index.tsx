import { pageHead } from "@/lib/site";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ChevronRight,
  FileText,
  LogOut,
  MessageSquareText,
  Sparkles,
  TrendingUp,
  Layers,
  Banknote,
  Cog,
  BookOpen,
  Network,
  Activity,
  Zap,
  Shield,
  Inbox,
  Building2,
  Phone,
  Heart,
  GitMerge,
  Award,
} from "lucide-react";
import { Cloud, Users } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { useAuth } from "@/features/auth/AuthProvider";
import { toast } from "sonner";
import { HUB_DIRECTORY_PATH, SOFTWARE_CONSTELLATION } from "@/atlas/hub-directory";

export const Route = createFileRoute("/_app/more/")({
  head: () => pageHead("More", "All Atlas consoles, registries and tools in one menu."), component: MorePage });

type Item = {
  to: string;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
};

type Pillar = {
  id: string;
  name: string;
  tagline: string;
  items: Item[];
};

const PILLARS: Pillar[] = [
  {
    id: "operations",
    name: "Operations",
    tagline: "Execution · money · materials",
    items: [
      { to: "/more/document-intake", label: "Document Intake", desc: "Upload quotes, invoices & receipts — auto-extract & route", icon: Inbox },
      { to: "/more/properties", label: "Properties", desc: "Sites · timelines · health · long-term memory", icon: Building2 },
      { to: "/more/property-os", label: "Property OS", desc: "Assets · condition · warranty · linked work", icon: Building2 },
      { to: "/more/job-timeline", label: "Job Timeline", desc: "All job events across the Hub · virtualized", icon: Activity },
      { to: "/more/live-quotes", label: "Interactive quotes", desc: "SOP-driven, customer-facing quotes", icon: Layers },
      { to: "/more/services", label: "Service Library", desc: "Pricebook engine · master service catalogue", icon: Sparkles },
      { to: "/more/materials", label: "Materials", desc: "Library · live-priced · virtualized", icon: Layers },
      { to: "/more/assemblies", label: "Assemblies", desc: "SOP-backed build blocks · live-priced", icon: Layers },
      { to: "/more/quote-modules", label: "Quote Modules", desc: "Reusable priced bundles · live-priced", icon: Layers },
      { to: "/more/module-builder", label: "Module Builder", desc: "Configure Construction Modules · live tree · nested options", icon: Layers },
      { to: "/more/invoices", label: "Invoices", desc: "Generate & track payments", icon: FileText },
      { to: "/more/supplier-hub", label: "Supplier Hub", desc: "Suppliers · wishlists · procurement · comms", icon: Zap },
      { to: "/more/task-library", label: "Task Library", desc: "Unified SOPs + templates · one record per task", icon: BookOpen },
      { to: "/more/templates", label: "Pricing templates", desc: "Flat rates, included, conditions, warranty", icon: Sparkles },
      { to: "/more/template-library", label: "Template library (legacy)", desc: "Source records — see Task Library for unified view", icon: BookOpen },
    ],
  },
  {
    id: "intelligence",
    name: "Intelligence",
    tagline: "Observe · measure · forecast",
    items: [
      { to: "/more/intelligence", label: "Intelligence", desc: "System pulse · pillar KPIs · event feed", icon: Activity },
      { to: "/more/cost-review", label: "Cost Review", desc: "Price history · impact · draft-quote hygiene", icon: TrendingUp },
      { to: "/more/legacy-import", label: "Legacy Import", desc: "Migrate mock customers to canonical DB · dedup", icon: Inbox },
      { to: "/more/merge-customers", label: "Merge Customers", desc: "Admin · resolve duplicates · archive source", icon: GitMerge },
      { to: "/more/knowledge-graph", label: "Knowledge Graph", desc: "Every relationship the Hub knows about", icon: Network },
      { to: "/more/system-events", label: "System Events", desc: "Steward spine · live stream", icon: Activity },
      { to: "/more/finance", label: "Finance hub", desc: "ANNA Business · CSV / manual import", icon: Banknote },

    ],
  },
  {
    id: "communications",
    name: "Communications",
    tagline: "Identities · conversations · relationships",
    items: [
      { to: "/more/communications", label: "Communication Intake", desc: "Import SMS history · live Twilio · auto-link evidence", icon: Phone },
      { to: "/more/relationships", label: "Customer Relationships", desc: "LTV · health · last contact · open balances", icon: Heart },
      { to: "/more/messages", label: "Quick messages", desc: "Deposit, reschedule, delays, thanks", icon: MessageSquareText },
    ],
  },
  {
    id: "strategy",
    name: "Strategy",
    tagline: "Future systems · pipeline · IP",
    items: [
      { to: "/more/leads", label: "Lead pipeline", desc: "Track prospects from new to won", icon: TrendingUp },
      { to: "/more/library", label: "Smart Quote Library (legacy)", desc: "SOP source — merged into Task Library", icon: BookOpen },
      { to: "/more/ip-archive", label: "IP Archive", desc: "Future systems, inventions & strategic IP vault", icon: Shield },
    ],
  },
  {
    id: "steward",
    name: "Steward",
    tagline: "Rules · architecture · system events",
    items: [
      { to: SOFTWARE_CONSTELLATION.to, label: SOFTWARE_CONSTELLATION.name, desc: SOFTWARE_CONSTELLATION.tagline, icon: Layers },
      { to: "/more/architecture/reconciliation", label: "Architecture Reconciliation", desc: "Observed holon & capability graph · ledger · contradiction queue · inspection only", icon: Network },
      { to: "/more/logic", label: "Logic layer", desc: "Business rules · statuses · Trade Assistant", icon: Cog },
      { to: "/more/cosmos", label: "Cosmos", desc: "Spatial projection · galaxies, systems, planets, moons", icon: Network },
      { to: "/more/system-map", label: "System Map", desc: "Cellular DBMS · architecture overview", icon: Network },
      { to: "/more/permissions", label: "Mr Permissions", desc: "Roles · matrix · approvals · audit · AI gates", icon: Shield },
      { to: "/more/researchers", label: "Researcher Access", desc: "Invite-only · read-only · revocable · audited", icon: Shield },
      { to: "/more/diamond", label: "Diamond", desc: "Actionable security console · attested targets · passive by default · authorised 2026-09-08", icon: Shield },
      { to: "/more/witness", label: "Witness", desc: "Offline-first field evidence · immutable originals · signed hash chain · typed absence", icon: Shield },
      { to: "/more/eyes-hud", label: "Eyes HUD", desc: "Heads-up overlay · desktop & mobile views · AR glasses coming soon", icon: Activity },
      { to: "/more/homeflow-sync", label: "HomeFlow Sync", desc: "Atlas v1 boundary · conformance-gated remote sync · adapter negotiation · drift alerts", icon: Activity },
      { to: "/more/homeflow-integration", label: "HomeFlow Bridge", desc: "Signed webhook bridge · inbound ledger · durable outbox · authorised replay", icon: Activity },
      { to: "/more/github-mirror", label: "GitHub Redundancy", desc: "Private mirror status · pinned source commit · scheduled backup · typed blockers", icon: Shield },
      { to: "/more/cropzero", label: "CropZero", desc: "Semantic reframing protocol · portable subsystem · meaning over rectangles", icon: Layers },
      { to: "/more/codex", label: "Hub Tech Codex", desc: "Submit · validate · store Codex documents against hub-tech-codex/v1 · no authority", icon: BookOpen },
      { to: "/more/codex-corpus", label: "Codex Corpus", desc: "Search and browse every Codex document", icon: BookOpen },
      { to: "/more/codex-glossary", label: "Codex Glossary", desc: "Spine references · provenance · epistemic standings", icon: BookOpen },
      { to: "/more/incubation", label: "Incubation", desc: "What may be worked on now · active conditions · exit criteria", icon: Activity },
      { to: "/more/constitution", label: "Constitution", desc: "What Atlas may do, may never do, and needs a person's say-so for", icon: Shield },
      { to: "/more/identity-coherence", label: "Identity Coherence", desc: "Take on more scope, or delegate? · advice only", icon: Activity },
      { to: "/more/mythic-halls", label: "Mythic Halls", desc: "Governed remembrance · eligibility rehearsal · nothing stored", icon: BookOpen },
      { to: "/more/consoles", label: "Domain Consoles", desc: "Five domains · living docks that reorder on real events", icon: Layers },
      { to: "/more/community-events", label: "Community & Events", desc: "Synthetic pilot · events, replies, check-in, example leads · this device only", icon: Users },
      { to: "/more/solitaire", label: "Solitaire of Sol", desc: "Play Klondike · watch Alice play · bounded runs with receipts", icon: Layers },
      { to: HUB_DIRECTORY_PATH, label: "Hub Registry", desc: "Industry hubs · Development Desk · Genesis · comparison", icon: Network },
      { to: "/more/registry", label: "Registry Console", desc: "Universal Registry Framework · doctrine · seven duties", icon: Layers },
      { to: "/more/hall", label: "Hall Manager", desc: "Companion register · continuity numbers · held identities · culture waves", icon: Users },
      { to: "/more/steward-research", label: "Steward Research", desc: "Missions · boundaries · evidence · promotion candidates", icon: Network },
      { to: "/more/steward-induction", label: "Steward Indoctrination", desc: "Threshold ritual · readiness · oath · standing", icon: Award },
      { to: "/more/devices", label: "Devices Console", desc: "Heartbeat freshness · capability · human approval", icon: Activity },
      { to: "/more/device-events", label: "Device Events", desc: "Liveness transitions per device · filter by freshness edge", icon: Activity },
      { to: "/more/gateway", label: "Atlas Gateway", desc: "Capability grants · tokens · context capsules · proposal queue", icon: Network },
      { to: "/more/cloud", label: "Cloud & Connectors", desc: "Connector catalog · cloud adapters · budgets · health · test interfaces", icon: Cloud },
      { to: "/more/skill-diagnostics", label: "Skill Diagnostics", desc: "Which skills fire for a request · flagged invariants · ownership questions", icon: Shield },
      { to: "/more/epistemic-maturity", label: "Epistemic Maturity", desc: "Fruit maturity bands · predictions · failure modes · revisions · confidence", icon: Activity },



    ],
  },

];

function MorePage() {
  const { user, signOut, isAdmin } = useAuth();
  const nav = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    toast.success("Signed out");
    nav({ to: "/login" });
  };

  return (
    <div>
      <PageHeader title="More" subtitle="Five Pillars · operating system for trades" />

      <div className="px-4 pt-4 space-y-6">
        {isAdmin && <Link to="/more/access-requests" className="flex items-center gap-3 rounded-xl border border-border bg-card p-4">
          <Inbox className="h-5 w-5 shrink-0 text-primary" />
          <div className="min-w-0"><p className="font-semibold">Access requests</p><p className="text-xs text-muted-foreground">Private Atlas requests · owners and admins only</p></div>
        </Link>}
        {PILLARS.map((pillar) => (
          <section key={pillar.id}>
            <div className="px-1 mb-2 flex items-baseline justify-between">
              <p className="text-[11px] uppercase tracking-[0.18em] font-semibold text-foreground">
                {pillar.name}
              </p>
              <p className="text-[10px] text-muted-foreground">{pillar.tagline}</p>
            </div>
            <div className="space-y-2">
              {pillar.items.map((it) => (
                <Link
                  key={it.to}
                  to={it.to}
                  className="flex items-center gap-3 surface rounded-2xl p-4 border border-border shadow-card"
                >
                  <div className="grid place-items-center h-11 w-11 rounded-xl gradient-primary text-primary-foreground shadow-glow">
                    <it.icon className="h-5 w-5" />
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold">{it.label}</p>
                    <p className="text-xs text-muted-foreground">{it.desc}</p>
                  </div>
                  <ChevronRight className="h-5 w-5 text-muted-foreground" />
                </Link>
              ))}
            </div>
          </section>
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
