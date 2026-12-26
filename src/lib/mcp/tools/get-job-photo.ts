import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { fail, supabaseForUser, toJsonValue, unauthenticated } from "../supabase";
import { downloadJobPhoto } from "./job-photo-helpers";

export default defineTool({
  name: "get_job_photo",
  title: "View a job photo",
  description:
    "Fetch one job photo by id and return the image itself. No link is issued. Refused unless the signed-in user may see that job.",
  inputSchema: {
    photo_id: z.string().uuid().describe("Job photo id."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ photo_id }, ctx) => {
    if (!ctx.isAuthenticated()) return unauthenticated();
    const supabase = supabaseForUser(ctx);
    const { data, error } = await supabase
      .from("job_photos")
      .select("id, job_id, kind, caption, storage_path, uploaded_by, created_at")
      .eq("id", photo_id)
      .maybeSingle();
    if (error) return fail(error.message);
    if (!data) return fail("Photo not found, or you do not have access to it.");

    const photo = await downloadJobPhoto(supabase, data.storage_path);
    if (!photo.ok) return fail(photo.message);
    const details = { ...data, mime_type: photo.mimeType, byte_size: photo.byteSize };
    return {
      content: [
        { type: "text" as const, text: JSON.stringify(details, null, 2) },
        { type: "image" as const, data: photo.base64, mimeType: photo.mimeType },
      ],
      structuredContent: { data: toJsonValue(details) },
    };
  },
});
