// Communications cell — types.
// One row per real-world message (SMS, email, WhatsApp, …) regardless
// of source. Imported history and live webhooks both land here.

export type CommChannel =
  | "sms" | "mms" | "email" | "whatsapp"
  | "messenger" | "instagram" | "call" | "voicemail" | "portal";

export type CommDirection = "inbound" | "outbound";

export interface CommunicationRow {
  id: string;
  customer_id: string | null;
  property_id: string | null;
  job_id: string | null;
  channel: CommChannel;
  direction: CommDirection;
  contact_handle: string | null;
  body: string | null;
  occurred_at: string;
  source: string;
  external_id: string | null;
  dedup_hash: string;
  attachments: Array<{ url?: string; name?: string; mime?: string; size?: number }>;
  raw: any;
  created_at: string;
}

export interface CommLinkRow {
  id: string;
  communication_id: string;
  target_kind: "quote" | "invoice" | "document" | "photo" | "job" | "payment";
  target_id: string;
  confidence: number;
  reason: string | null;
  created_at: string;
}

export interface ParsedMessage {
  channel: CommChannel;
  direction: CommDirection;
  contact_handle: string | null;
  body: string;
  occurred_at: string;   // ISO
  external_id?: string | null;
  attachments?: Array<{ url?: string; name?: string; mime?: string; size?: number }>;
  raw?: any;
}

export interface CustomerRelationshipSummary {
  customer_id: string;
  customer_name: string;
  first_contact_at: string | null;
  last_contact_at: string | null;
  last_service_at: string | null;
  total_jobs: number;
  total_revenue: number;
  avg_job_value: number;
  open_quotes: number;
  open_quote_total: number;
  open_invoices: number;
  open_invoice_total: number;
  comm_count: number;
  health_score: number; // 0..100
  ltv: number;
}
