import { createFileRoute } from "@tanstack/react-router";
import { useStore, fmtDate } from "@/lib/store";
import { ShieldCheck, BookOpen, Palette, ClipboardCheck, Wrench } from "lucide-react";

export const Route = createFileRoute("/portal/$customerId/documents")({ component: PortalDocs });

const KIND_META: Record<string, { label: string; icon: any; tone: string }> = {
  warranty: { label: "Warranty", icon: ShieldCheck, tone: "text-[var(--success)] bg-[var(--success)]/10" },
  manual: { label: "Manual", icon: BookOpen, tone: "text-[var(--info)] bg-[var(--info)]/10" },
  inspection: { label: "Inspection", icon: ClipboardCheck, tone: "text-[var(--primary)] bg-[var(--primary)]/10" },
  paint: { label: "Paint code", icon: Palette, tone: "text-[var(--accent-foreground)] bg-[var(--accent)]" },
  guide: { label: "Care guide", icon: Wrench, tone: "text-[var(--accent-foreground)] bg-[var(--accent)]" },
};

function PortalDocs() {
  const { customerId } = Route.useParams();
  const docs = useStore((s) => s.documents.filter((d) => d.customerId === customerId));

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Warranty & documentation</h2>
        <p className="text-xs text-muted-foreground">Warranties, manuals, paint codes & inspection reports — all in one place.</p>
      </div>

      {docs.length === 0 && <p className="text-sm text-muted-foreground">Nothing on file yet.</p>}

      <div className="space-y-2">
        {docs.map((d) => {
          const meta = KIND_META[d.kind];
          const Icon = meta.icon;
          const expired = d.expiresAt && d.expiresAt < Date.now();
          return (
            <div key={d.id} className="rounded-2xl bg-[var(--surface)] border border-border shadow-card p-4 flex gap-3">
              <span className={`h-10 w-10 shrink-0 rounded-xl grid place-items-center ${meta.tone}`}>
                <Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{meta.label}</p>
                  {d.expiresAt && (
                    <span className={`text-[10px] font-medium ${expired ? "text-destructive" : "text-muted-foreground"}`}>
                      {expired ? "Expired" : "Until"} {fmtDate(d.expiresAt)}
                    </span>
                  )}
                </div>
                <p className="text-sm font-semibold">{d.title}</p>
                {d.detail && <p className="text-xs text-muted-foreground mt-0.5">{d.detail}</p>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
