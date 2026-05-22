import { useRef, useSyncExternalStore } from "react";
import { SEED_LIBRARY, type LibraryTemplate } from "./library";


export type ServiceCategory =
  | "Roofing"
  | "Guttering"
  | "Plumbing"
  | "Feature walls"
  | "Carpentry"
  | "Maintenance";

export const SERVICE_CATEGORIES: ServiceCategory[] = [
  "Roofing",
  "Guttering",
  "Plumbing",
  "Feature walls",
  "Carpentry",
  "Maintenance",
];

export type LeadStage = "New" | "Contacted" | "Quoted" | "Won" | "Lost";
export const LEAD_STAGES: LeadStage[] = ["New", "Contacted", "Quoted", "Won", "Lost"];

export type JobStatus =
  | "Scheduled"
  | "In progress"
  | "On hold"
  | "Completed"
  | "Invoiced";

export const JOB_STATUSES: JobStatus[] = [
  "Scheduled",
  "In progress",
  "On hold",
  "Completed",
  "Invoiced",
];

export type Customer = {
  id: string;
  name: string;
  phone: string;
  email?: string;
  address: string;
  notes?: string;
  createdAt: number;
};

export type Lead = {
  id: string;
  customerId: string;
  category: ServiceCategory;
  stage: LeadStage;
  value: number;
  notes?: string;
  createdAt: number;
};

export type QuoteLine = { description: string; qty: number; price: number };

export type Quote = {
  id: string;
  number: string;
  customerId: string;
  category: ServiceCategory;
  lines: QuoteLine[];
  included: string;
  conditions: string;
  warranty: string;
  status: "Draft" | "Sent" | "Accepted" | "Declined";
  depositPct: number;
  createdAt: number;
};

export type Invoice = {
  id: string;
  number: string;
  customerId: string;
  quoteId?: string;
  amount: number;
  depositPaid: number;
  paid: boolean;
  createdAt: number;
};

export type Photo = { id: string; jobId: string; kind: "before" | "after"; dataUrl: string; createdAt: number };

export type PortalStage =
  | "Enquiry received"
  | "Inspection scheduled"
  | "Quoted"
  | "Materials ordered"
  | "Work in progress"
  | "Awaiting weather"
  | "Completed"
  | "Warranty active";

export const PORTAL_STAGES: PortalStage[] = [
  "Enquiry received",
  "Inspection scheduled",
  "Quoted",
  "Materials ordered",
  "Work in progress",
  "Awaiting weather",
  "Completed",
  "Warranty active",
];

export type Job = {
  id: string;
  customerId: string;
  quoteId?: string;
  category: ServiceCategory;
  title: string;
  status: JobStatus;
  portalStage?: PortalStage;
  scheduledFor: number;
  depositRequired: number;
  depositReceived: number;
  notes?: string;
};

export type PortalMessage = {
  id: string;
  customerId: string;
  jobId?: string;
  from: "trade" | "customer";
  body: string;
  createdAt: number;
  read?: boolean;
};

export type PortalDocument = {
  id: string;
  customerId: string;
  jobId?: string;
  kind: "warranty" | "manual" | "inspection" | "paint" | "guide";
  title: string;
  detail?: string;
  expiresAt?: number;
  createdAt: number;
};

export type MaintenanceRecord = {
  id: string;
  customerId: string;
  category: ServiceCategory;
  title: string;
  detail?: string;
  servicedAt: number;
};

export type InspirationRequest = {
  id: string;
  customerId: string;
  area: string;
  notes: string;
  imageDataUrl?: string;
  suggestions: string[];
  createdAt: number;
};

export type FinanceMatchStatus = "unmatched" | "matched" | "partial" | "review";
export const FINANCE_MATCH_STATUSES: FinanceMatchStatus[] = ["unmatched", "matched", "partial", "review"];

export type FinancePaymentMethod = "Bank transfer" | "Card" | "Cash" | "Direct debit" | "Other";

export type FinanceTxn = {
  id: string;
  date: number;
  amount: number; // positive = inflow, negative = outflow
  party: string;
  description?: string;
  reference?: string;
  method?: FinancePaymentMethod;
  status: FinanceMatchStatus;
  source: "csv" | "manual";
  customerId?: string;
  jobId?: string;
  quoteId?: string;
  invoiceId?: string;
  notes?: string;
  createdAt: number;
};

