// Portal Documents — Mission Control glassmorphism.
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Suspense } from "react";
import { FileText, ShieldCheck } from "lucide-react";
import { getCustomerPortalDocuments } from "@/modules/customer-portal/lib/portal.functions";

export const Route = createFileRoute("/portal/c/$token/documents")({
  head: () => ({ meta: [{ name: "robots", content: "noindex, nofollow" }] }),
  component: () => (
    <Suspense fallback={<Skeleton />}>
      <DocsList />
    </Suspense>
  ),
});

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

function Header({ count }: { count: number }) {
  return (
    <header className="mb-4">
      <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Documents</p>
      <div className="flex items-baseline justify-between gap-3 mt-0.5">
        <h1 className="text-xl font-semibold">Certificates & records</h1>
        <span className="text-[10px] uppercase tracking-widest text-signal glass px-2 py-1 rounded-full inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--primary)] pulse-ring" />
          {count} on file
        </span>
      </div>
    </header>
  );
}

function Skeleton() {
  return (
    <>
      <Header count={0} />
      <div className="space-y-2">
        {[0,1,2].map((i) => <div key={i} className="glass rounded-2xl h-16 animate-pulse" />)}
      </div>
    </>
  );
}

function EmptyState() {
  return (
    <div className="glass-strong rounded-2xl p-8 text-center">
      <span className="mx-auto h-12 w-12 rounded-2xl glass grid place-items-center text-[var(--primary)]">
        <ShieldCheck className="h-5 w-5" />
      </span>
      <p className="text-sm font-semibold mt-3">No documents yet</p>
      <p className="text-xs text-muted-foreground mt-1">
        Certificates, warranties and reports will land here as they're issued.
      </p>
    </div>
  );
}

function DocsList() {
  const { token } = Route.useParams();
  const load = useServerFn(getCustomerPortalDocuments);
  const docs = useSuspenseQuery({
    queryKey: ["portal-documents", token],
    queryFn: () => load({ data: { token } }),
    staleTime: 30_000,
  }).data ?? [];

  return (
    <>
      <Header count={docs.length} />
      {!docs.length ? <EmptyState /> : (
        <>
          <ul className="space-y-2">
            {docs.map((d) => (
              <li
                key={d.id}
                className="glass-strong rounded-2xl p-3.5 border hairline flex items-center gap-3 transition-transform active:scale-[0.99]"
              >
                <span className="h-10 w-10 rounded-xl glass grid place-items-center text-[var(--primary)] shrink-0">
                  <FileText className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold truncate">{d.name}</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                    {d.doc_type ?? "Document"} · {fmtDate(d.created_at)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-muted-foreground mt-4 text-center">
            Need a copy? Reply to your tradesperson and they'll send it through.
          </p>
        </>
      )}
    </>
  );
}
