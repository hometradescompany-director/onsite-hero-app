import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { fail, ok, supabaseForUser, unauthenticated } from "../supabase";
import { JOB_PHOTO_BUCKET, signedUrlsFor } from "./job-photo-helpers";

export default defineTool({
  name: "get_job_photo",
  title: "View a job photo",
  description:
    "Fetch one job photo by id and return a short-lived signed URL for viewing it. Refused unless the signed-in user may see that job.",
  inputSchema: {
    photo_id: z.string().uuid().describe("Job photo id."),
    url_ttl_seconds: z.number().int().min(30).max(120).optional().describe("Signed URL lifetime in seconds (max 120)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ photo_id, url_ttl_seconds }, ctx) => {
    if (!ctx.isAuthenticated()) return unauthenticated();
    const supabase = supabaseForUser(ctx);
    const { data, error } = await supabase
      .from("job_photos")
      .select("id, job_id, kind, caption, storage_path, uploaded_by, created_at")
      .eq("id", photo_id)
      .maybeSingle();
    if (error) return fail(error.message);
    if (!data) return fail("Photo not found, or you do not have access to it.");

    const urls = await signedUrlsFor(supabase, [data.storage_path], url_ttl_seconds ?? 600);
    return ok({ ...data, bucket: JOB_PHOTO_BUCKET, view_url: urls[data.storage_path] ?? null });
  },
});
