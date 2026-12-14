import type { SupabaseClient } from "@supabase/supabase-js";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

/** Private bucket holding rendered quote/invoice PDFs (staff scoped). */
export const GENERATED_DOCUMENT_BUCKET = "generated-documents";

export const BUSINESS_NAME = "Home Trades Co.";
export const BUSINESS_TAGLINE = "Residential construction & maintenance";

const PAGE_WIDTH = 595.28; // A4 portrait
const PAGE_HEIGHT = 841.89;
const MARGIN = 48;
const INK = rgb(0.09, 0.11, 0.15);
const MUTED = rgb(0.42, 0.46, 0.53);
const ACCENT = rgb(0.16, 0.45, 0.85);
const RULE = rgb(0.85, 0.87, 0.9);

export type PdfLineItem = {
  description: string;
  quantity: number;
  unit_price: number;
  amount: number;
};

export type PdfSection = { heading: string; body: string };

export type PdfMetaRow = { label: string; value: string };

export type DocumentTemplate = {
  /** "Quote" / "Tax Invoice" — printed as the document kind. */
  kind: string;
  number: string;
  title: string;
  /** Right-hand meta block (status, dates, terms). */
  meta: PdfMetaRow[];
  billTo: string[];
  propertyLines: string[];
  lineItems: PdfLineItem[];
  totals: PdfMetaRow[];
  sections: PdfSection[];
  footer: string;
};

