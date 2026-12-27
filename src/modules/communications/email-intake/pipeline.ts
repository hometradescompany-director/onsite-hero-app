// Saved pipeline leads — the browser-safe shape and stage mapping between the
// database's lead stages and the labels the Pipeline screen already uses.
import type { LeadStage } from "@/lib/store";

export const DB_STAGES = ["new", "contacted", "quoted", "won", "lost"] as const;
export type DbLeadStage = (typeof DB_STAGES)[number];

const LABEL: Record<DbLeadStage, LeadStage> = {
  new: "New", contacted: "Contacted", quoted: "Quoted", won: "Won", lost: "Lost",
};
export const stageLabel = (s: string): LeadStage => LABEL[s as DbLeadStage] ?? "New";
export const stageValue = (s: LeadStage): DbLeadStage => s.toLowerCase() as DbLeadStage;

export interface SavedLead {
  id: string;
  title: string;
  stage: LeadStage;
  source: string | null;
  value: number;
  notes: string | null;
  customerName: string | null;
  fromEmail: boolean;
}

export const SAVED_LEADS_KEY = ["pipeline-saved-leads"] as const;
