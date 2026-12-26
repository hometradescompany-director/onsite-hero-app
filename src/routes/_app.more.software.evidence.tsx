// Software Hub — HomeFlow evidence intake. Drafting surface only.
// Nothing entered here becomes canonical: the typed absences in the registry
// stand until a steward records the evidence there by hand.
import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import { ClipboardCopy, ExternalLink, ShieldAlert } from "lucide-react";
import { HtcCard, SectionHeader } from "@/components/htc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  ATLAS_SEAM_NOTE,
  DRAFT_STORAGE_KEY,
  EVIDENCE_GAPS,
  OBSERVATION_DATE,
  OBSERVATION_SOURCE,
  PUBLICATION_LIMITATION,
  REPOSITORY_QUALIFICATION,
  draftDeclaration,
  validateDraft,
  withObservedDefaults,
  type DraftValues,
  type EvidenceGapSpec,
} from "@/modules/software/evidence-intake";
import { HeroReleaseEvidence } from "@/components/cloud/HeroReleaseEvidence";
import { homeflowEvidence } from "@/modules/software/homeflow-evidence";


export const Route = createFileRoute("/_app/more/software/evidence")({
  head: () => ({
    meta: [
      { title: "Evidence Intake — Atlas Software Hub" },
      {
        name: "description",
        content:
          "Review witnessed HomeFlow repository and publication evidence; draft the outstanding production release version. Drafts are never canonical; the recorded typed absences stand until a steward records the evidence.",
      },
      { property: "og:title", content: "Evidence Intake — Atlas Software Hub" },
      {
        property: "og:description",
        content:
          "A drafting surface for the outstanding HomeFlow production release version. Nothing here resolves an absence or invents a fact.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: EvidenceIntakePage,
});

function EvidenceIntakePage() {
  const [drafts, setDrafts] = useState<Record<string, DraftValues>>({});

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
      if (raw) setDrafts(JSON.parse(raw) as Record<string, DraftValues>);
    } catch {
      /* a corrupt local draft is discarded, never repaired by guessing */
    }
  }, []);

  function update(gapId: string, key: string, value: string) {
    setDrafts((prev) => {
      const next = { ...prev, [gapId]: { ...(prev[gapId] ?? {}), [key]: value } };
      try {
        window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* storage unavailable — the draft simply is not kept */
      }
      return next;
    });
  }

  return (
    <div className="space-y-5 pb-8">
      <SectionHeader eyebrow="Registry" title="Evidence intake" />
      <HeroReleaseEvidence />

      <HtcCard variant="quiet" className="p-3">
        <div className="flex items-start gap-2">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            <span className="font-semibold text-foreground">Drafts only.</span> Nothing on this page
            writes to the registry, a database or any external system, and nothing here creates a
            repository or a deployment. The recorded absences stay absent until a steward records
            the evidence canonically.
          </p>
        </div>
      </HtcCard>

      <HtcCard variant="quiet" className="space-y-2 p-3" data-testid="observed-evidence-note">
        <p className="text-[11px] font-semibold">
          Observed evidence · {OBSERVATION_DATE}
        </p>
        <p className="text-[10.5px] leading-relaxed text-muted-foreground">{OBSERVATION_SOURCE}</p>
        <p className="text-[10.5px] leading-relaxed text-muted-foreground">
          {REPOSITORY_QUALIFICATION}
        </p>
        <p className="text-[10.5px] leading-relaxed text-muted-foreground">
          Independent GitHub repository (observed{" "}
          {homeflowEvidence().gitRemote.at}):{" "}
          <span className="font-mono break-all">{homeflowEvidence().gitRemote.value}</span>
        </p>
        {homeflowEvidence().historicalSearches.map((h) => (
          <p key={h.at} className="text-[10.5px] leading-relaxed text-muted-foreground/80">
            Historical only · {h.at} · {h.scope} → {h.outcome.replace(/_/g, " ")}. {h.note}
          </p>
        ))}
        <p className="text-[10.5px] leading-relaxed text-muted-foreground">
          {homeflowEvidence().productionDeployment.note}
        </p>
        <p className="text-[10.5px] leading-relaxed text-muted-foreground">{PUBLICATION_LIMITATION}</p>
      </HtcCard>

      <HtcCard variant="quiet" className="space-y-1 p-3" data-testid="atlas-seam-note">
        <p className="text-[11px] font-semibold">Related Atlas seam</p>
        <p className="text-[10.5px] text-muted-foreground">{ATLAS_SEAM_NOTE.boundary}</p>
        <ul className="space-y-0.5 font-mono text-[9.5px] break-all text-muted-foreground/80">
          <li>atlas project: {ATLAS_SEAM_NOTE.atlasProjectUrl}</li>
          <li>atlas preview: {ATLAS_SEAM_NOTE.atlasPreviewUrl}</li>
          <li>inspection: {ATLAS_SEAM_NOTE.inspectionRoute}</li>
          <li>event ingress: {ATLAS_SEAM_NOTE.eventIngressRoute}</li>
        </ul>
      </HtcCard>

      {EVIDENCE_GAPS.map((gap) => (
        <GapCard
          key={gap.id}
          gap={gap}
          values={withObservedDefaults(gap.id, drafts[gap.id])}
          onChange={(k, v) => update(gap.id, k, v)}
        />
      ))}

    </div>
  );
}

function GapCard({
  gap,
  values,
  onChange,
}: {
  gap: EvidenceGapSpec;
  values: DraftValues;
  onChange: (key: string, value: string) => void;
}) {
  const state = validateDraft(gap, values);
  const declaration = draftDeclaration(gap, values, new Date().toISOString().slice(0, 10));
  const [copied, setCopied] = useState(false);

  const badge =
    state.kind === "complete"
      ? { text: "draft complete · still not canonical", cls: "text-primary border-primary/40" }
      : state.kind === "incomplete"
        ? { text: "draft incomplete", cls: "text-warning border-warning/40" }
        : { text: "evidence absent", cls: "text-muted-foreground border-border/60" };

  return (
    <HtcCard variant="glass" className="space-y-3 p-4" data-testid={`gap-${gap.id}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="break-words text-[15px] font-semibold">{gap.title}</p>
          <p className="font-mono text-[10px] text-muted-foreground">{gap.subjectId}</p>
        </div>
        <span
          className={`shrink-0 rounded border px-1.5 py-0.5 text-[8.5px] font-semibold uppercase tracking-[0.14em] ${badge.cls}`}
        >
          {badge.text}
        </span>
      </div>

      <div className="space-y-1">
        <p className="text-[11.5px] leading-snug">
          <span className="font-semibold">Missing: </span>
          {gap.missing}
        </p>
        <p className="break-words text-[9.5px] text-muted-foreground/70">
          absence recorded at: {gap.absenceSource}
        </p>
        <Link
          to={gap.inspectionRoute}
          className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-primary"
        >
          <ExternalLink className="h-3 w-3" /> View the canonical record
        </Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {gap.fields.map((f) => (
          <div key={f.key} className="space-y-1">
            <Label htmlFor={`${gap.id}-${f.key}`} className="text-[11px]">
              {f.label}
              {!f.required && <span className="text-muted-foreground"> · optional</span>}
            </Label>
            <Input
              id={`${gap.id}-${f.key}`}
              value={values[f.key] ?? ""}
              placeholder={f.hint}
              onChange={(e) => onChange(f.key, e.target.value)}
              className="h-9 text-[12px]"
            />
          </div>
        ))}
      </div>

      {state.issues.length > 0 && (
        <ul className="space-y-0.5">
          {state.issues.map((i) => (
            <li key={i.fieldKey} className="text-[10.5px] text-muted-foreground">
              · {i.reason}
            </li>
          ))}
        </ul>
      )}

      <div className="space-y-2">
        <Label className="text-[11px]">Draft declaration</Label>
        <Textarea readOnly value={declaration} rows={gap.fields.length + 6} className="font-mono text-[10.5px]" />
        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="rounded-lg"
          onClick={() => {
            void navigator.clipboard?.writeText(declaration).then(() => {
              setCopied(true);
              window.setTimeout(() => setCopied(false), 2000);
            });
          }}
        >
          <ClipboardCopy className="h-4 w-4" /> {copied ? "Copied" : "Copy for a steward"}
        </Button>
      </div>
    </HtcCard>
  );
}
