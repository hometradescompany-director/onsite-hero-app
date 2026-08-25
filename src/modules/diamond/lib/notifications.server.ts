// Diamond — notification dispatch (server only).
//
// Channels are operator-declared destinations. Dispatch is best-effort and
// always recorded: a failed delivery is a row, never a silence.

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { validateChannelInput, type DiamondNotificationEvent } from "./notifications";

const db = () => supabaseAdmin as unknown as { from: (t: string) => any };

export interface ChannelRow {
  id: string;
  label: string;
  kind: "webhook" | "email";
  destination: string;
  events: string[];
  enabled: boolean;
  signing_secret: string | null;
  created_at: string;
}

/** Channels as the console sees them — the signing secret never leaves the server. */
export async function listChannels() {
  const { data, error } = await db()
    .from("diamond_notification_channels")
    .select("id, label, kind, destination, events, enabled, created_at, signing_secret")
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map((c: any) => ({
    id: c.id,
    label: c.label,
    kind: c.kind,
    destination: c.destination,
    events: c.events ?? [],
    enabled: c.enabled,
    created_at: c.created_at,
    signed: Boolean(c.signing_secret),
  }));
}

export async function listDeliveries(limit = 50) {
  const { data, error } = await db()
    .from("diamond_notification_deliveries")
    .select("id, channel_id, event_name, status, detail, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createChannel(input: {
  operatorId: string;
  label: string;
  kind: string;
  destination: string;
  events: string[];
  signingSecret?: string | null;
}) {
  const clean = validateChannelInput(input);
  const { data, error } = await db()
    .from("diamond_notification_channels")
    .insert({
      label: clean.label,
      kind: clean.kind,
      destination: clean.destination,
      events: clean.events,
      signing_secret: (input.signingSecret ?? "").trim() || null,
      created_by: input.operatorId,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return { id: data.id };
}

export async function setChannelEnabled(channelId: string, enabled: boolean) {
  const { error } = await db().from("diamond_notification_channels").update({ enabled }).eq("id", channelId);
  if (error) throw new Error(error.message);
  return { ok: true };
}

export async function deleteChannel(channelId: string) {
  const { error } = await db().from("diamond_notification_channels").delete().eq("id", channelId);
  if (error) throw new Error(error.message);
  return { ok: true };
}

async function sign(secret: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  return [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function record(channelId: string, event: string, status: string, detail: string, payload: unknown) {
  const { error } = await db()
    .from("diamond_notification_deliveries")
    .insert({ channel_id: channelId, event_name: event, status, detail: detail.slice(0, 800), payload: payload as never });
  if (error) console.error("[diamond] delivery record failed", error.message);
}

async function deliverWebhook(channel: ChannelRow, event: string, payload: Record<string, unknown>) {
  const body = JSON.stringify({ event, emitted_at: new Date().toISOString(), data: payload });
  const headers: Record<string, string> = { "content-type": "application/json", "x-diamond-event": event };
  if (channel.signing_secret) headers["x-diamond-signature"] = await sign(channel.signing_secret, body);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(channel.destination, { method: "POST", headers, body, signal: controller.signal });
    await record(
      channel.id,
      event,
      res.ok ? "delivered" : "failed",
      `POST returned ${res.status}.`,
      payload,
    );
  } catch (e) {
    await record(channel.id, event, "failed", e instanceof Error ? e.message : "unknown transport error", payload);
  } finally {
    clearTimeout(timer);
  }
}

async function deliverEmail(channel: ChannelRow, event: string, payload: Record<string, unknown>) {
  const apiKey = process.env["RESEND_API_KEY"];
  const from = process.env["DIAMOND_NOTIFICATION_FROM"] ?? "Atlas Diamond <onboarding@resend.dev>";
  if (!apiKey) {
    await record(
      channel.id,
      event,
      "skipped",
      "No email transport is configured for this deployment, so the notification was recorded rather than sent.",
      payload,
    );
    return;
  }
  const lines = Object.entries(payload).map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : String(v)}`);
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({
        from,
        to: [channel.destination],
        subject: `Diamond · ${event}`,
        text: [`Diamond emitted '${event}'.`, "", ...lines].join("\n"),
      }),
    });
    await record(channel.id, event, res.ok ? "delivered" : "failed", `Email API returned ${res.status}.`, payload);
  } catch (e) {
    await record(channel.id, event, "failed", e instanceof Error ? e.message : "unknown transport error", payload);
  }
}

/**
 * Fan out one Diamond event to every enabled channel subscribed to it.
 * Never throws: a notification failure must not roll back a security run.
 */
export async function notifyDiamond(event: DiamondNotificationEvent, payload: Record<string, unknown>) {
  try {
    const { data, error } = await db()
      .from("diamond_notification_channels")
      .select("*")
      .eq("enabled", true)
      .contains("events", [event]);
    if (error) throw new Error(error.message);
    const channels = (data ?? []) as ChannelRow[];
    await Promise.all(
      channels.map((c) => (c.kind === "webhook" ? deliverWebhook(c, event, payload) : deliverEmail(c, event, payload))),
    );
    return { notified: channels.length };
  } catch (e) {
    console.error("[diamond] notify failed", e instanceof Error ? e.message : e);
    return { notified: 0 };
  }
}
