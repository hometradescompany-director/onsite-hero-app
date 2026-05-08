import { createFileRoute, Link } from "@tanstack/react-router";
import { useStore, fmtMoney, fmtDate, PORTAL_STAGES, type PortalStage } from "@/lib/store";
import { Hammer, FileText, Receipt, MessageSquare, ShieldCheck } from "lucide-react";

export const Route = createFileRoute("/portal/$customerId/")({
  component: PortalHome,
});

function deriveStage(status: string, fallback?: PortalStage): PortalStage {
  if (fallback) return fallback;
  if (status === "Completed" || status === "Invoiced") return "Completed";
  if (status === "In progress") return "Work in progress";
  if (status === "On hold") return "Awaiting weather";
  return "Inspection scheduled";
}

function PortalHome() {
  const { customerId } = Route.useParams();
  const jobs = useStore((s) => s.jobs.filter((j) => j.customerId === customerId));
  const quotes = useStore((s) => s.quotes.filter((q) => q.customerId === customerId));
  const invoices = useStore((s) => s.invoices.filter((i) => i.customerId === customerId));
  const messages = useStore((s) => s.messages.filter((m) => m.customerId === customerId));
  const docs = useStore((s) => s.documents.filter((d) => d.customerId === customerId));

  const activeJob = jobs.find((j) => j.status !== "Completed" && j.status !== "Invoiced") ?? jobs[0];
  const stage = activeJob ? deriveStage(activeJob.status, activeJob.portalStage) : null;
  const stageIdx = stage ? PORTAL_STAGES.indexOf(stage) : -1;
  const unreadMsgs = messages.filter((m) => m.from === "trade" && !m.read).length;
  const owing = invoices.reduce((a, i) => a + (i.paid ? 0 : i.amount - i.depositPaid), 0);
  const pendingQuote = quotes.find((q) => q.status === "Sent");

  return (
    <div className="space-y-5">
      {activeJob && stage && (
        <section className="rounded-3xl bg-[var(--surface)] border border-border shadow-card p-5">
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Current job</p>
          <h2 className="text-lg font-semibold mt-1">{activeJob.title}</h2>
          <p className="text-xs text-muted-foreground">{fmtDate(activeJob.scheduledFor)}</p>

          <div className="mt-5">
            <div className="flex items-center justify-between text-[11px] text-muted-foreground mb-2">
              <span>Progress</span>
              <span className="font-medium text-foreground">{stage}</span>
            </div>
            <div className="h-2 rounded-full bg-[var(--muted)] overflow-hidden">
              <div className="h-full gradient-primary transition-all" style={{ width: `${((stageIdx + 1) / PORTAL_STAGES.length) * 100}%` }} />
            </div>
            <ol className="mt-4 grid grid-cols-2 gap-y-1.5 text-[11px]">
              {PORTAL_STAGES.map((s, i) => (
                <li key={s} className={`flex items-center gap-1.5 ${i <= stageIdx ? "text-foreground" : "text-muted-foreground/60"}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${i <= stageIdx ? "bg-[var(--primary)]" : "bg-[var(--muted-foreground)]/40"}`} />
                  {s}
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Tile to="/portal/$customerId/quotes" icon={FileText} label="Quotes" value={pendingQuote ? "Action needed" : `${quotes.length} on file`} highlight={!!pendingQuote} />
        <Tile to="/portal/$customerId/invoices" icon={Receipt} label="Balance" value={owing > 0 ? fmtMoney(owing) + " owing" : "All paid"} highlight={owing > 0} />
        <Tile to="/portal/$customerId/messages" icon={MessageSquare} label="Messages" value={unreadMsgs > 0 ? `${unreadMsgs} new` : `${messages.length} total`} highlight={unreadMsgs > 0} />
        <Tile to="/portal/$customerId/documents" icon={ShieldCheck} label="Warranty & docs" value={`${docs.length} items`} />
      </div>

      <Link to="/portal/$customerId/jobs" params={{ customerId }} as any className="flex items-center justify-between rounded-2xl bg-[var(--surface)] border border-border p-4">
        <div className="flex items-center gap-3">
          <span className="h-9 w-9 rounded-xl bg-[var(--accent)] grid place-items-center text-[var(--accent-foreground)]"><Hammer className="h-4 w-4" /></span>
          <div>
            <p className="text-sm font-medium">All your jobs</p>
            <p className="text-[11px] text-muted-foreground">{jobs.length} job{jobs.length === 1 ? "" : "s"} on record</p>
          </div>
        </div>
        <span className="text-xs text-muted-foreground">View →</span>
      </Link>
    </div>
  );
}

function Tile({ to, icon: Icon, label, value, highlight }: any) {
  const { customerId } = Route.useParams();
  return (
    <Link to={to} params={{ customerId }} as any className={`rounded-2xl border p-4 bg-[var(--surface)] ${highlight ? "border-[var(--primary)]/50 shadow-glow" : "border-border"}`}>
      <Icon className={`h-4 w-4 ${highlight ? "text-[var(--primary)]" : "text-muted-foreground"}`} />
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground mt-2">{label}</p>
      <p className={`text-sm font-semibold mt-0.5 ${highlight ? "text-[var(--primary)]" : ""}`}>{value}</p>
    </Link>
  );
}
