import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { fail, ok, supabaseForUser, unauthenticated } from "../supabase";
import {
  GENERATED_DOCUMENT_BUCKET,
  bytesToBase64,
  money,
  renderDocumentPdf,
  shortDate,
  storeGeneratedPdf,
  type PdfLineItem,
} from "./document-pdf-helpers";

export default defineTool({
  name: "generate_invoice_pdf",
  title: "Generate invoice PDF",
  description:
    "Render a tax invoice to a PDF using the standard invoice template (line items from the originating quote, GST, deposit and balance due). Returns a signed download URL and, optionally, the PDF bytes.",
  inputSchema: {
    invoice_id: z.string().uuid().describe("Invoice to render."),
    include_base64: z
      .boolean()
      .optional()
      .describe("Also return the PDF bytes as base64 (default false; the download URL is usually enough)."),
    url_ttl_seconds: z
      .number()
      .int()
      .min(60)
      .max(300)
      .optional()
      .describe("Lifetime of the signed download URL in seconds (default and max 300)."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  handler: async ({ invoice_id, include_base64, url_ttl_seconds }, ctx) => {
    if (!ctx.isAuthenticated()) return unauthenticated();
    const supabase = supabaseForUser(ctx);

    const { data: invoice, error } = await supabase
      .from("invoices")
      .select(
        "id, number, status, subtotal, tax, total, deposit_amount, deposit_paid_at, balance_due, due_date, paid_at, created_at, quote_id, customer_id, property_id",
      )
      .eq("id", invoice_id)
      .maybeSingle();
    if (error) return fail(error.message);
    if (!invoice) return fail("Invoice not found, or you do not have access to it.");

    const [{ data: quote }, { data: customer }, { data: property }] = await Promise.all([
      invoice.quote_id
        ? supabase.from("quotes").select("number, title").eq("id", invoice.quote_id).maybeSingle()
        : Promise.resolve({ data: null }),
      supabase.from("customers").select("name, email, phone, address").eq("id", invoice.customer_id).maybeSingle(),
      invoice.property_id
        ? supabase
            .from("properties")
            .select("address_line1, address_line2, suburb, state, postcode")
            .eq("id", invoice.property_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    // Invoices inherit their line detail from the originating quote; without one
    // the invoice prints as a single summary line.
    let lineItems: PdfLineItem[] = [];
    if (invoice.quote_id) {
      const { data: items } = await supabase
        .from("quote_line_items")
        .select("description, quantity, unit_price, amount, position")
        .eq("quote_id", invoice.quote_id)
        .order("position", { ascending: true });
      lineItems = (items ?? []).map((item) => ({
        description: item.description,
        quantity: Number(item.quantity ?? 0),
        unit_price: Number(item.unit_price ?? 0),
        amount: Number(item.amount ?? 0),
      }));
    }
    if (lineItems.length === 0) {
      lineItems = [
        {
          description: quote?.title ?? "Works as agreed",
          quantity: 1,
          unit_price: Number(invoice.subtotal ?? 0),
          amount: Number(invoice.subtotal ?? 0),
        },
      ];
    }

    const bytes = await renderDocumentPdf({
      kind: "Tax Invoice",
      number: invoice.number,
      title: quote?.title ?? `Invoice ${invoice.number}`,
      meta: [
        { label: "Status", value: invoice.status },
        { label: "Issued", value: shortDate(invoice.created_at) },
        { label: "Due", value: shortDate(invoice.due_date) },
        ...(invoice.quote_id && quote?.number ? [{ label: "Quote", value: quote.number }] : []),
        ...(invoice.paid_at ? [{ label: "Paid", value: shortDate(invoice.paid_at) }] : []),
      ],
      billTo: [
        customer?.name ?? "Customer",
        customer?.email ?? "",
        customer?.phone ?? "",
        customer?.address ?? "",
      ].filter(Boolean),
      propertyLines: property
        ? [
            property.address_line1,
            property.address_line2 ?? "",
            [property.suburb, property.state, property.postcode].filter(Boolean).join(" "),
          ].filter(Boolean)
        : [],
      lineItems,
      totals: [
        { label: "Subtotal", value: money(invoice.subtotal) },
        { label: "GST", value: money(invoice.tax) },
        { label: "Invoice total", value: money(invoice.total) },
        {
          label: invoice.deposit_paid_at ? `Deposit paid ${shortDate(invoice.deposit_paid_at)}` : "Deposit",
          value: `-${money(invoice.deposit_amount)}`,
        },
        { label: "Balance due", value: money(invoice.balance_due) },
      ],
      sections: [
        {
          heading: "Payment",
          body:
            "Please pay the balance due by the date shown above.\n" +
            "BSB: 062-000   Account: 1234 5678\n" +
            `Reference: ${invoice.number}`,
        },
      ],
      footer: `${invoice.number} — tax invoice generated by Atlas for Home Trades Co. GST shown where applicable.`,
    });

    const stored = await storeGeneratedPdf(
      supabase,
      `invoices/${invoice.id}/${invoice.number}.pdf`,
      bytes,
      url_ttl_seconds ?? 300,
    );

    return ok({
      invoice_id: invoice.id,
      number: invoice.number,
      filename: `${invoice.number}.pdf`,
      mime_type: "application/pdf",
      byte_size: bytes.byteLength,
      line_item_count: lineItems.length,
      bucket: GENERATED_DOCUMENT_BUCKET,
      storage_path: stored.storage_path,
      download_url: stored.download_url,
      storage_error: stored.error ?? null,
      ...(include_base64 ? { pdf_base64: bytesToBase64(bytes) } : {}),
    });
  },
});
