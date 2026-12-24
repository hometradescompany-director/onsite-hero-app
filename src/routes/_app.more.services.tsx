import { pageHead } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import {
  ServiceCard,
  ServiceDetailView,
  useServices,
  SERVICE_CATEGORIES,
  type ServiceCategory,
  type Service,
} from "@/modules/services";
import { ArrowLeft, Search } from "lucide-react";

export const Route = createFileRoute("/_app/more/services")({
  head: () => pageHead("Services", "The services offered and how each is described and priced."),
  component: ServicesPage,
});

function ServicesPage() {
  const [category, setCategory] = useState<ServiceCategory | "All">("All");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Service | null>(null);
  const services = useServices({ category, search });

  if (selected) {
    return (
      <div>
        <PageHeader title={selected.title} subtitle="Service detail" back="/more" />
        <div className="px-4 pt-2 pb-6">
          <button
            onClick={() => setSelected(null)}
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground mb-3"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to library
          </button>
          <ServiceDetailView service={selected} />
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Service Library" subtitle="Pricebook engine" back="/more" />
      <div className="px-4 pt-3 pb-6 space-y-4">
        <div className="relative">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search services, tags…"
            className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-input border border-border text-sm"
          />
        </div>

        <div className="flex gap-1.5 overflow-x-auto -mx-4 px-4 pb-1">
          {(["All", ...SERVICE_CATEGORIES] as const).map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                category === c
                  ? "bg-primary text-primary-foreground border-transparent"
                  : "bg-background border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        {services.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">No services match.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {services.map((s) => (
              <ServiceCard key={s.id} service={s} onClick={setSelected} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
