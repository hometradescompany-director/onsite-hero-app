// Steward Research — question answering strictly over accumulated research.
// The model never contributes facts of its own: it may only assemble an answer
// from the retrieved claim corpus, and every sentence must carry a citation.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { adminEmitEvents } from "@/modules/steward/lib/admin-emit";
import { confidenceBand } from "./epistemics";
import type { EpistemicClass } from "../types";

export interface AnswerCitation {
  ref: string;
  claimId: string;
  statement: string;
  epistemicClass: EpistemicClass | string;
  confidence: number;
  sources: { id: string; url: string; title: string | null; publisher: string | null; excerpt: string | null }[];
}

export interface ResearchAnswer {
  answer: string;
  citations: AnswerCitation[];
  unknowns: { id: string; question: string; blocking: boolean }[];
  coverage: { claimsConsidered: number; claimsCited: number; uncited: number };
  band: "low" | "moderate" | "high" | "none";
}

const STOP = new Set([
  "the", "and", "for", "are", "but", "not", "you", "with", "that", "this", "from",
  "what", "when", "which", "how", "why", "does", "do", "is", "of", "in", "on", "to",
  "a", "an", "it", "its", "as", "at", "by", "or", "be", "may", "can", "will", "any",
]);

function tokenise(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 2 && !STOP.has(t));
}

/** Deterministic retrieval: lexical overlap, weighted by claim confidence. */
function score(question: string, statement: string, confidence: number): number {
  const q = tokenise(question);
  if (q.length === 0) return confidence;
  const s = new Set(tokenise(statement));
  let hits = 0;
  for (const t of q) if (s.has(t)) hits += 1;
  const overlap = hits / q.length;
  return overlap * 0.75 + confidence * 0.25;
}

