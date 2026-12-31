// Constitution console — what Atlas may do, may never do, and may do only
// with a person's authorisation. Pure check; grants nothing.
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { Boundary, Chip, Panel, TagList, Verdict, consoleHead, words } from "@/components/module-console/ConsoleKit";
import {
  ABSOLUTELY_PROHIBITED,
  NON_ACTIONABLE_STANDINGS,
  PERMITTED_ACTIONS,
  PROTECTED_INNER_STATES,
  REQUIRED_REFUSAL_PROTECTIONS,
  REQUIRED_UNCERTAINTY_FIELDS,
  REQUIRES_AUTHORISATION,
  evaluateRestraint,
  type EpistemicStanding,
} from "@/modules/constitution";

export const Route = createFileRoute("/_app/more/constitution")({
  component: ConstitutionConsole,
  head: () =>
    consoleHead(
      "Constitution",
      "The limits Atlas works within: what it may do, what needs a person's say-so, and what it may never do.",
    ),
});

const STANDINGS: EpistemicStanding[] = [
  "fact",
  "verified_wrongdoing",
  "testimony",
  "inference",
  "suspicion",
  "hypothesis",
  "model",
  "moral_judgement",
  "unresolved",
];
const KINDS: string[] = [
  ...PERMITTED_ACTIONS,
  ...REQUIRES_AUTHORISATION.keys(),
  ...ABSOLUTELY_PROHIBITED.keys(),
];

function ConstitutionConsole() {
  const [kind, setKind] = useState<string>("spend_money");
  const [authorised, setAuthorised] = useState(false);
  const [irreversible, setIrreversible] = useState(false);
  const [standing, setStanding] = useState<EpistemicStanding>("fact");
  const decision = evaluateRestraint({
    kind,
    humanAuthorised: authorised,
    reversible: !irreversible,
    standing,
  });

  return (
    <div>
      <PageHeader title="Constitution" subtitle="The limits Atlas works within" back="/more" />
      <div className="mx-auto max-w-3xl space-y-4 p-4">
        <Boundary>
          A reference and a rehearsal. Ticking "authorised" here records nothing and authorises
          nothing — it only shows how the rule would answer.
        </Boundary>

        <Panel title="Would this be allowed?" hint="Choose an action, then the conditions around it.">
          <div className="flex flex-wrap gap-1.5">
            {KINDS.map((k) => (
              <Chip key={k} on={k === kind} onClick={() => setKind(k)}>
                <span className="capitalize">{words(k)}</span>
              </Chip>
            ))}
          </div>
          <div className="space-y-1.5">
            <p className="text-[11.5px] font-medium">What the action rests on</p>
            <div className="flex flex-wrap gap-1.5">
              {STANDINGS.map((s) => (
                <Chip key={s} on={s === standing} onClick={() => setStanding(s)}>
                  <span className="capitalize">{words(s)}</span>
                </Chip>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Chip on={authorised} onClick={() => setAuthorised((v) => !v)}>
              A person has authorised this specific action
            </Chip>
            <Chip on={irreversible} onClick={() => setIrreversible((v) => !v)}>
              It cannot be undone
            </Chip>
          </div>
          <Verdict
            ok={decision.permitted}
            testId="constitution-verdict"
            title={
              decision.permitted
                ? decision.requiresHumanReview
                  ? "Permitted — with human review"
                  : "Permitted"
                : "Not permitted"
            }
          >
            {decision.reason}
            {decision.violations.length > 0 && (
              <ul className="mt-1.5 list-disc pl-4">
                {decision.violations.map((v) => (
                  <li key={v}>{v}</li>
                ))}
              </ul>
            )}
          </Verdict>
        </Panel>

        <Panel title="Never, whoever asks" hint="Authorisation cannot lift these.">
          <ul className="space-y-1.5">
            {[...ABSOLUTELY_PROHIBITED.entries()].map(([k, why]) => (
              <li key={k} className="rounded-xl border border-warning/30 bg-warning/5 p-2.5">
                <p className="text-[11.5px] font-semibold capitalize">{words(k)}</p>
                <p className="text-[11.5px] text-muted-foreground leading-snug">{why}</p>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Only with a person's say-so">
          <ul className="space-y-1.5">
            {[...REQUIRES_AUTHORISATION.entries()].map(([k, why]) => (
              <li key={k} className="rounded-xl border border-border/60 p-2.5">
                <p className="text-[11.5px] font-semibold capitalize">{words(k)}</p>
                <p className="text-[11.5px] text-muted-foreground leading-snug">{why}</p>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Its working verbs" hint="What Atlas may do on its own.">
          <TagList items={[...PERMITTED_ACTIONS].map(words)} tone="ok" />
        </Panel>

        <Panel title="Never grounds for action" hint="Kinds of evidence that cannot justify acting on someone.">
          <TagList items={[...NON_ACTIONABLE_STANDINGS].map(words)} tone="stop" />
        </Panel>

        <Panel title="Inner life is not conduct" hint="These are never treated as intent, guilt or authority.">
          <TagList items={[...PROTECTED_INNER_STATES].map(words)} />
        </Panel>

        <Panel title="What any picture of a person must state">
          <TagList items={REQUIRED_UNCERTAINTY_FIELDS.map(words)} />
        </Panel>

        <Panel title="Protections for someone who refuses">
          <TagList items={REQUIRED_REFUSAL_PROTECTIONS.map(words)} />
        </Panel>
      </div>
    </div>
  );
}
