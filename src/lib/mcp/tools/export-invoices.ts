import { neutralizeCsvFormula } from "@/lib/csv-safe";
import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { fail, ok, supabaseForUser, unauthenticated } from "../supabase";
import {
  GENERATED_DOCUMENT_BUCKET,
  money,
  renderDocumentPdf,
  shortDate,
  storeGeneratedPdf,
  type PdfLineItem,
} from "./document-pdf-helpers";

const INVOICE_STATUSES = ["draft", "sent", "deposit_paid", "paid", "overdue"] as const;

const CSV_COLUMNS = [
  "invoice_number",
  "status",
  "issued_date",
  "due_date",
  "paid_at",
  "customer_name",
  "customer_email",
  "property_address",
  "quote_number",
  "subtotal",
  "tax",
  "total",
  "deposit_amount",
  "balance_due",
  "invoice_id",
] as const;

function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const text = neutralizeCsvFormula(String(value));
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function n(value: unknown): number {
  return Number(value ?? 0);
}

function round(value: number): number {
  return Number(value.toFixed(2));
}

type PropertyRow = {
  id: string;
  address_line1: string | null;
  suburb: string | null;
  state: string | null;
  postcode: string | null;
};

function propertyAddress(property: PropertyRow | undefined): string {
  if (!property) return "";
  return [property.address_line1, property.suburb, property.state, property.postcode]
    .filter(Boolean)
    .join(", ");
}

