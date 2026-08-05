// Hub Console — the operational lens of Atlas.
// Refactored from the former /dashboard route. Global state when nothing is
// selected; contextual banner + focused descent when the shell holds a
// selected entity from the Map or Companions lens.
// Home — Mission Control.
// Consumes universal HTC primitives (MetricCard, HtcCard, SectionHeader,
// EventStream, LivePulse). Same store data as before; the redesign is
// visual/experiential only. Every future dashboard reuses these blocks.
import { Link } from "@tanstack/react-router";
import {
  useStore, customerById, fmtMoney, fmtTime, fmtDate,
  JOB_STATUSES, type JobStatus, store,
} from "@/lib/store";
import { StatusBadge, toneForJob } from "@/components/StatusBadge";
import {
  Calendar, ChevronRight, DollarSign, Hammer, Phone,
  TrendingUp, Zap, FileText, Users, Building2, Crosshair, X,
} from "lucide-react";
import { HtcCard, MetricCard, SectionHeader, EventStream, LivePulse } from "@/components/htc";
import { useAuth } from "@/features/auth/AuthProvider";


function greeting() {
  const h = new Date().getHours();
  if (h < 5) return "Late one";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  if (h < 21) return "Good evening";
  return "Good evening";
}

const QUICK_ACTIONS = [
  { to: "/quotes/new", label: "New quote", icon: FileText },
  { to: "/jobs", label: "New job", icon: Hammer },
  { to: "/customers", label: "New customer", icon: Users },
  { to: "/more/properties", label: "New property", icon: Building2 },
  { to: "/more/document-intake", label: "Upload doc", icon: Zap },
] as const;

export function HubConsole({ context }: { context?: { kind: string; id: string; label: string } | null }) {
  const { user } = useAuth();
  const jobs = useStore((s) => s.jobs);
  const leads = useStore((s) => s.leads);
  const invoices = useStore((s) => s.invoices);

  const today = new Date(); today.setHours(0, 0, 0, 0);
  const tomorrow = today.getTime() + 86400000;
  const todays = jobs.filter((j) => j.scheduledFor >= today.getTime() && j.scheduledFor < tomorrow);
  const upcoming = jobs.filter((j) => j.scheduledFor >= tomorrow).slice(0, 3);

  const depositsOutstanding = jobs.reduce((a, j) => a + Math.max(0, j.depositRequired - j.depositReceived), 0);
  const openLeadValue = leads.filter((l) => l.stage !== "Won" && l.stage !== "Lost").reduce((a, l) => a + l.value, 0);
  const unpaidInvoices = invoices.filter((i) => !i.paid).reduce((a, i) => a + (i.amount - i.depositPaid), 0);
  const activeJobs = jobs.filter((j) => j.status !== "Invoiced" && j.status !== "On hold").length;

  const name = user?.email?.split("@")[0]?.split(".")[0] ?? "";
  const displayName = name ? name.charAt(0).toUpperCase() + name.slice(1) : "";

  return (
    <div className="animate-rise">
      {context && (
        <section className="px-4 pt-3">
          <div className="glass rounded-2xl px-3.5 py-3 flex items-center gap-3">
            <span className="grid place-items-center h-9 w-9 rounded-xl bg-primary/10 text-primary shrink-0">
              <Crosshair className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                Active context · {context.kind}
              </p>
              <p className="text-[13px] font-semibold truncate">{context.label}</p>
            </div>
            <Link
              to="/atlas/map"
              search={{ selKind: context.kind, selId: context.id, selLabel: context.label }}
              className="shrink-0 text-[11px] font-semibold text-primary"
            >
              View on Map
            </Link>
            <Link
              to="/atlas/hub"
              search={{ selKind: undefined, selId: undefined, selLabel: undefined }}
              className="shrink-0 grid place-items-center h-7 w-7 rounded-lg text-muted-foreground hover:text-foreground"
              aria-label="Clear active context"
            >
              <X className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>
      )}
      {/* Hero band — greeting + live indicator */}
      <section className="px-4 pt-4 pb-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground/80 font-medium">
              {new Date().toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "long" })}
            </p>
            <h1 className="text-[26px] font-bold leading-tight tracking-tight mt-0.5">
              Mission Control
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              {greeting()}{displayName ? `, ${displayName}` : ""}
            </p>
            <div className="mt-2 flex items-center gap-2">
              <LivePulse label="System live" />
              <span className="text-[11px] text-muted-foreground">·</span>
              <span className="text-[11px] text-muted-foreground">{activeJobs} active jobs · {leads.length} leads</span>
            </div>
          </div>
        </div>
      </section>

      <div className="px-4 space-y-6">
        {/* KPI grid — the pulse of the business */}
        <section className="grid grid-cols-2 gap-2.5">
          <MetricCard
            label="Jobs today"
            value={todays.length}
            hint={todays.length === 0 ? "Clear runway" : "scheduled"}
            icon={Calendar}
            tone="primary"
            live
          />
          <MetricCard
            label="Deposits"
            value={depositsOutstanding}
            format={(n) => fmtMoney(n)}
            hint="outstanding"
            icon={DollarSign}
            tone="warning"
          />
          <MetricCard
            label="Pipeline"
            value={openLeadValue}
            format={(n) => fmtMoney(n)}
            hint="open leads"
            icon={TrendingUp}
            tone="info"
          />
          <MetricCard
            label="Unpaid"
            value={unpaidInvoices}
            format={(n) => fmtMoney(n)}
            hint="invoice balance"
            icon={FileText}
            tone="success"
          />
        </section>

        {/* Live Steward feed */}
        <EventStream limit={6} />

        {/* Quick create grid */}
        <section>
          <SectionHeader eyebrow="Momentum" title="Quick actions" />
          <div className="grid grid-cols-3 gap-2">
            {QUICK_ACTIONS.map((a) => (
              <Link
                key={a.to}
                to={a.to}
                className="glass rounded-2xl p-3 flex flex-col items-start gap-2 transition-all hover:-translate-y-0.5 hover:shadow-glow active:scale-[0.98]"
              >
                <span className="grid place-items-center h-8 w-8 rounded-xl bg-primary/10 text-primary">
                  <a.icon className="h-4 w-4" />
                </span>
                <span className="text-[12px] font-semibold leading-tight">{a.label}</span>
              </Link>
            ))}
          </div>
        </section>

        {/* Today's jobs */}
        <section>
          <SectionHeader
            eyebrow="Operations"
            title="Today's jobs"
            action={{ to: "/jobs", label: "All jobs" }}
            live={todays.length > 0}
          />
          {todays.length === 0 ? (
            <Empty msg="Nothing scheduled today. Enjoy the breather." />
          ) : (
            <div className="space-y-2">
              {todays.map((j) => <JobRow key={j.id} job={j} />)}
            </div>
          )}
        </section>

        {/* Coming up */}
        <section>
          <SectionHeader eyebrow="Ahead" title="Coming up" action={{ to: "/jobs", label: "Schedule" }} />
          {upcoming.length === 0 ? (
            <Empty msg="No upcoming jobs scheduled." />
          ) : (
            <div className="space-y-2">{upcoming.map((j) => <JobRow key={j.id} job={j} />)}</div>
          )}
        </section>

        {/* Money in — hero card */}
        <section>
          <SectionHeader eyebrow="Cashflow" title="Money in" action={{ to: "/more/invoices", label: "Invoices" }} />
          <HtcCard variant="elevated" className="p-5 relative overflow-hidden">
            <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full gradient-primary opacity-20 blur-3xl" />
            <div className="relative flex items-center justify-between gap-4">
              <div>
                <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground font-medium">Unpaid balance</p>
                <p className="num text-[32px] font-bold mt-1 leading-none tracking-tight">{fmtMoney(unpaidInvoices)}</p>
                <p className="text-[11px] text-muted-foreground mt-2">
                  Across {invoices.filter((i) => !i.paid).length} open invoices
                </p>
              </div>
              <div className="grid place-items-center h-14 w-14 rounded-2xl gradient-primary text-primary-foreground shadow-glow shrink-0">
                <DollarSign className="h-6 w-6" />
              </div>
            </div>
          </HtcCard>
        </section>
      </div>
    </div>
  );
}

