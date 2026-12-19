import { Link } from "@tanstack/react-router";
import { HtcCard, SectionHeader } from "@/components/htc";
import { projectConnectorCatalog } from "@/modules/software/connector-catalog";

const LABELS = {
  declared: "Declared · connection unverified",
  registration_required: "External registration required",
  qualification_required: "Qualification required",
} as const;

export function ConnectorCatalogPanel() {
  return (
    <section className="px-4 py-4 space-y-4" aria-label="Connector catalog">
      <SectionHeader title="Connectors" eyebrow="Declared capabilities · independent authority" />
      <p className="text-sm text-muted-foreground">
        This catalog describes integration seams, not connected accounts. Actual connection state is unknown until the
        owning adapter supplies current evidence. No entry grants tool execution, access to credentials, or production authority.
      </p>
      <div className="grid gap-3 md:grid-cols-2">
        {projectConnectorCatalog().map(entry => (
          <HtcCard key={entry.id}>
            <article className="p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h3 className="font-semibold">{entry.name}</h3>
                <span className="text-xs border border-border rounded-full px-2 py-1">{entry.direction}</span>
              </div>
              <p className="text-sm font-medium text-amber-400">{LABELS[entry.standing]}</p>
              <dl className="text-sm space-y-2">
                <div><dt className="text-muted-foreground">Mechanism</dt><dd>{entry.mechanism}</dd></div>
                <div><dt className="text-muted-foreground">Existing seam</dt><dd>{entry.existingSeam}</dd></div>
                <div><dt className="text-muted-foreground">Next gate</dt><dd>{entry.nextGate}</dd></div>
              </dl>
              {entry.id === "chatgpt-mcp" && <Link to="/more/gateway" className="text-sm text-primary underline">Inspect Atlas Gateway</Link>}
              {entry.id === "lovable-mcp" && <a href="https://lovable.dev/dashboard?connectors" target="_blank" rel="noreferrer" className="text-sm text-primary underline">Open Lovable connector setup</a>}
            </article>
          </HtcCard>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">Existing credential controls remain in Cloud Console. No connector is activated here.</p>
    </section>
  );
}
