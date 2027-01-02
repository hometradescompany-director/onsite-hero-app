import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCommercialHubOffers } from "./useCommercialHubOffers";

export function CommercialHubDirectory() {
  const catalogue = useCommercialHubOffers();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const query = search.trim().toLowerCase();
  const matches = (catalogue.data ?? []).filter((offer) =>
    [offer.label, offer.sectorLabel, offer.key].some((value) =>
      value.toLowerCase().includes(query),
    ),
  );
  const visible = matches.slice(page * 10, page * 10 + 10);
  return (
    <section aria-labelledby="commercial-hubs-heading" className="space-y-3">
      <h2 id="commercial-hubs-heading" className="text-lg font-semibold">
        Commercial onboarding profiles
      </h2>
      <p className="text-sm text-muted-foreground">
        Shared Atlas business services. Profiles accept requests; activation and domain services
        require review.
      </p>
      {catalogue.isLoading && <p role="status">Loading onboarding profiles…</p>}
      {catalogue.isError && (
        <div className="space-y-2">
          <p role="alert">
            The catalogue could not be loaded. General access requests remain available.
          </p>
          <button
            type="button"
            className="rounded border px-3 py-1.5 disabled:opacity-50"
            disabled={catalogue.isFetching}
            onClick={() => {
              void catalogue.refetch();
            }}
          >
            {catalogue.isFetching ? "Retrying profiles…" : "Retry loading profiles"}
          </button>
        </div>
      )}
      {catalogue.isSuccess && (
        <>
          <Label htmlFor="commercial-hubs-search">Find a profile</Label>
          <Input
            id="commercial-hubs-search"
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(0);
            }}
            placeholder="Search by occupation or sector"
          />
          <p role="status" className="text-sm text-muted-foreground">
            {matches.length} of {catalogue.data.length} configured profiles
          </p>
          <ul className="divide-y divide-border rounded-xl border">
            {visible.map((offer) => (
              <li key={offer.key} className="flex flex-wrap items-center justify-between gap-3 p-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{offer.label}</p>
                  <p className="text-xs text-muted-foreground">
                    {offer.sectorLabel} · {offer.offerSummary}
                  </p>
                </div>
                <a
                  className="text-sm font-medium text-primary underline underline-offset-4"
                  href={`/?hub=${encodeURIComponent(offer.key)}#request-access`}
                >
                  Request onboarding<span className="sr-only"> for {offer.label}</span>
                </a>
              </li>
            ))}
          </ul>
          {matches.length === 0 && <p>No matching profiles.</p>}
          {matches.length > 10 && (
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                className="rounded border px-3 py-1.5 disabled:opacity-50"
                disabled={page === 0}
                onClick={() => setPage((value) => value - 1)}
              >
                Previous
              </button>
              <span className="text-sm">
                Page {page + 1} of {Math.ceil(matches.length / 10)}
              </span>
              <button
                type="button"
                className="rounded border px-3 py-1.5 disabled:opacity-50"
                disabled={(page + 1) * 10 >= matches.length}
                onClick={() => setPage((value) => value + 1)}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