export const answerFromResearch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { missionId?: string; question: string; limit?: number }) => {
    if (!input?.question?.trim()) throw new Error("A question is required.");
    return {
      missionId: input.missionId?.trim() || undefined,
      question: input.question.trim().slice(0, 800),
      limit: Math.min(Math.max(Number(input.limit ?? 12), 4), 24),
    };
  })
  .handler(async ({ data, context }): Promise<ResearchAnswer> => {
    const sb = context.supabase;

    let claimQuery = sb
      .from("research_claims")
      .select("id,mission_id,statement,epistemic_class,confidence,superseded_by")
      .is("superseded_by", null);
    if (data.missionId) claimQuery = claimQuery.eq("mission_id", data.missionId);
    const { data: claimRows, error: claimErr } = await claimQuery;
    if (claimErr) throw new Error(claimErr.message);

    const claims = claimRows ?? [];
    if (claims.length === 0) {
      return {
        answer:
          "There is no recorded research to answer from yet. Record claims with evidence before asking this question.",
        citations: [],
        unknowns: [],
        coverage: { claimsConsidered: 0, claimsCited: 0, uncited: 0 },
        band: "none",
      };
    }

    const ranked = claims
      .map((c) => ({ c, s: score(data.question, c.statement ?? "", Number(c.confidence ?? 0)) }))
      .sort((a, b) => b.s - a.s)
      .slice(0, data.limit)
      .filter((r, i) => r.s > 0.05 || i < 4)
      .map((r) => r.c);

    const claimIds = ranked.map((c) => c.id);

    // Stored citations: evidence links carry the source and the excerpt used.
    const { data: links } = await sb
      .from("research_evidence_links")
      .select("source_id,target_id,target_kind,excerpt")
      .eq("target_kind", "claim")
      .in("target_id", claimIds.length ? claimIds : ["00000000-0000-0000-0000-000000000000"]);

    const sourceIds = Array.from(new Set((links ?? []).map((l) => l.source_id))).filter(Boolean);
    const { data: sourceRows } = sourceIds.length
      ? await sb.from("research_sources").select("id,url,title,publisher").in("id", sourceIds)
      : { data: [] as { id: string; url: string; title: string | null; publisher: string | null }[] };
    const sourceById = new Map((sourceRows ?? []).map((s) => [s.id, s]));

    const citations: AnswerCitation[] = ranked.map((c, i) => ({
      ref: `C${i + 1}`,
      claimId: c.id,
      statement: c.statement ?? "",
      epistemicClass: c.epistemic_class,
      confidence: Number(c.confidence ?? 0),
      sources: (links ?? [])
        .filter((l) => l.target_id === c.id)
        .map((l) => {
          const s = sourceById.get(l.source_id);
          return {
            id: l.source_id,
            url: s?.url ?? "",
            title: s?.title ?? null,
            publisher: s?.publisher ?? null,
            excerpt: l.excerpt ?? null,
          };
        }),
    }));

    let unknownQuery = sb
      .from("research_unknowns")
      .select("id,mission_id,question,blocking,resolved")
      .eq("resolved", false);
    if (data.missionId) unknownQuery = unknownQuery.eq("mission_id", data.missionId);
    const { data: unknownRows } = await unknownQuery;
    const unknowns = (unknownRows ?? [])
      .map((u) => ({ id: u.id, question: u.question ?? "", blocking: Boolean(u.blocking) }))
      .slice(0, 8);

    const corpus = citations
      .map((c) => {
        const src = c.sources.length
          ? c.sources
              .map((s) => `      source: ${s.publisher ?? s.title ?? "unattributed"} — ${s.url}${s.excerpt ? ` — "${s.excerpt.slice(0, 300)}"` : ""}`)
              .join("\n")
          : "      source: none recorded (uncited claim)";
        return `[${c.ref}] (${c.epistemicClass}, confidence ${c.confidence.toFixed(2)})\n      ${c.statement}\n${src}`;
      })
      .join("\n\n");

    const apiKey = process.env["LOVABLE_API_KEY"];
    if (!apiKey) throw new Error("Answering is unavailable: the AI gateway key is not configured.");

    const system = `You are the Atlas Steward answering strictly from recorded research.

Hard rules:
- Use ONLY the numbered claims supplied. Contribute no outside knowledge, no estimates, no general context.
- Every assertion must end with its citation marker, e.g. [C3]. Combine markers when several claims support a sentence.
- Attach epistemic honesty: mark inferred, modelled and speculative claims as conditional language ("if", "would", "is modelled to").
- If the recorded claims cannot answer the question, say so plainly and name what is missing. Do not fill the gap.
- Never cite a marker that does not appear in the corpus.
- Answer in 2-6 short paragraphs of plain Australian English. No headings, no preamble.`;

    const user = `Question: ${data.question}

Recorded claims:
${corpus}

${unknowns.length ? `Open unknowns already logged:\n${unknowns.map((u) => `- ${u.question}${u.blocking ? " (blocking)" : ""}`).join("\n")}` : "No open unknowns logged."}`;

    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: "google/gemini-3.6-flash",
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
    });

    if (!res.ok) {
      const txt = await res.text();
      if (res.status === 429) throw new Error("Rate limited — try again shortly.");
      if (res.status === 402) throw new Error("AI credits exhausted — top up the workspace.");
      throw new Error(`Answering failed (${res.status}): ${txt.slice(0, 180)}`);
    }

    const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const answer = json?.choices?.[0]?.message?.content?.trim() ?? "";
    if (!answer) throw new Error("The model returned an empty answer.");

    const used = citations.filter((c) => answer.includes(`[${c.ref}]`));
    const meanConfidence = used.length
      ? used.reduce((sum, c) => sum + c.confidence, 0) / used.length
      : 0;

    await adminEmitEvents(
      {
        name: "research.answer.composed",
        pillar: "steward",
        cellKind: "research_mission",
        ...(data.missionId ? { cellId: data.missionId } : {}),
        payload: { question: data.question, cited: used.map((c) => c.claimId) },
      },
      { actorUserId: context.userId },
    );

    return {
      answer,
      citations,
      unknowns,
      coverage: {
        claimsConsidered: claims.length,
        claimsCited: used.length,
        uncited: citations.filter((c) => c.sources.length === 0).length,
      },
      band: used.length ? confidenceBand(meanConfidence) : "none",
    };
  });
