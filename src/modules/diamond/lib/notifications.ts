// Diamond — notification vocabulary (pure).
//
// Channels subscribe to named events. The vocabulary is closed: a channel may
// not subscribe to something Diamond does not emit.

export type DiamondNotificationEvent =
  | "run.started"
  | "run.completed"
  | "assessment.completed"
  | "remediation.verified"
  | "remediation.failed";

export const DIAMOND_NOTIFICATION_EVENTS: readonly {
  event: DiamondNotificationEvent;
  label: string;
  description: string;
}[] = [
  { event: "run.started", label: "Run started", description: "A Diamond run has begun issuing probes." },
  { event: "run.completed", label: "Run completed", description: "A run finished or was aborted, with counts of findings and refusals." },
  {
    event: "assessment.completed",
    label: "Assessment completed",
    description: "A pre-publication assessment produced a readiness verdict.",
  },
  {
    event: "remediation.verified",
    label: "Remediation verified",
    description: "A retest observed a claimed fix and promoted the finding to verified.",
  },
  {
    event: "remediation.failed",
    label: "Remediation retest failed",
    description: "A retest still observed the defect, so the finding was returned to confirmed.",
  },
];

export const NOTIFICATION_EVENT_KEYS: readonly string[] = DIAMOND_NOTIFICATION_EVENTS.map((e) => e.event);

export type ChannelKind = "webhook" | "email";

/** Validate operator input for a channel without touching the network. */
export function validateChannelInput(input: { label: string; kind: string; destination: string; events: string[] }) {
  const label = (input.label ?? "").trim();
  if (label.length < 3) throw new Error("A channel needs a recognisable label.");
  if (input.kind !== "webhook" && input.kind !== "email") throw new Error("A channel is either a webhook or an email address.");
  const destination = (input.destination ?? "").trim();
  if (input.kind === "webhook") {
    let url: URL;
    try {
      url = new URL(destination);
    } catch {
      throw new Error("A webhook destination must be an absolute URL.");
    }
    if (url.protocol !== "https:") throw new Error("Diamond only posts to https webhooks — findings must not travel in clear text.");
  } else if (!/^[^@\s]+@[^@\s.]+\.[^@\s]+$/.test(destination)) {
    throw new Error("An email destination must be a single valid address.");
  }
  const events = [...new Set((input.events ?? []).filter((e) => NOTIFICATION_EVENT_KEYS.includes(e)))];
  if (events.length === 0) throw new Error("Subscribe the channel to at least one Diamond event.");
  return { label, kind: input.kind as ChannelKind, destination, events };
}
