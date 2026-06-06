// Document Intake — extract & route uploaded business documents into the Hub.
export type IntakeDocKind =
  | "accepted_quote"
  | "paid_invoice"
  | "material_receipt"
  | "supplier_receipt"
  | "job_document"
  | "unknown";

export type IntakeStatus =
  | "pending"
  | "extracting"
  | "review"
  | "committed"
  | "failed"
  | "ignored";

export interface ExtractedLineItem {
  name: string;
  category?: string;
  quantity?: number;
  unit?: string;
  unit_price?: number;
  total_price?: number;
}

export interface ExtractedPayload {
  doc_kind: IntakeDocKind;
  customer_name?: string;
  customer_phone?: string;
  customer_email?: string;
  customer_address?: string;
  job_description?: string;
  job_address?: string;
  vendor_name?: string;
  doc_number?: string;
  doc_date?: string; // ISO date
  date_issued?: string;
  date_paid?: string;
  date_accepted?: string;
  total_amount?: number;
  gst_amount?: number;
  subtotal?: number;
  payment_status?: "paid" | "unpaid" | "partial" | "accepted" | "unknown";
  line_items?: ExtractedLineItem[];
  notes?: string;
  confidence?: number; // 0..1
}

export interface DocumentUploadRow {
  id: string;
  storage_path: string;
  original_filename: string | null;
  mime_type: string | null;
  size_bytes: number | null;
  kind: IntakeDocKind;
  status: IntakeStatus;
  confidence: number | null;
  extracted: ExtractedPayload;
  customer_id: string | null;
  job_id: string | null;
  quote_id: string | null;
  invoice_id: string | null;
  vendor_name: string | null;
  doc_number: string | null;
  doc_date: string | null;
  total_amount: number | null;
  gst_amount: number | null;
  created_at: string;
  updated_at: string;
}

export interface MatchSuggestion {
  customer?: { id: string; name: string; address: string | null; score: number };
  job?: { id: string; title: string; score: number };
}
