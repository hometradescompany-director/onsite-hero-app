// Software Hub — component handoff receipts. Read-only, admin-gated projection of
// accepted consumer events under their federation identity (metadata only).
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { HtcCard, SectionHeader } from "@/components/htc";
import { Chip } from "@/components/software/primitives";
import { listComponentReceipts } from "@/modules/gateway";

export const Route = createFileRoute("/_app/more/software/receipts")({
  head: () => ({
    meta: [
      { title: "Handoff receipts — Atlas Software Hub" },
      {
        name: "description",
        content:
          "Accepted consumer events shown under their federation identity. A receipt proves Atlas accepted one envelope, nothing more.",
      },
    ],
  }),
  component: ReceiptsPage,
});

function ReceiptsPage() {
  const fetchReceipts = useServerFn(listComponentReceipts);
  const q = useQuery({ queryKey: ["software.component-receipts"], queryFn: () => fetchReceipts() });

  return (
    <div className="space-y-4 pb-6">
      <SectionHeader eyebrow="Handoffs" title="Component receipts" />
      {q.isLoading && <p className="text-sm text-muted-foreground">Reading the Atlas spine…</p>}
      {q.isError && (
        <HtcCard variant="glass" className="p-4 text-sm" role="alert">
          Receipts unavailable (fail closed):{" "}
          {q.error instanceof Error ? q.error.message : "unknown error"}
        </HtcCard>
      )}
      {q.data && (
        <>
          {q.data.components.map((c) => {
            const key =
              c.identity.kind === "bound"
                ? c.identity.softwareId
                : `unbound:${c.identity.clientSlug}`;
            return (
              <HtcCard key={key} variant="glass" className="space-y-2 p-4 [overflow-wrap:anywhere]">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-[14px] font-semibold">
                    {c.identity.kind === "bound" ? c.identity.displayName : c.identity.clientSlug}
                  </h3>
                  <Chip>
                    {c.identity.kind === "bound" ? "federation identity" : "unbound client slug"}
                  </Chip>
                  <Chip>{c.standing.replace(/_/g, " ")}</Chip>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {c.acceptedCount} accepted
                  </span>
                </div>
                {c.anomalies.map((a) => (
                  <p key={a} className="text-[11.5px] text-amber-400">
                    {a}
                  </p>
                ))}
                <ul className="space-y-0.5">
                  {c.receipts.map((r) => (
                    <li
                      key={r.atlasEventId}
                      className="font-mono text-[10.5px] text-muted-foreground"
                    >
                      {r.occurredAt} · {r.eventName} · source {r.sourceEventId} · atlas{" "}
                      {r.atlasEventId}
                    </li>
                  ))}
                </ul>
              </HtcCard>
            );
          })}
          {q.data.rejectedRows.length > 0 && (
            <p className="text-[11.5px] text-amber-400">
              {q.data.rejectedRows.length} spine rows looked like receipts but were malformed and
              are not counted.
            </p>
          )}
          <ul className="space-y-0.5 text-[11px] italic text-muted-foreground">
            {q.data.noClaims.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