type State = {
  customers: Customer[];
  leads: Lead[];
  quotes: Quote[];
  invoices: Invoice[];
  jobs: Job[];
  photos: Photo[];
  messages: PortalMessage[];
  documents: PortalDocument[];
  maintenance: MaintenanceRecord[];
  inspirations: InspirationRequest[];
  financeTxns: FinanceTxn[];
  libraryTemplates: LibraryTemplate[];
};

const KEY = "htc-crm-v1";

const seed = (): State => {
  const now = Date.now();
  const c1: Customer = { id: "c1", name: "Sarah Mitchell", phone: "0412 555 901", email: "sarah@example.com", address: "14 Banksia St, Bondi", createdAt: now };
  const c2: Customer = { id: "c2", name: "James O'Connor", phone: "0413 555 220", email: "james@example.com", address: "8 Marine Pde, Manly", createdAt: now };
  const c3: Customer = { id: "c3", name: "Priya Shah", phone: "0414 555 117", address: "22 Ridge Rd, Mosman", createdAt: now };
  const c4: Customer = { id: "c4", name: "Tom Bennett", phone: "0415 555 808", address: "3 Lawson Ave, Newtown", createdAt: now };
  return {
    customers: [c1, c2, c3, c4],
    leads: [
      { id: "l1", customerId: "c3", category: "Roofing", stage: "Quoted", value: 8400, createdAt: now, notes: "Replace 4 sheets, ridge cap" },
      { id: "l2", customerId: "c4", category: "Feature walls", stage: "New", value: 2200, createdAt: now },
      { id: "l3", customerId: "c1", category: "Plumbing", stage: "Contacted", value: 950, createdAt: now },
    ],
    quotes: [
      {
        id: "q1", number: "Q-1042", customerId: "c1", category: "Guttering",
        lines: [
          { description: "Remove & replace 18m Colorbond gutter", qty: 1, price: 1450 },
          { description: "Downpipe replacement", qty: 2, price: 180 },
        ],
        included: "Removal of old gutter, supply & install new Colorbond gutter, 2 downpipes, site clean-up.",
        conditions: "Quote valid 30 days. Access via side gate required. Scaffold not included.",
        warranty: "12-month workmanship warranty. Materials per manufacturer warranty (max 10 years).",
        status: "Sent", depositPct: 25, createdAt: now,
      },
    ],
    invoices: [
      { id: "i1", number: "INV-2031", customerId: "c2", amount: 3200, depositPaid: 800, paid: false, createdAt: now },
    ],
    jobs: [
      { id: "j1", customerId: "c1", category: "Guttering", title: "Gutter replacement — 14 Banksia", status: "Scheduled", portalStage: "Materials ordered", scheduledFor: now, depositRequired: 450, depositReceived: 450 },
      { id: "j2", customerId: "c2", category: "Roofing", title: "Tile re-bedding — 8 Marine", status: "In progress", portalStage: "Work in progress", scheduledFor: now, depositRequired: 800, depositReceived: 800 },
      { id: "j3", customerId: "c4", category: "Maintenance", title: "Door & skirting repair", status: "Scheduled", portalStage: "Inspection scheduled", scheduledFor: now + 86400000, depositRequired: 0, depositReceived: 0 },
    ],
    photos: [],
    messages: [
      { id: "m1", customerId: "c1", jobId: "j1", from: "trade", body: "Hi Sarah — materials arrive Thursday. We'll start Friday 7am.", createdAt: now - 3600_000, read: true },
      { id: "m2", customerId: "c1", jobId: "j1", from: "customer", body: "Perfect, side gate will be unlocked.", createdAt: now - 1800_000, read: true },
      { id: "m3", customerId: "c2", jobId: "j2", from: "trade", body: "Ridge cap re-bedded. Pointing tomorrow weather permitting.", createdAt: now - 600_000 },
    ],
    documents: [
      { id: "d1", customerId: "c1", jobId: "j1", kind: "warranty", title: "Workmanship warranty — Guttering", detail: "12 months from completion. Covers leaks, fixings, fall.", expiresAt: now + 365 * 86400_000, createdAt: now },
      { id: "d2", customerId: "c1", kind: "paint", title: "Fascia paint code", detail: "Dulux Monument — Low Sheen Acrylic", createdAt: now },
      { id: "d3", customerId: "c2", jobId: "j2", kind: "inspection", title: "Roof inspection report — Aug 2026", detail: "8 cracked tiles, 2 broken ridge caps replaced. Flashing intact.", createdAt: now },
      { id: "d4", customerId: "c2", kind: "manual", title: "Colorbond care guide", detail: "Rinse twice yearly with fresh water. Avoid abrasive cleaners.", createdAt: now },
    ],
    maintenance: [
      { id: "h1", customerId: "c1", category: "Plumbing", title: "Tapware service — kitchen mixer (Methven Kiri)", servicedAt: now - 180 * 86400_000, detail: "New cartridge, aerator clean." },
      { id: "h2", customerId: "c1", category: "Guttering", title: "Annual gutter clean", servicedAt: now - 60 * 86400_000 },
      { id: "h3", customerId: "c2", category: "Roofing", title: "Tile inspection (post-storm)", servicedAt: now - 30 * 86400_000, detail: "Replaced 3 broken tiles, repointed ridge." },
    ],
    inspirations: [],
    financeTxns: [
      { id: "ft1", date: now - 7 * 86400_000, amount: 450, party: "Sarah Mitchell", description: "Deposit — Gutter replacement", reference: "Q-1042", method: "Bank transfer", status: "matched", source: "manual", customerId: "c1", jobId: "j1", createdAt: now },
      { id: "ft2", date: now - 3 * 86400_000, amount: 800, party: "James O'Connor", description: "Deposit — Tile re-bedding", reference: "INV-2031", method: "Bank transfer", status: "matched", source: "manual", customerId: "c2", jobId: "j2", invoiceId: "i1", createdAt: now },
      { id: "ft3", date: now - 1 * 86400_000, amount: 1200, party: "Unknown payer", description: "Inbound transfer", reference: "TRF-99821", method: "Bank transfer", status: "review", source: "csv", createdAt: now },
    ],
    libraryTemplates: SEED_LIBRARY,
  };
};

