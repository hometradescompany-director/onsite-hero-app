import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { fail, ok, supabaseForUser, unauthenticated } from "../supabase";
import { JOB_PHOTO_BUCKET, bytesMatchImageMime, decodeBase64, extensionForMime, signedUrlsFor } from "./job-photo-helpers";

const MAX_BYTES = 10 * 1024 * 1024;

export default defineTool({
  name: "upload_job_photo",
  title: "Upload a job photo",
  description:
    "Upload a before/after/progress photo against a job. Requires staff access; the file lands in the private job-photos store and is recorded on the job's timeline.",
  inputSchema: {
    job_id: z.string().uuid().describe("Job the photo belongs to."),
    kind: z.enum(["before", "after", "progress"]).describe("Photo kind."),
    file_base64: z.string().min(1).describe("Image bytes, base64 encoded (a data: URL is accepted)."),
    mime_type: z
      .enum(["image/jpeg", "image/jpg", "image/png", "image/webp", "image/heic"])
      .describe("Image MIME type."),
    caption: z.string().trim().max(500).optional().describe("Optional caption."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  handler: async ({ job_id, kind, file_base64, mime_type, caption }, ctx) => {
    if (!ctx.isAuthenticated()) return unauthenticated();
    const supabase = supabaseForUser(ctx);

    // Confirm the job is visible to this caller before writing anything.
    const { data: job, error: jobError } = await supabase
      .from("jobs")
      .select("id, customer_id")
      .eq("id", job_id)
      .maybeSingle();
    if (jobError) return fail(jobError.message);
    if (!job) return fail("Job not found, or you do not have access to it.");

    let bytes: Uint8Array;
    try {
      bytes = decodeBase64(file_base64);
    } catch {
      return fail("file_base64 is not valid base64.");
    }
    if (bytes.byteLength === 0) return fail("file_base64 decoded to an empty file.");
    if (bytes.byteLength > MAX_BYTES) return fail("Photo exceeds the 10MB limit.");
    if (!bytesMatchImageMime(bytes, mime_type)) {
      return fail("The file is not a valid image of the stated type.");
    }

    const extension = extensionForMime(mime_type) ?? "bin";
    const storagePath = `${job_id}/${crypto.randomUUID()}.${extension}`;

    const { error: uploadError } = await supabase.storage
      .from(JOB_PHOTO_BUCKET)
      .upload(storagePath, bytes, { contentType: mime_type, upsert: false });
    if (uploadError) return fail(`Upload refused: ${uploadError.message}`);

    const { data: row, error: insertError } = await supabase
      .from("job_photos")
      .insert({
        job_id,
        kind,
        caption: caption ?? null,
        storage_path: storagePath,
        uploaded_by: ctx.getUserId() ?? null,
      })
      .select("id, job_id, kind, caption, storage_path, uploaded_by, created_at")
      .maybeSingle();

    if (insertError) {
      // Don't leave an orphaned object behind when the record fails.
      await supabase.storage.from(JOB_PHOTO_BUCKET).remove([storagePath]);
      return fail(insertError.message);
    }

    const urls = await signedUrlsFor(supabase, [storagePath], 120);
    return ok({ ...row, bucket: JOB_PHOTO_BUCKET, view_url: urls[storagePath] ?? null });
  },
});