function Empty({ msg }: { msg: string }) {
  return (
    <HtcCard variant="quiet" className="border-dashed p-6 text-center">
      <p className="text-sm text-muted-foreground">{msg}</p>
    </HtcCard>
  );
}

function JobRow({ job }: { job: ReturnType<typeof useStore<any>> extends infer X ? any : never }) {
  const c = customerById(job.customerId);
  const cycle = (e: React.MouseEvent) => {
    e.preventDefault();
    const idx = JOB_STATUSES.indexOf(job.status);
    const next = JOB_STATUSES[(idx + 1) % JOB_STATUSES.length] as JobStatus;
    store.set((s) => ({ ...s, jobs: s.jobs.map((j) => j.id === job.id ? { ...j, status: next } : j) }));
  };
  return (
    <Link
      to="/jobs/$id"
      params={{ id: job.id }}
      className="block glass rounded-2xl p-3.5 shadow-card transition-all hover:-translate-y-0.5 hover:shadow-glow active:scale-[0.995]"
    >
      <div className="flex items-start gap-3">
        <div className="grid place-items-center h-11 w-11 rounded-xl bg-primary/10 text-primary shrink-0">
          <Hammer className="h-5 w-5" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <p className="font-semibold text-[15px] truncate">{job.title}</p>
            <button onClick={cycle} className="shrink-0" aria-label="Cycle status">
              <StatusBadge tone={toneForJob(job.status)}>{job.status}</StatusBadge>
            </button>
          </div>
          <p className="text-[11px] text-muted-foreground truncate mt-0.5">{c?.name} · {c?.address}</p>
          <div className="flex items-center gap-3 mt-2 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1 num"><Calendar className="h-3 w-3" />{fmtDate(job.scheduledFor)} · {fmtTime(job.scheduledFor)}</span>
            {c?.phone ? <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" />{c.phone}</span> : null}
          </div>
        </div>
        <ChevronRight className="h-4 w-4 text-muted-foreground/50 self-center shrink-0" />
      </div>
    </Link>
  );
}
