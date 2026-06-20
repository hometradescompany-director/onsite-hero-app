// Unified Task Library — merges Smart Quote Library (SOP-rich) with the
// 50-quote Template Library and any user-added tasks into ONE shape.
//
// Each task can carry BOTH operational SOP detail AND a customer-facing
// template message. Missing fields are marked "To be completed".
//
// Frontend-only. Read sources are static; user edits go through
// `useCustomTasks` (localStorage).

import { SEED_LIBRARY, type LibraryTemplate } from "./library";
import {
  QUOTE_TEMPLATES,
  FOLLOWUP_TEMPLATES,
  type QuoteTemplate,
  type FollowupTemplate,
} from "./template-library";

export type TaskStatus = "draft" | "active" | "archived";
export type TaskType =
  | "service"
  | "inspection"
  | "repair"
  | "maintenance"
  | "follow-up"
  | "admin"
  | "other";

export type UnifiedTask = {
  id: string;
  name: string;
  category: string;
  type: TaskType;

  description: string;
  internalNotes: string;
  customerNotes: string;

  templateMessage: string;       // reusable comms snippet
  sopSteps: string[];            // ordered procedure

  requiredTools: string[];
  requiredMaterials: string[];
  safetyConsiderations: string[];

  estimatedHours: { low: number; high: number } | null;
  pricingGuidance: string;

  relatedServices: string[];     // service ids / names
  relatedQuoteItems: string[];
  relatedMessages: string[];

  status: TaskStatus;
  source: "library" | "templates" | "merged" | "user";
  updatedAt: number;
};

const TBC = "To be completed";

const norm = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

function fromLibrary(l: LibraryTemplate, mergedQuote?: QuoteTemplate): UnifiedTask {
  const pricing = l.priceTiers.length
    ? l.priceTiers.map((t) => `${t.label}: $${t.price}${t.note ? ` — ${t.note}` : ""}`).join(" · ")
    : TBC;
  return {
    id: l.id,
    name: l.name,
    category: l.category,
    type: l.category === "Inspections & Diagnostics" ? "inspection" : "service",
    description: l.clientDescription || l.detailedScope || TBC,
    internalNotes: l.internalNotes || TBC,
    customerNotes: l.customerEducationNotes || TBC,
    templateMessage: mergedQuote?.summary || TBC,
    sopSteps: l.sopSteps.length ? l.sopSteps : [TBC],
    requiredTools: l.toolsRequired.length ? l.toolsRequired : [TBC],
    requiredMaterials: l.materialsList.length
      ? l.materialsList
      : mergedQuote
      ? [TBC]
      : [TBC],
    safetyConsiderations: l.safetyNotes.length ? l.safetyNotes : [TBC],
    estimatedHours: l.labourHours,
    pricingGuidance: pricing,
    relatedServices: [],
    relatedQuoteItems: mergedQuote ? [mergedQuote.id] : [],
    relatedMessages: [],
    status: l.active ? "active" : "draft",
    source: mergedQuote ? "merged" : "library",
    updatedAt: l.updatedAt,
  };
}

function fromQuote(q: QuoteTemplate): UnifiedTask {
  return {
    id: q.id,
    name: q.name,
    category: q.category,
    type: "service",
    description: q.summary,
    internalNotes: TBC,
    customerNotes: TBC,
    templateMessage: q.summary,
    sopSteps: [TBC],
    requiredTools: [TBC],
    requiredMaterials: [TBC],
    safetyConsiderations: [TBC],
    estimatedHours: q.estimateHours,
    pricingGuidance: q.priceFrom != null ? `From $${q.priceFrom}` : TBC,
    relatedServices: [],
    relatedQuoteItems: [q.id],
    relatedMessages: [],
    status: "active",
    source: "templates",
    updatedAt: Date.now(),
  };
}

function fromFollowup(f: FollowupTemplate): UnifiedTask {
  return {
    id: f.id,
    name: f.title,
    category: "Follow-ups",
    type: "follow-up",
    description: `${f.stage} (${f.channel})`,
    internalNotes: TBC,
    customerNotes: TBC,
    templateMessage: f.body,
    sopSteps: [TBC],
    requiredTools: [],
    requiredMaterials: [],
    safetyConsiderations: [],
    estimatedHours: null,
    pricingGuidance: "",
    relatedServices: [],
    relatedQuoteItems: [],
    relatedMessages: [f.id],
    status: "active",
    source: "templates",
    updatedAt: Date.now(),
  };
}

/** Build deterministic merged list from static seeds. */
export function buildSeedTasks(): UnifiedTask[] {
  const out: UnifiedTask[] = [];
  const usedQuoteIds = new Set<string>();

  for (const l of SEED_LIBRARY) {
    const lname = norm(l.name);
    const match = QUOTE_TEMPLATES.find((q) => {
      const qn = norm(q.name);
      return qn === lname || qn.includes(lname) || lname.includes(qn);
    });
    if (match) usedQuoteIds.add(match.id);
    out.push(fromLibrary(l, match));
  }

  for (const q of QUOTE_TEMPLATES) {
    if (usedQuoteIds.has(q.id)) continue;
    out.push(fromQuote(q));
  }

  for (const f of FOLLOWUP_TEMPLATES) {
    out.push(fromFollowup(f));
  }

  return out;
}

export const TASK_TYPES: TaskType[] = [
  "service",
  "inspection",
  "repair",
  "maintenance",
  "follow-up",
  "admin",
  "other",
];

export const TASK_STATUSES: TaskStatus[] = ["draft", "active", "archived"];
