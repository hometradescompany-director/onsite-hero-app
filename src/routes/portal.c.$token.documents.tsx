import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Suspense } from "react";
import { FileText } from "lucide-react";
import { getCustomerPortalDocuments } from "@/modules/customer-portal/lib/portal.functions";

export const Route = createFileRoute("/portal/c/$token/documents")({
  head: () => ({ meta: [{ name: "robots", content: "noindex, nofollow" }] }),
  component: () => (
    <Suspense fallback={<div className="text-sm text-muted-foreground">Loading…</div>}>
      <DocsList />
    </Suspense>
  ),
});

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

function DocsList() {
  const { token } = Route.useParams();
  const load = useServerFn(getCustomerPortalDocuments);
  const docs = useSuspenseQuery({
    queryKey: ["portal-documents", token],
    queryFn: () => load({ data: { token } }),
    staleTime: 30_000,
  }).data ?? [];

  if (!docs.length) {
    return <p className="text-sm text-muted-foreground">No documents on record yet.</p>;
  }

  return (
    <>
      <ul className="space-y-2">
        {docs.map((d) => (
          <li key={d.id} className="rounded-2xl border border-border bg-[var(--surface)] p-4 flex items-center gap-3">
            <span className="h-9 w-9 rounded-xl bg-[var(--accent)] grid place-items-center text-[var(--accent-foreground)]">
              <FileText className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium truncate">{d.name}</p>
              <p className="text-[11px] text-muted-foreground">
                {d.doc_type ?? "Document"} · {fmtDate(d.created_at)}
              </p>
            </div>
          </li>
        ))}
      </ul>
      <p className="text-[11px] text-muted-foreground mt-4">
        Need a copy of any of these? Reply to your tradesperson and they'll send it through.
      </p>
    </>
  );
}
