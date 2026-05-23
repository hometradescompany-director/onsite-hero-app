// Placeholder SOP section. Renders sop steps + photo requirements.
// A future SOP editor will replace this view; consumers should keep using
// this component so the upgrade is transparent.
import { Camera, ListChecks, Wrench, Package } from "lucide-react";
import type { Service } from "../types";

export function ServiceSopSection({ service }: { service: Service }) {
  return (
    <section className="rounded-2xl border border-border bg-[var(--surface)] shadow-card p-4 space-y-5">
      <header className="flex items-center justify-between">
        <h3 className="text-xs uppercase tracking-wider text-muted-foreground">Standard operating procedure</h3>
        <span className="text-[10px] text-muted-foreground italic">Preview — editor coming soon</span>
      </header>

      <Block icon={ListChecks} title="Steps">
        {service.sopSteps.length === 0 ? (
          <Empty>No SOP steps defined yet.</Empty>
        ) : (
          <ol className="space-y-2">
            {[...service.sopSteps].sort((a, b) => a.order - b.order).map((s) => (
              <li key={s.order} className="flex gap-3">
                <span className="shrink-0 h-6 w-6 rounded-full bg-primary/10 text-primary text-xs font-semibold grid place-items-center">
                  {s.order}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium">{s.title}</p>
                  {s.detail && <p className="text-xs text-muted-foreground mt-0.5">{s.detail}</p>}
                </div>
              </li>
            ))}
          </ol>
        )}
      </Block>

      <Block icon={Wrench} title="Required tools">
        {service.requiredTools.length === 0 ? <Empty>None listed.</Empty> : (
          <ul className="flex flex-wrap gap-1.5">
            {service.requiredTools.map((t) => (
              <li key={t} className="text-[11px] px-2 py-0.5 rounded-full bg-muted border border-border">{t}</li>
            ))}
          </ul>
        )}
      </Block>

      <Block icon={Package} title="Required materials">
        {service.requiredMaterials.length === 0 ? <Empty>None listed.</Empty> : (
          <ul className="space-y-1">
            {service.requiredMaterials.map((m, i) => (
              <li key={`${m.name}-${i}`} className="text-xs text-muted-foreground">
                • {m.name}{m.qty ? ` — ${m.qty}` : ""}{m.brand ? ` (${m.brand})` : ""}
              </li>
            ))}
          </ul>
        )}
      </Block>

      <Block icon={Camera} title="Photo requirements">
        {service.photoRequirements.length === 0 ? <Empty>None defined.</Empty> : (
          <ul className="space-y-1.5">
            {service.photoRequirements.map((p, i) => (
              <li key={i} className="text-xs">
                <span className="font-medium">{p.stage}:</span>{" "}
                <span className="text-muted-foreground">{p.description}</span>
              </li>
            ))}
          </ul>
        )}
      </Block>
    </section>
  );
}

function Block({
  icon: Icon,
  title,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1.5 inline-flex items-center gap-1.5">
        <Icon className="h-3 w-3" /> {title}
      </p>
      {children}
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="text-xs text-muted-foreground italic">{children}</p>;
}
