import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { fail, ok, supabaseForUser, unauthenticated } from "../supabase";

export const JOB_STATUSES = ["scheduled", "in_progress", "on_hold", "completed", "cancelled"] as const;

export const PORTAL_STAGES = [
  "enquiry_received",
  "inspection_scheduled",
  "quote_sent",
  "deposit_received",
  "materials_ordered",
  "work_scheduled",
  "in_progress",
  "completed",
  "warranty_active",
] as const;

/**
 * Writes to jobs/invoices are staff-only at the database level (`is_staff`).
 * Checking the role up front turns a bare RLS refusal into an explanatory
 * message, and keeps the authorization decision visible in tool code.
 */
export async function requireStaff(
  supabase: ReturnType<typeof supabaseForUser>,
  userId: string | null | undefined,
) {
  if (!userId) return "Not authenticated. Reconnect this MCP server.";
  const { data, error } = await supabase.rpc("is_staff", { _user_id: userId });
  if (error) return `Could not verify your role: ${error.message}`;
  if (data !== true) return "Forbidden: only staff may change job or invoice state.";
  return null;
}

export { fail, ok, supabaseForUser, unauthenticated };
export const jobStatusSchema = z.enum(JOB_STATUSES);
export const portalStageSchema = z.enum(PORTAL_STAGES);
