// Intelligence pillar — reading-only types.
//
// Intelligence subscribes to Steward's `system_events` log and to existing
// transactional tables (jobs, invoices, document_uploads) to produce
// pillar-scoped KPIs and a unified activity feed. It NEVER owns primary
// data — all numbers are derived.

import type { Pillar, SystemEventRow } from "@/modules/steward";

export interface PillarKpi {
  pillar: Pillar;
  label: string;
  value: number;
  unit?: string;
  delta7d?: number;       // event-count delta vs prior 7d window
  lastEventAt?: string;   // ISO
}

export interface IntelligenceSnapshot {
  generatedAt: string;
  totals: {
    eventsLast7d: number;
    eventsLast30d: number;
    eventsAllTime: number;
  };
  pillars: PillarKpi[];
  topEventNames: { name: string; count: number }[];
  recentEvents: SystemEventRow[];
}
