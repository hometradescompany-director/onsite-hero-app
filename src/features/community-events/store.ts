// Community & Events — synthetic pilot. Pure state transitions only: no
// network, no database, no CRM. The screen owns persistence (this device only).
import { z } from "zod";

export const HUBS = [
  { id: "htc", label: "Home Trades" },
  { id: "property-stewardship", label: "Property Stewardship" },
  { id: "ecology", label: "Ecology" },
  { id: "healthcare", label: "Healthcare" },
  { id: "software", label: "Software Hub" },
] as const;
export type HubId = (typeof HUBS)[number]["id"];

/** Fictional people. None of these are real contacts. */
export const ROSTER = [
  { id: "p-01", name: "Wren Halloway", note: "Fictional · apprentice carpenter" },
  { id: "p-02", name: "Odessa Quill", note: "Fictional · strata volunteer" },
  { id: "p-03", name: "Barnaby Thistle", note: "Fictional · plumber" },
  { id: "p-04", name: "Imara Sundew", note: "Fictional · landscape designer" },
  { id: "p-05", name: "Caspian Rook", note: "Fictional · first-home owner" },
  { id: "p-06", name: "Tamsin Vireo", note: "Fictional · community nurse" },
  { id: "p-07", name: "Leopold Marsh", note: "Fictional · software tinkerer" },
  { id: "p-08", name: "Saffron Pike", note: "Fictional · retired builder" },
] as const;

export const RSVP_STATUSES = ["going", "maybe", "declined"] as const;
export type RsvpStatus = (typeof RSVP_STATUSES)[number];

const eventSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  hub: z.enum(HUBS.map((h) => h.id) as [HubId, ...HubId[]]),
  venue: z.string(),
  startsAt: z.string(),
  endsAt: z.string(),
  capacity: z.number().int().min(1),
  demo: z.boolean(),
});
const rsvpSchema = z.object({
  eventId: z.string(),
  personId: z.string(),
  status: z.enum(RSVP_STATUSES),
  checkedInAt: z.string().nullable(),
  followUpOptIn: z.boolean(),
});
const leadSchema = z.object({
  id: z.string(),
  eventId: z.string(),
  personId: z.string(),
  createdAt: z.string(),
  synthetic: z.literal(true),
});
const stateSchema = z.object({
  version: z.literal(1),
  events: z.array(eventSchema),
  rsvps: z.array(rsvpSchema),
  leads: z.array(leadSchema),
});

export type CommunityEvent = z.infer<typeof eventSchema>;
export type Rsvp = z.infer<typeof rsvpSchema>;
export type SyntheticLead = z.infer<typeof leadSchema>;
export type CommunityState = z.infer<typeof stateSchema>;
export type Result =
  { ok: true; state: CommunityState; note?: string } | { ok: false; error: string };

export const MAX_CAPACITY = 500;
const fail = (error: string): Result => ({ ok: false, error });
const personName = (id: string) => ROSTER.find((p) => p.id === id)?.name;
const sameRsvp = (r: Rsvp, eventId: string, personId: string) =>
  r.eventId === eventId && r.personId === personId;
export const leadId = (eventId: string, personId: string) => `lead:${eventId}:${personId}`;
export const findRsvp = (s: CommunityState, eventId: string, personId: string) =>
  s.rsvps.find((r) => sameRsvp(r, eventId, personId));
const hasLead = (s: CommunityState, eventId: string, personId: string) =>
  s.leads.some((l) => l.id === leadId(eventId, personId));

export interface EventInput {
  title: string;
  hub: string;
  venue: string;
  startsAt: string;
  endsAt: string;
  capacity: string | number;
}

/** Field errors for a new event; an empty object means the input is valid. */
export function validateEventInput(input: EventInput): Partial<Record<keyof EventInput, string>> {
  const errors: Partial<Record<keyof EventInput, string>> = {};
  const title = input.title.trim();
  const venue = input.venue.trim();
  if (!title) errors.title = "Give the event a title.";
  else if (title.length > 80) errors.title = "Keep the title to 80 characters or fewer.";
  if (!HUBS.some((h) => h.id === input.hub)) errors.hub = "Choose a hub.";
  if (!venue) errors.venue = "Say where it is held.";
  else if (venue.length > 120) errors.venue = "Keep the venue to 120 characters or fewer.";
  const start = Date.parse(input.startsAt);
  const end = Date.parse(input.endsAt);
  if (Number.isNaN(start)) errors.startsAt = "Choose a start date and time.";
  if (Number.isNaN(end)) errors.endsAt = "Choose an end date and time.";
  else if (!Number.isNaN(start) && end <= start) errors.endsAt = "The end must be after the start.";
  const capacity =
    typeof input.capacity === "number"
      ? input.capacity
      : Number(String(input.capacity).trim() || NaN);
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > MAX_CAPACITY)
    errors.capacity = `Capacity must be a whole number from 1 to ${MAX_CAPACITY}.`;
  return errors;
}

