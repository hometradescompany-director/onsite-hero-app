import { createFileRoute, Link } from "@tanstack/react-router";
import { useStore, customerById, fmtMoney, fmtTime, fmtDate, JOB_STATUSES, type JobStatus, store } from "@/lib/store";
import { StatusBadge, toneForJob } from "@/components/StatusBadge";
import { PageHeader } from "@/components/PageHeader";
import { Calendar, ChevronRight, DollarSign, Hammer, Phone, TrendingUp } from "lucide-react";

export const Route = createFileRoute("/_app/dashboard")({
  component: Dashboard,
});

function Dashboard() {
  const jobs = useStore((s) => s.jobs);
  const leads = useStore((s) => s.leads);
  const invoices = useStore((s) => s.invoices);

  const today = new Date(); today.setHours(0,0,0,0);
  const tomorrow = today.getTime() + 86400000;
  const todays = jobs.filter((j) => j.scheduledFor >= today.getTime() && j.scheduledFor < tomorrow);
  const upcoming = jobs.filter((j) => j.scheduledFor >= tomorrow).slice(0, 3);

  const depositsOutstanding = jobs.reduce((a, j) => a + Math.max(0, j.depositRequired - j.depositReceived), 0);
  const openLeadValue = leads.filter((l) => l.stage !== "Won" && l.stage !== "Lost").reduce((a, l) => a + l.value, 0);
  const unpaidInvoices = invoices.filter((i) => !i.paid).reduce((a, i) => a + (i.amount - i.depositPaid), 0);

  return (
    <div>
      <PageHeader
        title="Today"
        subtitle={new Date().toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "long" })}
      />

      <div className="px-4 pt-4 space-y-5">
        <div className="grid grid-cols-3 gap-2">
          <Stat icon={Calendar} label="Today" value={String(todays.length)} hint="jobs" />
          <Stat icon={DollarSign} label="Deposits" value={fmtMoney(depositsOutstanding)} hint="outstanding" tone="warning" />
          <Stat icon={TrendingUp} label="Pipeline" value={fmtMoney(openLeadValue)} hint="open leads" tone="info" />
        </div>

        <Section title="Today's jobs" action={{ to: "/jobs", label: "All jobs" }}>
          {todays.length === 0 ? (
            <Empty msg="Nothing scheduled today. Enjoy the breather." />
          ) : (
            <div className="space-y-2">
              {todays.map((j) => <JobRow key={j.id} job={j} />)}
            </div>
          )}
        </Section>

        <Section title="Coming up">
          {upcoming.length === 0 ? <Empty msg="No upcoming jobs scheduled." /> : (
            <div className="space-y-2">{upcoming.map((j) => <JobRow key={j.id} job={j} />)}</div>
          )}
        </Section>

        <Section title="Money in" action={{ to: "/more/invoices", label: "Invoices" }}>
          <div className="surface rounded-2xl p-4 border border-border shadow-card">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-wider text-muted-foreground">Unpaid balance</p>
                <p className="text-2xl font-semibold mt-1">{fmtMoney(unpaidInvoices)}</p>
              </div>
              <div className="grid place-items-center h-12 w-12 rounded-2xl gradient-primary text-primary-foreground shadow-glow">
                <DollarSign className="h-6 w-6" />
              </div>
            </div>
          </div>
        </Section>
      </div>
    </div>
  );
}

function Stat({ icon: Icon, label, value, hint, tone = "default" }: any) {
  const toneCls = tone === "warning" ? "text-warning" : tone === "info" ? "text-info" : "text-primary";
  return (
    <div className="surface rounded-2xl p-3 border border-border shadow-card">
      <Icon className={`h-4 w-4 ${toneCls}`} />
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground mt-2">{label}</p>
      <p className="text-base font-semibold leading-tight mt-0.5 truncate">{value}</p>
      <p className="text-[10px] text-muted-foreground">{hint}</p>
    </div>
  );
}

function Section({ title, action, children }: { title: string; action?: { to: string; label: string }; children: React.ReactNode }) {
  return (
    <section>
      <div className="flex items-center justify-between mb-2 px-1">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{title}</h2>
        {action ? (
          <Link to={action.to} className="text-xs font-medium text-primary inline-flex items-center gap-0.5">
            {action.label} <ChevronRight className="h-3 w-3" />
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}

function Empty({ msg }: { msg: string }) {
  return <div className="surface rounded-2xl border border-border border-dashed p-6 text-center text-sm text-muted-foreground">{msg}</div>;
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
    <Link to="/jobs/$id" params={{ id: job.id }} className="block surface rounded-2xl p-3.5 border border-border shadow-card active:scale-[0.99] transition">
      <div className="flex items-start gap-3">
        <div className="grid place-items-center h-11 w-11 rounded-xl bg-accent text-foreground shrink-0">
          <Hammer className="h-5 w-5" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <p className="font-semibold text-[15px] truncate">{job.title}</p>
            <button onClick={cycle} className="shrink-0">
              <StatusBadge tone={toneForJob(job.status)}>{job.status}</StatusBadge>
            </button>
          </div>
          <p className="text-xs text-muted-foreground truncate mt-0.5">{c?.name} · {c?.address}</p>
          <div className="flex items-center gap-3 mt-2 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1"><Calendar className="h-3 w-3" />{fmtDate(job.scheduledFor)} · {fmtTime(job.scheduledFor)}</span>
            {c?.phone ? <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" />{c.phone}</span> : null}
          </div>
        </div>
      </div>
    </Link>
  );
}