export default defineTool({
  name: "export_invoices",
  title: "Export invoices",
  description:
    "Export invoices for a date range and/or filters (customer, property, quote, status, unpaid only) as a CSV " +
    "for accounting review, with an optional combined PDF statement listing every exported invoice. " +
    "Returns signed download URLs plus period totals; CSV text can also be returned inline.",
  inputSchema: {
    date_from: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional()
      .describe("Start of the export period (inclusive), YYYY-MM-DD."),
    date_to: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional()
      .describe("End of the export period (inclusive), YYYY-MM-DD."),
    date_field: z
      .enum(["created_at", "due_date", "paid_at"])
      .optional()
      .describe("Which date the range applies to (default created_at, i.e. issue date)."),
    customer_id: z.string().uuid().optional().describe("Only invoices for this customer."),
    property_id: z.string().uuid().optional().describe("Only invoices for this property."),
    quote_id: z.string().uuid().optional().describe("Only invoices raised against this quote."),
    status: z.enum(INVOICE_STATUSES).optional().describe("Invoice status filter."),
    unpaid_only: z.boolean().optional().describe("Only invoices with a balance still outstanding."),
    limit: z
      .number()
      .int()
      .min(1)
      .max(1000)
      .optional()
      .describe("Maximum invoices to export (default 500)."),
    include_pdf: z
      .boolean()
      .optional()
      .describe("Also render a combined PDF statement of the exported invoices (default false)."),
    include_csv_text: z
      .boolean()
      .optional()
      .describe("Also return the CSV content inline as text (default false; use the download URL)."),
    url_ttl_seconds: z
      .number()
      .int()
      .min(60)
      .max(300)
      .optional()
      .describe("Lifetime of the signed download URLs in seconds (default and max 300)."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  handler: async (input, ctx) => {
    if (!ctx.isAuthenticated()) return unauthenticated();
    const supabase = supabaseForUser(ctx);

    const {
      date_from,
      date_to,
      date_field,
      customer_id,
      property_id,
      quote_id,
      status,
      unpaid_only,
      limit,
      include_pdf,
      include_csv_text,
      url_ttl_seconds,
    } = input;

    if (date_from && date_to && date_from > date_to) {
      return fail("date_from must be on or before date_to.");
    }

    const field = date_field ?? "created_at";
    const ttl = url_ttl_seconds ?? 300;

    let query = supabase
      .from("invoices")
      .select(
        "id, number, status, subtotal, tax, total, deposit_amount, deposit_paid_at, balance_due, paid_at, due_date, customer_id, property_id, quote_id, created_at",
      )
      .order(field, { ascending: true })
      .limit(limit ?? 500);

    if (date_from) query = query.gte(field, field === "created_at" ? `${date_from}T00:00:00Z` : date_from);
    if (date_to) query = query.lte(field, field === "created_at" ? `${date_to}T23:59:59.999Z` : date_to);
    if (customer_id) query = query.eq("customer_id", customer_id);
    if (property_id) query = query.eq("property_id", property_id);
    if (quote_id) query = query.eq("quote_id", quote_id);
    if (status) query = query.eq("status", status);
    if (unpaid_only) query = query.gt("balance_due", 0);

    const { data, error } = await query;
    if (error) return fail(error.message);

    const invoices = data ?? [];
    if (invoices.length === 0) {
      return ok({
        count: 0,
        filters: { date_from: date_from ?? null, date_to: date_to ?? null, date_field: field },
        note: "No invoices matched these filters, so nothing was exported.",
      });
    }

    // Resolve the human-readable columns accountants expect in one round trip each.
    const customerIds = [...new Set(invoices.map((row) => row.customer_id).filter(Boolean))] as string[];
    const propertyIds = [...new Set(invoices.map((row) => row.property_id).filter(Boolean))] as string[];
    const quoteIds = [...new Set(invoices.map((row) => row.quote_id).filter(Boolean))] as string[];

    const [customersRes, propertiesRes, quotesRes] = await Promise.all([
      customerIds.length
        ? supabase.from("customers").select("id, name, email").in("id", customerIds)
        : Promise.resolve({ data: [], error: null }),
      propertyIds.length
        ? supabase
            .from("properties")
            .select("id, address_line1, suburb, state, postcode")
            .in("id", propertyIds)
        : Promise.resolve({ data: [], error: null }),
      quoteIds.length
        ? supabase.from("quotes").select("id, number, title").in("id", quoteIds)
        : Promise.resolve({ data: [], error: null }),
    ]);

    const customers = new Map(
      ((customersRes.data ?? []) as { id: string; name: string | null; email: string | null }[]).map((c) => [c.id, c]),
    );
    const properties = new Map(((propertiesRes.data ?? []) as PropertyRow[]).map((p) => [p.id, p]));
    const quotes = new Map(
      ((quotesRes.data ?? []) as { id: string; number: string | null; title: string | null }[]).map((q) => [q.id, q]),
    );

    const rows = invoices.map((invoice) => {
      const customer = invoice.customer_id ? customers.get(invoice.customer_id) : undefined;
      const property = invoice.property_id ? properties.get(invoice.property_id) : undefined;
      const quote = invoice.quote_id ? quotes.get(invoice.quote_id) : undefined;
      return {
        invoice_number: invoice.number ?? "",
        status: invoice.status ?? "",
        issued_date: invoice.created_at ? String(invoice.created_at).slice(0, 10) : "",
        due_date: invoice.due_date ? String(invoice.due_date).slice(0, 10) : "",
        paid_at: invoice.paid_at ? String(invoice.paid_at).slice(0, 10) : "",
        customer_name: customer?.name ?? "",
        customer_email: customer?.email ?? "",
        property_address: propertyAddress(property),
        quote_number: quote?.number ?? "",
        subtotal: round(n(invoice.subtotal)),
        tax: round(n(invoice.tax)),
        total: round(n(invoice.total)),
        deposit_amount: round(n(invoice.deposit_amount)),
        balance_due: round(n(invoice.balance_due)),
        invoice_id: invoice.id,
      };
    });

    const totals = {
      subtotal: round(rows.reduce((sum, r) => sum + r.subtotal, 0)),
      tax: round(rows.reduce((sum, r) => sum + r.tax, 0)),
      invoiced: round(rows.reduce((sum, r) => sum + r.total, 0)),
      deposits: round(rows.reduce((sum, r) => sum + r.deposit_amount, 0)),
      outstanding: round(rows.reduce((sum, r) => sum + r.balance_due, 0)),
    };

    const csv = [
      CSV_COLUMNS.join(","),
      ...rows.map((row) => CSV_COLUMNS.map((column) => csvCell(row[column])).join(",")),
      // Trailing totals line keeps the file self-checking when opened in a ledger.
      ["TOTALS", "", "", "", "", "", "", "", "", totals.subtotal, totals.tax, totals.invoiced, totals.deposits, totals.outstanding, ""].join(","),
    ].join("\r\n");

    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const periodSlug = `${date_from ?? "start"}_${date_to ?? "today"}`;
    const basePath = `exports/invoices/${periodSlug}/${stamp}`;

    const csvBytes = new TextEncoder().encode(csv);
    const csvPath = `${basePath}.csv`;
    const { error: csvUploadError } = await supabase.storage
      .from(GENERATED_DOCUMENT_BUCKET)
      .upload(csvPath, csvBytes, { contentType: "text/csv", upsert: true });
    if (csvUploadError) return fail(`Could not store the CSV export: ${csvUploadError.message}`);
    const { data: csvSigned } = await supabase.storage
      .from(GENERATED_DOCUMENT_BUCKET)
      .createSignedUrl(csvPath, Math.min(Math.max(ttl, 30), 300));

    let pdfResult: { storage_path: string; download_url: string | null; error?: string } | null = null;
    if (include_pdf) {
      const lineItems: PdfLineItem[] = rows.map((row) => ({
        description: `${row.invoice_number || "(no number)"} — ${row.customer_name || "Unknown customer"}${
          row.property_address ? ` · ${row.property_address}` : ""
        } · ${row.status}${row.due_date ? ` · due ${shortDate(row.due_date)}` : ""}`,
        quantity: 1,
        unit_price: row.total,
        amount: row.total,
      }));

      const bytes = await renderDocumentPdf({
        kind: "Invoice Export",
        number: `EXPORT-${stamp.slice(0, 10)}`,
        title: "Invoice export for accounting review",
        meta: [
          { label: "Period", value: `${date_from ?? "—"} → ${date_to ?? "—"}` },
          { label: "Date basis", value: field },
          { label: "Invoices", value: String(rows.length) },
          { label: "Generated", value: shortDate(new Date().toISOString()) },
        ],
        billTo: ["Accounting review", "Internal export"],
        propertyLines: [],
        lineItems,
        totals: [
          { label: "Subtotal", value: money(totals.subtotal) },
          { label: "GST", value: money(totals.tax) },
          { label: "Invoiced", value: money(totals.invoiced) },
          { label: "Deposits", value: money(totals.deposits) },
          { label: "Outstanding", value: money(totals.outstanding) },
        ],
        sections: [
          {
            heading: "Scope of this export",
            body:
              "Each line is one invoice at its exported total. Figures are taken from the live invoice ledger at the " +
              "time of export; per-invoice line detail remains on the individual tax invoice PDFs.",
          },
        ],
        footer: "Generated by Atlas for accounting review.",
      });

      pdfResult = await storeGeneratedPdf(supabase, `${basePath}.pdf`, bytes, ttl);
    }

    return ok({
      count: rows.length,
      filters: {
        date_from: date_from ?? null,
        date_to: date_to ?? null,
        date_field: field,
        customer_id: customer_id ?? null,
        property_id: property_id ?? null,
        quote_id: quote_id ?? null,
        status: status ?? null,
        unpaid_only: unpaid_only ?? false,
      },
      totals,
      csv: {
        storage_path: csvPath,
        download_url: csvSigned?.signedUrl ?? null,
        columns: CSV_COLUMNS,
        text: include_csv_text ? csv : undefined,
      },
      pdf: pdfResult
        ? { storage_path: pdfResult.storage_path, download_url: pdfResult.download_url, error: pdfResult.error }
        : null,
      truncated: rows.length === (limit ?? 500),
    });
  },
});
