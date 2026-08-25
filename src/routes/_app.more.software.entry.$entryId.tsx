// Software Hub — read-only detail page for a single declared registry entry.
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { HtcCard, SectionHeader } from "@/components/htc";
import { Chip, KV } from "@/components/software/primitives";
import { resolveSoftwareEntry } from "@/modules/software/entry-detail";

export const Route = createFileRoute("/_app/more/software/entry/$entryId")({
  head: () => ({
    meta: [
      { title: "Registry Entry — Software Hub — Atlas" },
      {
        name: "description",
        content:
          "Read-only detail for one declared software registry entry: fields, relationships, related products, repositories and modules, and its evidence chain.",
      },
      { property: "og:title", content: "Registry Entry — Software Hub — Atlas" },
      {
        property: "og:description",
        content: "One declared entry, its relationships and the evidence chain behind it. Nothing inferred.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: EntryDetailPage,
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Renders any declared value, preserving typed absence. */
function ValueView({ value }: { value: unknown }) {
  if (value === null || value === undefined) {
    return <span className="text-[12px] text-muted-foreground italic">not declared</span>;
  }
  if (isRecord(value) && value.kind === "unknown") {
    return (
      <span className="flex flex-col gap-0.5">
        <span className="text-[12px] font-medium text-amber-400/90">Unknown · {String(value.absence)}</span>
        {typeof value.question === "string" ? (
          <span className="text-[10.5px] italic leading-snug text-muted-foreground">{value.question}</span>
        ) : null}
      </span>
    );
  }
  if (isRecord(value) && value.kind === "known") {
    const provenance = isRecord(value.provenance) ? value.provenance : undefined;
    return (
      <span className="flex flex-col gap-0.5">
        <ValueView value={value.value} />
        {provenance ? (
          <span className="text-[9.5px] uppercase tracking-wider text-muted-foreground">
            {String(provenance.confidence)} · {String(provenance.source)}
          </span>
        ) : null}
      </span>
    );
  }
  if (Array.isArray(value)) {
    if (!value.length) return <span className="text-[12px] text-muted-foreground italic">none declared</span>;
    return (
      <ul className="space-y-0.5">
        {value.map((entry, index) => (
          <li key={index} className="text-[12px] leading-snug text-foreground/90">
            <ValueView value={entry} />
          </li>
        ))}
      </ul>
    );
  }
  if (isRecord(value)) {
    return (
      <div className="space-y-1">
        {Object.entries(value).map(([key, entry]) => (
          <div key={key} className="text-[11.5px]">
            <span className="text-muted-foreground">{key}: </span>
            <ValueView value={entry} />
          </div>
        ))}
      </div>
    );
  }
  return <span className="text-[12.5px] text-foreground/90">{String(value)}</span>;
}

function EntryDetailPage() {
  const { entryId } = Route.useParams();
  const detail = resolveSoftwareEntry(entryId);

  if (!detail) {
    return (
      <div className="space-y-3 pb-6">
        <HtcCard variant="glass" className="p-5 text-center">
          <p className="text-sm font-semibold">No declared entry with this identity</p>
          <p className="mt-1 break-all font-mono text-[10.5px] text-muted-foreground">{entryId}</p>
          <p className="mt-2 text-[12px] text-muted-foreground">
            Atlas will not invent a record to fill the gap. Return to the registry explorer to search declared entries.
          </p>
          <Link to="/more/software" className="mt-3 inline-flex text-[12px] font-medium text-primary">
            Back to Software Hub
          </Link>
        </HtcCard>
      </div>
    );
  }

  const { item, record, relations, relatedProducts, relatedRepositories, relatedModules, evidence } = detail;
  const fields = Object.entries(record).filter(([key]) => key !== "id");

  return (
    <div className="space-y-5 pb-6">
      <Link to="/more/software" className="inline-flex items-center gap-1 text-[11.5px] text-muted-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Registry explorer
      </Link>

      <HtcCard variant="glass" className="space-y-2 p-4">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold leading-snug">{item.name}</p>
            <p className="mt-0.5 break-all font-mono text-[10px] text-muted-foreground">{item.id}</p>
          </div>
          <Chip>{item.category}</Chip>
        </div>
        <p className="text-[12px] leading-snug text-muted-foreground">{item.summary}</p>
        <div className="flex flex-wrap gap-1">
          {item.tags.map((tag) => (
            <Chip key={tag}>{tag}</Chip>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3 pt-1">
          <KV label="Platform">
            <p className="text-[11.5px] text-foreground/90">
              {item.platforms.length ? item.platforms.join(", ") : "not declared"}
            </p>
          </KV>
          <KV label="Licence">
            <p className="text-[11.5px] text-foreground/90">{item.license}</p>
          </KV>
          <KV label="Declared date">
            <p className="text-[11.5px] text-foreground/90">{item.at ?? "not declared"}</p>
          </KV>
          <KV label="Category listing">
            <Link to={item.href} className="text-[11.5px] font-medium text-primary">
              Open {item.category}
            </Link>
          </KV>
        </div>
        <p className="pt-1 text-[10.5px] uppercase tracking-[0.16em] text-muted-foreground/70">Read only</p>
      </HtcCard>

      <section>
        <SectionHeader eyebrow="Declared record" title="Fields and provenance" />
        <HtcCard variant="quiet" className="space-y-2.5 p-3.5">
          {fields.map(([key, value]) => (
            <KV key={key} label={key}>
              <ValueView value={value} />
            </KV>
          ))}
        </HtcCard>
      </section>

      <section>
        <SectionHeader
          eyebrow="Relationships"
          title="Declared edges"
          right={<span className="text-[10px] text-muted-foreground">{relations.length}</span>}
        />
        {relations.length ? (
          <div className="space-y-1.5">
            {relations.map((relation, index) => (
              <Link key={`${relation.kind}:${relation.otherId}:${index}`} to={relation.otherHref}>
                <HtcCard variant="quiet" interactive className="p-3">
                  <div className="flex items-center gap-2">
                    <Chip>{relation.direction === "outgoing" ? `this ${relation.kind} →` : `← ${relation.kind} this`}</Chip>
                    <p className="min-w-0 flex-1 truncate text-[12.5px] font-medium">{relation.otherLabel}</p>
                    <Chip>{relation.confidence}</Chip>
                  </div>
                  {relation.note ? (
                    <p className="mt-1 text-[11px] italic text-muted-foreground">{relation.note}</p>
                  ) : null}
                </HtcCard>
              </Link>
            ))}
          </div>
        ) : (
          <HtcCard variant="quiet" className="p-3.5">
            <p className="text-[12px] text-muted-foreground">No relationships declared for this entry yet.</p>
          </HtcCard>
        )}
      </section>

      <RelatedGroup title="Related products" rows={relatedProducts.map((p) => ({ id: p.id, name: p.name }))} />
      <RelatedGroup title="Related repositories" rows={relatedRepositories.map((r) => ({ id: r.id, name: r.name }))} />
      <RelatedGroup title="Related modules" rows={relatedModules.map((m) => ({ id: m.id, name: m.name }))} />

      <section>
        <SectionHeader eyebrow="Evidence chain" title="What this entry rests on" />
        <div className="space-y-2">
          <EvidenceList
            label="Events"
            rows={evidence.events.map((e) => ({ id: e.id, text: `${e.at.slice(0, 10)} · ${e.verb} · ${e.summary}` }))}
          />
          <EvidenceList
            label="Observations"
            rows={evidence.observations.map((o) => ({ id: o.id, text: `${o.status} · ${o.statement}` }))}
          />
          <EvidenceList
            label="Decisions"
            rows={evidence.decisions.map((d) => ({ id: d.id, text: `${d.lifecycle} · ${d.question}` }))}
          />
          <EvidenceList
            label="Constraints"
            rows={evidence.constraints.map((c) => ({ id: c.id, text: `${c.constraintType} · ${c.statement}` }))}
          />
          <EvidenceList
            label="Changes"
            rows={evidence.changes.map((c) => ({ id: c.id, text: `${c.kind} · ${c.reference} · ${c.title}` }))}
          />
          <EvidenceList
            label="Open questions"
            rows={evidence.questions.map((q) => ({ id: q.id, text: `${q.status} · ${q.question}` }))}
          />
        </div>
      </section>
    </div>
  );
}

function RelatedGroup({ title, rows }: { title: string; rows: { id: string; name: string }[] }) {
  if (!rows.length) return null;
  return (
    <section>
      <SectionHeader eyebrow="Neighbourhood" title={title} />
      <div className="grid gap-1.5 md:grid-cols-2">
        {rows.map((row) => (
          <Link key={row.id} to="/more/software/entry/$entryId" params={{ entryId: row.id }}>
            <HtcCard variant="quiet" interactive className="p-3">
              <p className="truncate text-[12.5px] font-medium">{row.name}</p>
              <p className="mt-0.5 break-all font-mono text-[9.5px] text-muted-foreground">{row.id}</p>
            </HtcCard>
          </Link>
        ))}
      </div>
    </section>
  );
}

function EvidenceList({ label, rows }: { label: string; rows: { id: string; text: string }[] }) {
  return (
    <HtcCard variant="quiet" className="p-3.5">
      <div className="flex items-center gap-2">
        <p className="text-[9.5px] uppercase tracking-[0.16em] text-muted-foreground/70">{label}</p>
        <span className="text-[10px] text-muted-foreground">{rows.length}</span>
      </div>
      {rows.length ? (
        <ul className="mt-1.5 space-y-1">
          {rows.map((row) => (
            <li key={row.id} className="text-[11.5px] leading-snug text-foreground/90">
              <span className="font-mono text-[9.5px] text-muted-foreground">{row.id}</span> — {row.text}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-[11px] italic text-muted-foreground">None declared for this entry.</p>
      )}
    </HtcCard>
  );
}
