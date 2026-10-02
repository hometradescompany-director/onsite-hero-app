import { auth, defineMcp } from "@lovable.dev/mcp-js";
import configureInvoiceRemindersTool from "./tools/configure-invoice-reminders";
import createLeadTool from "./tools/create-lead";
import generateInvoiceRemindersTool from "./tools/generate-invoice-reminders";
import sendInvoiceReminderTool from "./tools/send-invoice-reminder";
import exportInvoicesTool from "./tools/export-invoices";
import generateInvoiceTool from "./tools/generate-invoice";
import generateInvoicePdfTool from "./tools/generate-invoice-pdf";
import generateQuotePdfTool from "./tools/generate-quote-pdf";
import getCosmosTelemetryTool from "./tools/get-cosmos-telemetry";
import getInvoiceTool from "./tools/get-invoice";
import getEventStreamSummaryTool from "./tools/get-event-stream-summary";
import getJobPhotoTool from "./tools/get-job-photo";
import getPropertyTimelineTool from "./tools/get-property-timeline";
import getRegistryHealthTool from "./tools/get-registry-health";
import getSyncStatusTool from "./tools/get-sync-status";
import listCustomersTool from "./tools/list-customers";
import listDocumentsTool from "./tools/list-documents";
import listInvoicesTool from "./tools/list-invoices";
import listJobDocumentsTool from "./tools/list-job-documents";
import listJobPhotosTool from "./tools/list-job-photos";
import listJobsTool from "./tools/list-jobs";
import listPropertiesTool from "./tools/list-properties";
import listQuotesTool from "./tools/list-quotes";
import listRegistriesTool from "./tools/list-registries";
import listSystemEventsTool from "./tools/list-system-events";
import recordInvoiceDepositTool from "./tools/record-invoice-deposit";
import recordInvoicePaymentTool from "./tools/record-invoice-payment";
import updateJobStatusTool from "./tools/update-job-status";
import uploadJobPhotoTool from "./tools/upload-job-photo";

// The OAuth issuer must be the direct Supabase host; the project ref is the only
// value that survives publish unchanged and is inlined by Vite at build time.
const projectRef = import.meta.env.VITE_SUPABASE_PROJECT_ID ?? "project-ref-unset";

// The single source of truth for the registered tool list. Exported so
// profiles and contract tests can inspect the same array the server mounts.
export const mcpTools = [
  listCustomersTool,
  listPropertiesTool,
  getPropertyTimelineTool,
  listJobsTool,
  listQuotesTool,
  listInvoicesTool,
  getInvoiceTool,
  exportInvoicesTool,
  listDocumentsTool,
  listJobDocumentsTool,
  listJobPhotosTool,
  getJobPhotoTool,
  uploadJobPhotoTool,
  listSystemEventsTool,
  listRegistriesTool,
  getRegistryHealthTool,
  getCosmosTelemetryTool,
  getEventStreamSummaryTool,
  getSyncStatusTool,
  createLeadTool,
  updateJobStatusTool,
  generateInvoiceTool,
  recordInvoiceDepositTool,
  recordInvoicePaymentTool,
  configureInvoiceRemindersTool,
  generateInvoiceRemindersTool,
  sendInvoiceReminderTool,
  generateQuotePdfTool,
  generateInvoicePdfTool,
];

export default defineMcp({
  name: "atlas-project",
  title: "Atlas Project",
  version: "0.1.0",
  instructions:
    "Tools for HTC Hub / Atlas — a procedural operating system for residential construction. " +
    "Read customers, properties, jobs, quotes, documents, job photos and the Steward event spine, inspect the " +
    "Universal Registry Framework (registries, health), Cosmos telemetry, event-stream summaries and sync status, create leads, list and fetch invoices, generate invoices from jobs or quotes, upload job photos, update job status, record invoice deposits and full payment ledgers with reversals (staff only) and render quote/invoice PDFs from the standard templates, and export filtered invoice sets to CSV (with an optional combined PDF statement) for accounting review. " +
    "All calls act as the signed-in user, so results respect that user's access.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [
    listCustomersTool,
    listPropertiesTool,
    getPropertyTimelineTool,
    listJobsTool,
    listQuotesTool,
    listInvoicesTool,
    getInvoiceTool,
    exportInvoicesTool,
    listDocumentsTool,
    listJobDocumentsTool,
    listJobPhotosTool,
    getJobPhotoTool,
    uploadJobPhotoTool,
    listSystemEventsTool,
    listRegistriesTool,
    getRegistryHealthTool,
    getCosmosTelemetryTool,
    getEventStreamSummaryTool,
    getSyncStatusTool,
    createLeadTool,
    updateJobStatusTool,
    generateInvoiceTool,
    recordInvoiceDepositTool,
    recordInvoicePaymentTool,
    configureInvoiceRemindersTool,
    generateInvoiceRemindersTool,
    sendInvoiceReminderTool,
    generateQuotePdfTool,
    generateInvoicePdfTool,
  ],

});
