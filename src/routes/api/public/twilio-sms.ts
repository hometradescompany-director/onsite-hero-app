// Public webhook for inbound Twilio SMS messages.
//
// Configure your Twilio number's "A MESSAGE COMES IN" webhook to POST here:
//   https://project--<project-id>.lovable.app/api/public/twilio-sms
//
// We verify the X-Twilio-Signature header against TWILIO_AUTH_TOKEN before
// touching the DB. The body is application/x-www-form-urlencoded (Twilio).

import { createFileRoute } from "@tanstack/react-router";
import { createHmac } from "crypto";

export const Route = createFileRoute("/api/public/twilio-sms")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const url = new URL(request.url);
        const rawBody = await request.text();
        const params = new URLSearchParams(rawBody);

        const authToken = process.env.TWILIO_AUTH_TOKEN;
        if (!authToken) {
          return new Response("Twilio not configured", { status: 503 });
        }

        // Verify signature: HMAC-SHA1(url + sorted key+value pairs).
        const signature = request.headers.get("x-twilio-signature") ?? "";
        const fullUrl = `${url.origin}${url.pathname}`;
        const keys = Array.from(params.keys()).sort();
        const data = fullUrl + keys.map((k) => k + params.get(k)).join("");
        const expected = createHmac("sha1", authToken).update(data).digest("base64");
        if (signature !== expected) {
          return new Response("Invalid signature", { status: 401 });
        }

        const from = params.get("From");
        const to   = params.get("To");
        const body = params.get("Body") ?? "";
        const sid  = params.get("MessageSid");
        const numMedia = Number(params.get("NumMedia") ?? "0");
        const attachments: any[] = [];
        for (let i = 0; i < numMedia; i++) {
          attachments.push({
            url: params.get(`MediaUrl${i}`) ?? undefined,
            mime: params.get(`MediaContentType${i}`) ?? undefined,
          });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        // Try to resolve customer by phone (last 9 digits).
        let customerId: string | null = null;
        let propertyId: string | null = null;
        if (from) {
          const tail = from.replace(/[^0-9]/g, "").slice(-9);
          if (tail) {
            const { data: c } = await supabaseAdmin.from("customers")
              .select("id,phone").not("phone", "is", null);
            const match = (c ?? []).find((x: any) =>
              x.phone && x.phone.replace(/[^0-9]/g, "").slice(-9) === tail);
            if (match) {
              customerId = match.id;
              const { data: cp } = await supabaseAdmin.from("customer_properties")
                .select("property_id,is_primary").eq("customer_id", match.id)
                .order("is_primary", { ascending: false }).limit(1).maybeSingle();
              propertyId = (cp?.property_id as string | undefined) ?? null;
            }
          }
        }

        const occurredAt = new Date().toISOString();
        const minute = Math.floor(Date.now() / 60000);
        const dedupHash = sid ? `twilio:${sid}` : `h:tw:${minute}:${(body ?? "").slice(0, 60)}`;

        const { error } = await supabaseAdmin.from("communications").upsert({
          customer_id: customerId,
          property_id: propertyId,
          channel: numMedia > 0 ? "mms" : "sms",
          direction: "inbound",
          contact_handle: from,
          body,
          occurred_at: occurredAt,
          source: "twilio",
          external_id: sid,
          dedup_hash: dedupHash,
          attachments,
          raw: Object.fromEntries(params),
        }, { onConflict: "dedup_hash", ignoreDuplicates: true });

        if (!error) {
          const { adminEmitEvents } = await import("@/modules/steward/lib/admin-emit");
          await adminEmitEvents([{
            name: "communication.sms.received", pillar: "communications",
            cellKind: "customer", cellId: customerId ?? undefined,
            payload: { from, to, sid, customer_resolved: !!customerId, property_id: propertyId },
            occurredAt: occurredAt,
            // dedup_key keyed on the Twilio MessageSid (idempotent webhook).
            dedupKey: sid ? `twilio:${sid}` : undefined,
          }]);
        }

        // Respond with empty TwiML so Twilio doesn't auto-reply.
        return new Response('<?xml version="1.0" encoding="UTF-8"?><Response/>', {
          status: 200,
          headers: { "Content-Type": "text/xml" },
        });
      },
    },
  },
});