export function createEvent(state: CommunityState, input: EventInput, id: string): Result {
  const errors = validateEventInput(input);
  const first = Object.values(errors)[0];
  if (first) return fail(first);
  if (state.events.some((e) => e.id === id)) return fail("That event already exists.");
  return {
    ok: true,
    state: { ...state, events: [...state.events, eventFromInput(input, id, false)] },
  };
}

function eventFromInput(input: EventInput, id: string, demo: boolean): CommunityEvent {
  return {
    id,
    title: input.title.trim(),
    hub: input.hub as HubId,
    venue: input.venue.trim(),
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    capacity: Number(input.capacity),
    demo,
  };
}

export function editEvent(state: CommunityState, id: string, input: EventInput): Result {
  const current = state.events.find((e) => e.id === id);
  if (!current) return fail("Event not found.");
  const first = Object.values(validateEventInput(input))[0];
  if (first) return fail(first);
  if (Number(input.capacity) < eventCounts(state, id).going)
    return fail("Capacity cannot be lower than the number of confirmed guests.");
  const updated = eventFromInput(input, id, current.demo);
  return {
    ok: true,
    state: { ...state, events: state.events.map((e) => (e.id === id ? updated : e)) },
  };
}

export function deleteEvent(state: CommunityState, id: string): Result {
  if (!state.events.some((e) => e.id === id)) return fail("Event not found.");
  return {
    ok: true,
    state: {
      ...state,
      events: state.events.filter((e) => e.id !== id),
      rsvps: state.rsvps.filter((r) => r.eventId !== id),
      leads: state.leads.filter((l) => l.eventId !== id),
    },
  };
}

export function eventCounts(state: CommunityState, eventId: string) {
  const event = state.events.find((e) => e.id === eventId);
  const rsvps = state.rsvps.filter((r) => r.eventId === eventId);
  const going = rsvps.filter((r) => r.status === "going").length;
  return {
    going,
    maybe: rsvps.filter((r) => r.status === "maybe").length,
    declined: rsvps.filter((r) => r.status === "declined").length,
    checkedIn: rsvps.filter((r) => r.checkedInAt !== null).length,
    leads: state.leads.filter((l) => l.eventId === eventId).length,
    spotsLeft: event ? Math.max(0, event.capacity - going) : 0,
  };
}

/** Records or changes one person's reply. One reply per person per event. */
export function setRsvp(
  state: CommunityState,
  eventId: string,
  personId: string,
  status: RsvpStatus,
): Result {
  const event = state.events.find((e) => e.id === eventId);
  if (!event) return fail("That event no longer exists.");
  if (!personName(personId)) return fail("That person is not on the roster.");
  const existing = findRsvp(state, eventId, personId);
  if (existing?.status === status) return { ok: true, state, note: "No change." };
  if (existing?.checkedInAt && status !== "going")
    return fail("This guest is checked in. Undo the check-in before changing their reply.");
  if (status === "going" && eventCounts(state, eventId).going >= event.capacity)
    return fail(`This event is full (${event.capacity} going).`);
  const next: Rsvp = existing
    ? { ...existing, status }
    : { eventId, personId, status, checkedInAt: null, followUpOptIn: false };
  return {
    ok: true,
    state: {
      ...state,
      rsvps: [...state.rsvps.filter((r) => !sameRsvp(r, eventId, personId)), next],
    },
  };
}

export function cancelRsvp(state: CommunityState, eventId: string, personId: string): Result {
  const existing = findRsvp(state, eventId, personId);
  if (!existing) return { ok: true, state, note: "No reply to cancel." };
  if (existing.checkedInAt)
    return fail("This guest is checked in. Undo the check-in before cancelling.");
  return {
    ok: true,
    state: { ...state, rsvps: state.rsvps.filter((r) => !sameRsvp(r, eventId, personId)) },
  };
}

const patchRsvp = (
  state: CommunityState,
  eventId: string,
  personId: string,
  patch: Partial<Rsvp>,
): CommunityState => ({
  ...state,
  rsvps: state.rsvps.map((r) => (sameRsvp(r, eventId, personId) ? { ...r, ...patch } : r)),
});

