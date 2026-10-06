// Codex → campaign lens projection. Pure and derived: a Codex document joins a
// campaign identity only when one of its own subject_refs names it as
// `identity.<campaign id>`. Nothing is stored, inferred or promoted; documents
// that name no campaign stay visible as a typed "unassigned" group.
import { CAMPAIGN_IDENTITIES } from "./campaign-identity";

export type CodexLensInput = { id: string; body_json: string };

export function campaignRef(campaignId: string): string {
  return `identity.${campaignId}`;
}

export function codexSubjectRefs(bodyJson: string): string[] {
  try {
    const body = JSON.parse(bodyJson) as { subject_refs?: unknown };
    return Array.isArray(body.subject_refs) ? body.subject_refs.filter((r): r is string => typeof r === "string") : [];
  } catch {
    return [];
  }
}

export function groupCodexByCampaign<T extends CodexLensInput>(docs: readonly T[]) {
  const byCampaign = new Map<string, T[]>(CAMPAIGN_IDENTITIES.map((c) => [c.id as string, []]));
  const unassigned: T[] = [];
  for (const doc of docs) {
    const refs = codexSubjectRefs(doc.body_json);
    let matched = false;
    for (const c of CAMPAIGN_IDENTITIES) {
      if (refs.includes(campaignRef(c.id))) {
        byCampaign.get(c.id)!.push(doc);
        matched = true;
      }
    }
    if (!matched) unassigned.push(doc);
  }
  return { byCampaign, unassigned };
}