let state: State = (() => {
  if (typeof window === "undefined") return seed();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<State>;
      const base = seed();
      return { ...base, ...parsed,
        messages: parsed.messages ?? base.messages,
        documents: parsed.documents ?? base.documents,
        maintenance: parsed.maintenance ?? base.maintenance,
        inspirations: parsed.inspirations ?? base.inspirations,
        financeTxns: parsed.financeTxns ?? base.financeTxns,
        libraryTemplates: (parsed.libraryTemplates && parsed.libraryTemplates.length > 0) ? parsed.libraryTemplates : base.libraryTemplates,
      } as State;
    }
  } catch {}
  const s = seed();
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
  return s;
})();

const listeners = new Set<() => void>();
const persist = () => {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
  listeners.forEach((l) => l());
};

export const store = {
  get: () => state,
  subscribe: (l: () => void) => { listeners.add(l); return () => listeners.delete(l); },
  set: (updater: (s: State) => State) => { state = updater(state); persist(); },
};

export const useStore = <T,>(selector: (s: State) => T): T => {
  const ref = useRef<{ state: State; value: T } | null>(null);
  const getSnapshot = () => {
    if (ref.current && ref.current.state === state) return ref.current.value;
    const value = selector(state);
    ref.current = { state, value };
    return value;
  };
  return useSyncExternalStore((l) => store.subscribe(l), getSnapshot, getSnapshot);
};

export const uid = () => Math.random().toString(36).slice(2, 10);

export const customerById = (id: string) => state.customers.find((c) => c.id === id);

export const fmtMoney = (n: number) =>
  new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD", maximumFractionDigits: 0 }).format(n);

export const fmtDate = (ms: number) =>
  new Date(ms).toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short" });

export const fmtTime = (ms: number) =>
  new Date(ms).toLocaleTimeString("en-AU", { hour: "numeric", minute: "2-digit" });