/** A confirmed (going) guest can be checked in once. */
export function checkIn(
  state: CommunityState,
  eventId: string,
  personId: string,
  at: string,
): Result {
  const rsvp = findRsvp(state, eventId, personId);
  if (!rsvp || rsvp.status !== "going")
    return fail("Only guests marked as going can be checked in.");
  if (rsvp.checkedInAt) return fail("This guest is already checked in.");
  return { ok: true, state: patchRsvp(state, eventId, personId, { checkedInAt: at }) };
}

export function undoCheckIn(state: CommunityState, eventId: string, personId: string): Result {
  const rsvp = findRsvp(state, eventId, personId);
  if (!rsvp?.checkedInAt) return { ok: true, state, note: "Not checked in." };
  if (hasLead(state, eventId, personId))
    return fail(
      "An example lead came from this attendance. Remove the lead before undoing the check-in.",
    );
  return { ok: true, state: patchRsvp(state, eventId, personId, { checkedInAt: null }) };
}

export function setFollowUpOptIn(
  state: CommunityState,
  eventId: string,
  personId: string,
  optIn: boolean,
): Result {
  const rsvp = findRsvp(state, eventId, personId);
  if (!rsvp) return fail("Record a reply for this person first.");
  if (!optIn && hasLead(state, eventId, personId))
    return fail("Remove the example lead before withdrawing follow-up consent.");
  return { ok: true, state: patchRsvp(state, eventId, personId, { followUpOptIn: optIn }) };
}

/** Attended + explicit opt-in → one synthetic lead. A retry never duplicates. */
export function convertToLead(
  state: CommunityState,
  eventId: string,
  personId: string,
  at: string,
): Result {
  const rsvp = findRsvp(state, eventId, personId);
  if (!rsvp?.checkedInAt) return fail("Only guests who were checked in can become leads.");
  if (!rsvp.followUpOptIn) return fail("This guest has not opted in to follow-up.");
  if (hasLead(state, eventId, personId))
    return { ok: true, state, note: "Already a lead — nothing added." };
  const lead: SyntheticLead = {
    id: leadId(eventId, personId),
    eventId,
    personId,
    createdAt: at,
    synthetic: true,
  };
  return { ok: true, state: { ...state, leads: [...state.leads, lead] } };
}

export function removeLead(state: CommunityState, id: string): Result {
  return { ok: true, state: { ...state, leads: state.leads.filter((l) => l.id !== id) } };
}

export const emptyState = (): CommunityState => ({ version: 1, events: [], rsvps: [], leads: [] });

/** Example events shown on first open. All of it is made up. */
export function exampleState(): CommunityState {
  const rsvp = (eventId: string, personId: string, status: RsvpStatus): Rsvp => ({
    eventId,
    personId,
    status,
    checkedInAt: null,
    followUpOptIn: false,
  });
  return {
    version: 1,
    events: [
      {
        id: "demo-open-shed",
        title: "Open Shed Night — tool care basics",
        hub: "htc",
        venue: "Example Community Shed, Bay 3",
        startsAt: "2027-01-14T18:00",
        endsAt: "2027-01-14T20:00",
        capacity: 6,
        demo: true,
      },
      {
        id: "demo-property-walk",
        title: "Property health walk-through",
        hub: "property-stewardship",
        venue: "Example Terrace, 12 Sample Lane",
        startsAt: "2027-01-23T09:30",
        endsAt: "2027-01-23T11:00",
        capacity: 4,
        demo: true,
      },
      {
        id: "demo-agents-meetup",
        title: "Agents & registries meetup",
        hub: "software",
        venue: "Example Library, Room B",
        startsAt: "2027-02-04T17:30",
        endsAt: "2027-02-04T19:30",
        capacity: 3,
        demo: true,
      },
    ],
    rsvps: [
      rsvp("demo-open-shed", "p-01", "going"),
      rsvp("demo-open-shed", "p-03", "going"),
      rsvp("demo-open-shed", "p-08", "maybe"),
      rsvp("demo-property-walk", "p-02", "going"),
      rsvp("demo-property-walk", "p-05", "declined"),
    ],
    leads: [],
  };
}

/** One saved copy per signed-in person and organisation, on this device. */
export const storageKey = (userId: string, organisationId: string) =>
  `atlas.community-events.v1:${organisationId}:${userId}`;

export const serialise = (state: CommunityState) => JSON.stringify(state);

/** Reads a saved copy. Anything unreadable is refused rather than half-loaded. */
export function parseSaved(raw: string | null): {
  state: CommunityState;
  status: "saved" | "first_open" | "unreadable";
} {
  if (raw === null) return { state: exampleState(), status: "first_open" };
  try {
    const parsed = stateSchema.safeParse(JSON.parse(raw));
    if (parsed.success) return { state: parsed.data, status: "saved" };
  } catch {
    // fall through
  }
  return { state: exampleState(), status: "unreadable" };
}
