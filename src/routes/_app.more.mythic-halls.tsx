// Mythic Halls console — test whether a remembrance candidate would be
// eligible. Pure check in the browser; nothing is admitted, stored or emitted.
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Boundary, Chip, Panel, Verdict, consoleHead, words } from "@/components/module-console/ConsoleKit";
import {
  evaluateMythicHallsCandidate,
  projectMythicHallsAdmission,
  type MythicHallsCandidate,
} from "@/modules/mythic-halls";

export const Route = createFileRoute("/_app/more/mythic-halls")({
  component: MythicHallsConsole,
  head: () =>
    consoleHead(
      "Mythic Halls",
      "Check whether a remembrance candidate meets the Mythic Halls rules before anyone is asked to ratify it.",
    ),
});

type Claim = NonNullable<MythicHallsCandidate["representationClaims"]>[number];
const CLAIMS: { id: Claim; label: string }[] = [
  { id: "presence", label: "Claims the person is present" },
  { id: "invented_speech", label: "Puts invented words in their mouth" },
  { id: "afterlife_fact", label: "States an afterlife as fact" },
  { id: "supernatural_authority", label: "Claims supernatural authority" },
  { id: "automated_worth_ranking", label: "Ranks worth automatically" },
];

const split = (s: string) =>
  s
    .split(/[\n,]/)
    .map((x) => x.trim())
    .filter(Boolean);

const FIELDS = [
  { key: "subject", label: "Identity reference", hint: "The existing identity being remembered" },
  { key: "events", label: "Source event references", hint: "One or more, separated by commas" },
  { key: "evidence", label: "Evidence references", hint: "One or more, separated by commas" },
  { key: "decision", label: "Decision reference", hint: "The recorded decision to honour them" },
  { key: "steward", label: "Steward reference", hint: "The person accountable for the admission" },
  { key: "contradictions", label: "Unresolved contradictions", hint: "Leave empty when there are none" },
] as const;
type FieldKey = (typeof FIELDS)[number]["key"];

function MythicHallsConsole() {
  const [form, setForm] = useState<Record<FieldKey, string>>({
    subject: "",
    events: "",
    evidence: "",
    decision: "",
    steward: "",
    contradictions: "",
  });
  const [claims, setClaims] = useState<Claim[]>([]);

  const candidate: MythicHallsCandidate = {
    subjectIdentityRef: form.subject,
    sourceEventRefs: split(form.events),
    evidenceRefs: split(form.evidence),
    decisionRef: form.decision,
    stewardRef: form.steward,
    unresolvedContradictionRefs: split(form.contradictions),
    representationClaims: claims,
  };
  const result = evaluateMythicHallsCandidate(candidate);
  const projection = projectMythicHallsAdmission(candidate);

  return (
    <div>
      <PageHeader title="Mythic Halls" subtitle="Governed remembrance — eligibility check" back="/more" />
      <div className="mx-auto max-w-3xl space-y-4 p-4">
        <Boundary>
          A rehearsal only. Nothing typed here is saved, nobody is admitted, and a passing check is
          not a ratification — that stays a recorded human decision. The Halls are a metaphor for
          remembrance, not a claim about what exists.
        </Boundary>

        <Panel title="Candidate" hint="References only — no names or personal details are needed.">
          <div className="grid gap-3 sm:grid-cols-2">
            {FIELDS.map((f) => (
              <div key={f.key} className="space-y-1 min-w-0">
                <Label htmlFor={`mh-${f.key}`} className="text-[11.5px]">
                  {f.label}
                </Label>
                <Input
                  id={`mh-${f.key}`}
                  value={form[f.key]}
                  placeholder={f.hint}
                  onChange={(e) => setForm((v) => ({ ...v, [f.key]: e.target.value }))}
                />
              </div>
            ))}
          </div>
          <div className="space-y-1.5">
            <p className="text-[11.5px] font-medium">Does the portrayal do any of these?</p>
            <div className="flex flex-wrap gap-1.5">
              {CLAIMS.map((c) => (
                <Chip
                  key={c.id}
                  on={claims.includes(c.id)}
                  onClick={() =>
                    setClaims((v) => (v.includes(c.id) ? v.filter((x) => x !== c.id) : [...v, c.id]))
                  }
                >
                  {c.label}
                </Chip>
              ))}
            </div>
          </div>
        </Panel>

        <Panel title="Result">
          <Verdict
            ok={result.eligible}
            testId="mythic-halls-verdict"
            title={result.eligible ? "Eligible to be put forward" : `Not eligible — ${result.refusals.length} thing${result.refusals.length === 1 ? "" : "s"} to resolve`}
          >
            {result.eligible
              ? "Every rule is satisfied. Ratification is still a separate, recorded human decision."
              : "Each refusal below names what is missing or not allowed."}
          </Verdict>
          {result.refusals.length > 0 && (
            <ul className="space-y-1.5">
              {result.refusals.map((r) => (
                <li key={r.code} className="rounded-xl border border-warning/30 bg-warning/5 p-2.5">
                  <p className="text-[11.5px] font-semibold capitalize">{words(r.code)}</p>
                  <p className="text-[11.5px] text-muted-foreground leading-snug">{r.reason}</p>
                </li>
              ))}
            </ul>
          )}
          {result.satisfied.length > 0 && (
            <p className="text-[11px] text-muted-foreground">
              Satisfied: {result.satisfied.map(words).join(" · ")}
            </p>
          )}
          {projection && (
            <p className="text-[11px] text-muted-foreground">
              Would project as <strong className="text-foreground">{words(projection.standing)}</strong>,
              authority: {words(projection.authority)}.
            </p>
          )}
        </Panel>
      </div>
    </div>
  );
}