export function money(value: number | null | undefined): string {
  const amount = Number(value ?? 0);
  return `$${amount.toLocaleString("en-AU", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function shortDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-AU", { day: "2-digit", month: "short", year: "numeric" });
}

/** Break text into lines that fit `maxWidth` at the given font size. */
function wrap(
  text: string,
  font: { widthOfTextAtSize: (t: string, s: number) => number },
  size: number,
  maxWidth: number,
): string[] {
  const out: string[] = [];
  for (const paragraph of text.split(/\r?\n/)) {
    if (paragraph.trim() === "") {
      out.push("");
      continue;
    }
    let line = "";
    for (const word of paragraph.split(/\s+/)) {
      const candidate = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
        line = candidate;
      } else {
        if (line) out.push(line);
        line = word;
      }
    }
    if (line) out.push(line);
  }
  return out;
}

/**
 * Render a quote/invoice template to PDF bytes. Pure pdf-lib with standard
 * fonts so it runs inside the Worker runtime with no native dependencies.
 */
export async function renderDocumentPdf(template: DocumentTemplate): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const contentWidth = PAGE_WIDTH - MARGIN * 2;
  let page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  let y = PAGE_HEIGHT - MARGIN;

  const newPage = () => {
    page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    y = PAGE_HEIGHT - MARGIN;
  };
  const need = (space: number) => {
    if (y - space < MARGIN + 40) newPage();
  };
  const text = (
    value: string,
    opts: { x?: number; size?: number; font?: typeof regular; color?: typeof INK } = {},
  ) => {
    page.drawText(value, {
      x: opts.x ?? MARGIN,
      y,
      size: opts.size ?? 10,
      font: opts.font ?? regular,
      color: opts.color ?? INK,
    });
  };
  const rule = () => {
    page.drawLine({
      start: { x: MARGIN, y },
      end: { x: PAGE_WIDTH - MARGIN, y },
      thickness: 0.75,
      color: RULE,
    });
  };

  // ---- Header -------------------------------------------------------------
  y -= 16;
  text(BUSINESS_NAME, { size: 18, font: bold });
  page.drawText(template.kind.toUpperCase(), {
    x: PAGE_WIDTH - MARGIN - bold.widthOfTextAtSize(template.kind.toUpperCase(), 18),
    y,
    size: 18,
    font: bold,
    color: ACCENT,
  });
  y -= 15;
  text(BUSINESS_TAGLINE, { size: 9, color: MUTED });
  page.drawText(template.number, {
    x: PAGE_WIDTH - MARGIN - regular.widthOfTextAtSize(template.number, 10),
    y,
    size: 10,
    font: regular,
    color: MUTED,
  });
  y -= 18;
  rule();
  y -= 22;

  // ---- Title --------------------------------------------------------------
  for (const line of wrap(template.title, bold, 13, contentWidth)) {
    text(line, { size: 13, font: bold });
    y -= 17;
  }
  y -= 6;

  // ---- Parties + meta -----------------------------------------------------
  const columnTop = y;
  text("BILL TO", { size: 8, font: bold, color: MUTED });
  y -= 13;
  for (const line of template.billTo) {
    text(line, { size: 10 });
    y -= 13;
  }
  if (template.propertyLines.length > 0) {
    y -= 6;
    text("PROPERTY", { size: 8, font: bold, color: MUTED });
    y -= 13;
    for (const line of template.propertyLines) {
      text(line, { size: 10 });
      y -= 13;
    }
  }
  const leftBottom = y;

  y = columnTop;
  const metaX = PAGE_WIDTH / 2 + 20;
  for (const row of template.meta) {
    page.drawText(row.label, { x: metaX, y, size: 9, font: regular, color: MUTED });
    const valueWidth = regular.widthOfTextAtSize(row.value, 9);
    page.drawText(row.value, {
      x: PAGE_WIDTH - MARGIN - valueWidth,
      y,
      size: 9,
      font: regular,
      color: INK,
    });
    y -= 14;
  }
  y = Math.min(leftBottom, y) - 16;

  // ---- Line items ---------------------------------------------------------
  const qtyX = PAGE_WIDTH - MARGIN - 210;
  const unitX = PAGE_WIDTH - MARGIN - 150;
  const amountRight = PAGE_WIDTH - MARGIN;

  const drawItemsHeader = () => {
    text("DESCRIPTION", { size: 8, font: bold, color: MUTED });
    page.drawText("QTY", { x: qtyX, y, size: 8, font: bold, color: MUTED });
    page.drawText("UNIT", { x: unitX, y, size: 8, font: bold, color: MUTED });
    const label = "AMOUNT";
    page.drawText(label, {
      x: amountRight - bold.widthOfTextAtSize(label, 8),
      y,
      size: 8,
      font: bold,
      color: MUTED,
    });
    y -= 8;
    rule();
    y -= 14;
  };

  need(60);
  drawItemsHeader();

  for (const item of template.lineItems) {
    const lines = wrap(item.description, regular, 10, qtyX - MARGIN - 12);
    need(lines.length * 13 + 12);
    if (y === PAGE_HEIGHT - MARGIN) drawItemsHeader();
    const rowTop = y;
    for (const line of lines) {
      text(line, { size: 10 });
      y -= 13;
    }
    const qty = String(item.quantity);
    page.drawText(qty, { x: qtyX, y: rowTop, size: 10, font: regular, color: INK });
    page.drawText(money(item.unit_price), { x: unitX, y: rowTop, size: 10, font: regular, color: INK });
    const amount = money(item.amount);
    page.drawText(amount, {
      x: amountRight - bold.widthOfTextAtSize(amount, 10),
      y: rowTop,
      size: 10,
      font: bold,
      color: INK,
    });
    y -= 6;
  }

  if (template.lineItems.length === 0) {
    text("No line items recorded.", { size: 10, color: MUTED });
    y -= 16;
  }

  y -= 2;
  need(30 + template.totals.length * 15);
  rule();
  y -= 16;

  // ---- Totals -------------------------------------------------------------
  for (const [index, row] of template.totals.entries()) {
    const isLast = index === template.totals.length - 1;
    const font = isLast ? bold : regular;
    const size = isLast ? 12 : 10;
    const labelWidth = font.widthOfTextAtSize(row.label, size);
    const valueWidth = font.widthOfTextAtSize(row.value, size);
    page.drawText(row.label, {
      x: amountRight - 110 - labelWidth,
      y,
      size,
      font,
      color: isLast ? INK : MUTED,
    });
    page.drawText(row.value, {
      x: amountRight - valueWidth,
      y,
      size,
      font,
      color: isLast ? ACCENT : INK,
    });
    y -= isLast ? 20 : 15;
  }

  // ---- Narrative sections -------------------------------------------------
  for (const section of template.sections) {
    if (!section.body.trim()) continue;
    const lines = wrap(section.body, regular, 9.5, contentWidth);
    need(lines.length * 12 + 34);
    y -= 12;
    text(section.heading.toUpperCase(), { size: 8, font: bold, color: MUTED });
    y -= 14;
    for (const line of lines) {
      need(14);
      text(line, { size: 9.5 });
      y -= 12;
    }
  }

  // ---- Footer on every page ----------------------------------------------
  const footerLines = wrap(template.footer, regular, 8, contentWidth);
  for (const [index, sheet] of pdf.getPages().entries()) {
    let footerY = MARGIN - 8;
    for (const line of [...footerLines].reverse()) {
      sheet.drawText(line, { x: MARGIN, y: footerY, size: 8, font: regular, color: MUTED });
      footerY += 10;
    }
    const stamp = `Page ${index + 1} of ${pdf.getPageCount()}`;
    sheet.drawText(stamp, {
      x: PAGE_WIDTH - MARGIN - regular.widthOfTextAtSize(stamp, 8),
      y: MARGIN - 8,
      size: 8,
      font: regular,
      color: MUTED,
    });
  }

  return pdf.save();
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/**
 * Store the rendered PDF in the private generated-documents bucket and return a
 * signed URL. Storage RLS is the backstop: a caller without access gets an
 * error rather than a URL.
 */
export async function storeGeneratedPdf(
  supabase: SupabaseClient,
  storagePath: string,
  bytes: Uint8Array,
  ttlSeconds = 300,
): Promise<{ storage_path: string; download_url: string | null; error?: string }> {
  const { error } = await supabase.storage
    .from(GENERATED_DOCUMENT_BUCKET)
    .upload(storagePath, bytes, { contentType: "application/pdf", upsert: true });
  if (error) return { storage_path: storagePath, download_url: null, error: error.message };
  const { data } = await supabase.storage
    .from(GENERATED_DOCUMENT_BUCKET)
    .createSignedUrl(storagePath, Math.min(Math.max(ttlSeconds, 30), 300));
  return { storage_path: storagePath, download_url: data?.signedUrl ?? null };
}
