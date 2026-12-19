// Customer portal photo delivery.
//
// The portal link's credential is checked on every image request, so a
// rotated or revoked link stops working immediately. No standalone storage
// link is ever issued to the browser.
import { createFileRoute } from "@tanstack/react-router";
import { loadPortalPhoto, type PortalPhotoRow } from "@/modules/customer-portal/lib/portal-photo";

const SAFE_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/heic", "image/heif", "image/avif"]);

const notFound = () =>
  new Response("Not found", { status: 404, headers: { "cache-control": "no-store", "content-type": "text/plain" } });

export const Route = createFileRoute("/api/public/portal-photo/$token/$photoId")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const blob = await loadPortalPhoto(
            { token: params.token, photoId: params.photoId },
            {
              listPhotos: async (token) => {
                const { data, error } = await supabaseAdmin.rpc("portal_customer_photos" as never, { _token: token } as never);
                if (error) throw new Error("photo lookup failed");
                return (data as PortalPhotoRow[] | null) ?? null;
              },
              download: async (path) => {
                const { data, error } = await supabaseAdmin.storage.from("job-photos").download(path);
                return error ? null : data;
              },
            },
          );
          if (!blob) return notFound();
          const type = SAFE_IMAGE_TYPES.has(blob.type) ? blob.type : "application/octet-stream";
          return new Response(blob, {
            status: 200,
            headers: {
              "content-type": type,
              "cache-control": "private, no-store",
              "x-content-type-options": "nosniff",
              "referrer-policy": "no-referrer",
              "x-robots-tag": "noindex",
              ...(type === "application/octet-stream" ? { "content-disposition": "attachment" } : {}),
            },
          });
        } catch {
          return notFound();
        }
      },
    },
  },
});
