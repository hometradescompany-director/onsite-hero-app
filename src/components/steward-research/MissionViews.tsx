// Visual inspection layer for a research mission: map, graph, timeline and
// evidence. Read-only over the same workspace data, except placing identities.
import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Map as MapIcon, Share2, Clock, FileSearch } from "lucide-react";
import { HtcCard, SectionHeader } from "@/components/htc";
import {
  listResearchRelationships, listIdentityPlaces, setIdentityPlace,
} from "@/modules/steward-research";
import { GraphView } from "./views/GraphView";
import { TimelineView } from "./views/TimelineView";
import { EvidenceView } from "./views/EvidenceView";
import { MapView } from "./views/MapView";

type ViewKey = "map" | "graph" | "timeline" | "evidence";

const TABS: { key: ViewKey; label: string; icon: typeof MapIcon }[] = [
  { key: "map", label: "Map", icon: MapIcon },
  { key: "graph", label: "Graph", icon: Share2 },
  { key: "timeline", label: "Timeline", icon: Clock },
  { key: "evidence", label: "Evidence", icon: FileSearch },
];

export interface MissionViewsProps {
  missionId: string;
  paused: boolean;
  identities: { id: string; label: string; aliases: string[] }[];
  sources: { id: string; url: string; publisher: string | null; retrieved_at: string | null; provenance_mode: string; inspected: boolean | null }[];
  claims: { id: string; statement: string; epistemic_class: string; confidence: number | null; superseded_by: string | null; created_at: string }[];
  unknowns: { id: string; question: string; resolved: boolean | null; created_at: string }[];
  models: { id: string; scenario: string; created_at: string }[];
  candidates: { id: string; title: string; review_status: string; created_at: string }[];
  evidence: { id: string; source_id: string; target_kind: string; target_id: string; excerpt: string | null }[];
}

export function MissionViews(props: MissionViewsProps) {
  const { missionId, paused, identities } = props;
  const qc = useQueryClient();
  const [view, setView] = useState<ViewKey>("graph");
  const [selectedNode, setSelectedNode] = useState<string | null>(null);
  const [timelineFilter, setTimelineFilter] = useState<Parameters<typeof TimelineView>[0]["filter"]>("all");

  const fetchRelationships = useServerFn(listResearchRelationships);
  const fetchPlaces = useServerFn(listIdentityPlaces);
  const place = useServerFn(setIdentityPlace);

  const relQuery = useQuery({
    queryKey: ["research-relationships", missionId],
    queryFn: () => fetchRelationships({ data: { missionId } }),
  });
  const placesQuery = useQuery({
    queryKey: ["research-places", missionId],
    queryFn: () => fetchPlaces({ data: { missionId } }),
  });

  const placeM = useMutation({
    mutationFn: (data: { identityId: string; lat: number; lng: number; place?: string }) =>
      place({ data: { missionId, ...data } }),
    onSuccess: () => {
      toast.success("Identity placed");
      void qc.invalidateQueries({ queryKey: ["research-places", missionId] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not place identity"),
  });

  const relationships = useMemo(
    () => (relQuery.data?.relationships ?? []).map((r) => ({
      id: r.id as string,
      from_id: r.from_id as string,
      to_id: r.to_id as string,
      relation: String(r.relation ?? ""),
      strength: r.strength as number | null,
      created_at: String(r.created_at ?? ""),
    })),
    [relQuery.data],
  );

  const identityLabels = useMemo(() => {
    const m = new Map<string, string>();
    for (const i of identities) m.set(i.id, i.label);
    return m;
  }, [identities]);

  const evidenceCount = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of props.evidence) m.set(e.target_id, (m.get(e.target_id) ?? 0) + 1);
    return m;
  }, [props.evidence]);

  return (
    <section>
      <SectionHeader eyebrow="Inspection" title="Views" right={
        <span className="text-xs text-muted-foreground">{identities.length} entities · {relationships.length} links</span>
      } />
      <HtcCard variant="glass" className="p-4 space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {TABS.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.key}
                onClick={() => setView(t.key)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors ${
                  view === t.key
                    ? "border-primary/40 bg-primary/15 text-primary"
                    : "border-border text-muted-foreground hover:bg-accent"
                }`}
              >
                <Icon className="h-3.5 w-3.5" /> {t.label}
              </button>
            );
          })}
        </div>

        {view === "graph" && (
          <GraphView
            identities={identities}
            relationships={relationships}
            evidenceCount={evidenceCount}
            selectedId={selectedNode}
            onSelect={setSelectedNode}
          />
        )}

        {view === "map" && (
          <MapView
            identities={identities}
            places={placesQuery.data?.places ?? []}
            relationships={relationships}
            canPlace={!paused && !placeM.isPending}
            onPlace={(input) => placeM.mutate(input)}
          />
        )}

        {view === "timeline" && (
          <TimelineView
            filter={timelineFilter}
            onFilter={setTimelineFilter}
            data={{
              sources: props.sources,
              claims: props.claims,
              unknowns: props.unknowns,
              models: props.models,
              candidates: props.candidates,
              relationships,
            }}
          />
        )}

        {view === "evidence" && (
          <EvidenceView
            data={{
              sources: props.sources,
              claims: props.claims,
              relationships,
              evidence: props.evidence,
              identityLabels,
            }}
          />
        )}
      </HtcCard>
    </section>
  );
}
