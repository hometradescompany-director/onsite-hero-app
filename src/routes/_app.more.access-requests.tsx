import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/AuthProvider";
import { listAtlasAccessRequests } from "@/lib/atlas-access-request.functions";

export const Route = createFileRoute("/_app/more/access-requests")({
  validateSearch: (s: Record<string, unknown>): { page?: number } => {
    const n = Number(s["page"]);
    return Number.isFinite(n) ? { page: Math.min(100000, Math.max(1, Math.floor(n))) } : {};
  },
  head: () => ({ meta: [
    { title: "Access requests — Atlas" },
    { name: "description", content: "Private access requests for Atlas owners and administrators." },
    { property: "og:title", content: "Access requests — Atlas" },
    { property: "og:description", content: "Private Atlas access-request inbox." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  component: AccessRequestsPage,
});

function AccessRequestsPage() {
  const { user, isAdmin } = useAuth();
  const page = Route.useSearch().page ?? 1;
  const navigate = Route.useNavigate();
  const fetchRequests = useServerFn(listAtlasAccessRequests);
  const requests = useQuery({
    queryKey: ["atlas-access-requests", user?.id, page],
    queryFn: () => fetchRequests({ data: { page } }),
    enabled: !!user && isAdmin,
    retry: false,
  });
  return <div>
    <PageHeader title="Access requests" subtitle="Private requests to try Atlas" back="/more" />
    <div className="space-y-4 px-4 py-6">
      {!isAdmin ? <p role="alert">Only Atlas owners and admins can read access requests.</p> : <>
        <Button variant="outline" disabled={requests.isFetching} onClick={() => { void requests.refetch(); }}>Refresh requests</Button>
        {requests.isPending && <p role="status">Loading access requests…</p>}
        {requests.isError && <p role="alert">Access requests could not be loaded. Please try again.</p>}
        {requests.data && <>
          <p className="text-sm text-muted-foreground">{requests.data.count} requests · newest first</p>
          {requests.data.rows.length === 0 && <p>No requests on this page.</p>}
          {requests.data.rows.map((r) => <article key={r.id} className="space-y-2 rounded-xl border border-border bg-card p-5">
            <h2 className="text-lg font-semibold">{r.name} · {r.team}</h2>
            <p className="break-words text-sm">{r.email}</p>
            <p className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString()}{r.spam_suspected ? " · Possible automated submission; email suppressed" : ""}</p>
            <p className="whitespace-pre-wrap break-words text-sm">{r.message}</p>
          </article>)}
          <div className="flex items-center gap-3">
            <Button variant="outline" disabled={page <= 1} onClick={() => navigate({ to: ".", search: { page: page - 1 } })}>Previous page</Button>
            <span className="text-sm">Page {page}</span>
            <Button variant="outline" disabled={page * 20 >= requests.data.count} onClick={() => navigate({ to: ".", search: { page: page + 1 } })}>Next page</Button>
          </div>
        </>}
      </>}
    </div>
  </div>;
}