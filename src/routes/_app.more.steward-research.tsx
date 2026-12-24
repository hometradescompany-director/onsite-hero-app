// Steward Research Console — mission list and workspace entry point.
import { pageHead } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Plus, Telescope } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { HtcCard, SectionHeader } from "@/components/htc";
import { listMissions, createMission } from "@/modules/steward-research";
import { MissionWorkspace } from "@/components/steward-research/MissionWorkspace";

export const Route = createFileRoute("/_app/more/steward-research")({
  head: () => pageHead("Steward research", "Research console that retrieves from an approved list of sources."),
  component: StewardResearchConsole,
});

function StewardResearchConsole() {
  const qc = useQueryClient();
  const fetchMissions = useServerFn(listMissions);
  const create = useServerFn(createMission);
  const [selected, setSelected] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("SEQ Essential Systems Resilience Observatory");
  const [question, setQuestion] = useState(
    "How do essential systems across South-East Queensland depend upon one another, where are the most important hubs and nexuses, and what plausible cascading consequences may follow when one component is disrupted?",
  );

  const missions = useQuery({
    queryKey: ["research-missions"],
    queryFn: () => fetchMissions(),
  });

  const createM = useMutation({
    mutationFn: (data: { name: string; question: string }) => create({ data }),
    onSuccess: (res) => {
      toast.success("Mission opened");
      setOpen(false);
      setSelected(res.mission.id);
      void qc.invalidateQueries({ queryKey: ["research-missions"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not open mission"),
  });

  const list = missions.data?.missions ?? [];

  return (
    <div className="pb-16">
      <PageHeader
        title="Steward Research"
        subtitle="Mission · boundary · evidence · promotion"
        back="/more"
        right={
          <button
            onClick={() => setOpen(true)}
            className="rounded-full bg-primary/15 text-primary border border-primary/30 px-3 py-1.5 text-xs font-semibold"
          >
            <Plus className="h-3.5 w-3.5 inline mr-1" /> Mission
          </button>
        }
      />

      <div className="px-4 pt-4 space-y-6">
        <section>
          <SectionHeader eyebrow="Expeditions" title="Missions" right={<span className="text-xs text-muted-foreground">{list.length}</span>} />
          {list.length === 0 ? (
            <HtcCard className="p-6 text-center">
              <Telescope className="h-6 w-6 mx-auto mb-2 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">No missions yet. Open the first expedition.</p>
            </HtcCard>
          ) : (
            <div className="grid gap-2">
              {list.map((m) => (
                <HtcCard
                  key={m.id}
                  interactive
                  variant={selected === m.id ? "glass" : "quiet"}
                  className="p-3 cursor-pointer"
                  onClick={() => setSelected(selected === m.id ? null : m.id)}
                >
                  <p className="text-sm font-semibold">{m.name}</p>
                  <p className="text-xs text-muted-foreground line-clamp-2">{m.question}</p>
                </HtcCard>
              ))}
            </div>
          )}
        </section>

        {selected && <MissionWorkspace missionId={selected} />}
      </div>

      {open && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-background/70 backdrop-blur-sm px-4">
          <HtcCard variant="glass" className="w-full max-w-lg p-5 space-y-3">
            <h2 className="text-base font-semibold">Open a research mission</h2>
            <input
              className="w-full rounded-xl bg-background/60 border border-border px-3 py-2 text-sm"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Mission name"
            />
            <textarea
              className="w-full rounded-xl bg-background/60 border border-border px-3 py-2 text-sm"
              rows={4}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Mission question"
            />
            <div className="flex justify-end gap-2">
              <button className="rounded-xl px-3 py-2 text-xs border border-border" onClick={() => setOpen(false)}>Cancel</button>
              <button
                className="rounded-xl px-3 py-2 text-xs font-semibold bg-primary/15 text-primary border border-primary/30"
                disabled={createM.isPending}
                onClick={() => createM.mutate({ name, question })}
              >
                Open mission
              </button>
            </div>
          </HtcCard>
        </div>
      )}
    </div>
  );
}
