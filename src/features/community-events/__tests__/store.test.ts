import { describe, expect, it } from "vitest";
import {
  cancelRsvp,
  checkIn,
  convertToLead,
  createEvent,
  editEvent,
  deleteEvent,
  emptyState,
  eventCounts,
  exampleState,
  parseSaved,
  removeLead,
  serialise,
  setFollowUpOptIn,
  setRsvp,
  storageKey,
  undoCheckIn,
  validateEventInput,
  type CommunityState,
  type Result,
} from "../store";

const input = {
  title: "Shed night",
  hub: "htc",
  venue: "Bay 3",
  startsAt: "2027-03-01T18:00",
  endsAt: "2027-03-01T20:00",
  capacity: "2",
};
const ok = (r: Result): CommunityState => {
  if (!r.ok) throw new Error(r.error);
  return r.state;
};
const withEvent = () => ok(createEvent(emptyState(), input, "e1"));

describe("community events — creating events", () => {
  it("accepts a valid event and trims text", () => {
    const s = ok(createEvent(emptyState(), { ...input, title: "  Shed night  " }, "e1"));
    expect(s.events[0]).toMatchObject({ title: "Shed night", capacity: 2, demo: false });
  });
  it("rejects missing title, unknown hub, end before start and bad capacity", () => {
    expect(validateEventInput({ ...input, title: "  " }).title).toBeDefined();
    expect(validateEventInput({ ...input, hub: "nope" }).hub).toBeDefined();
    expect(validateEventInput({ ...input, venue: "" }).venue).toBeDefined();
    expect(validateEventInput({ ...input, endsAt: input.startsAt }).endsAt).toBeDefined();
    expect(validateEventInput({ ...input, startsAt: "" }).startsAt).toBeDefined();
    for (const capacity of ["0", "-1", "2.5", "abc", "", "501"])
      expect(validateEventInput({ ...input, capacity }).capacity).toBeDefined();
    expect(createEvent(emptyState(), { ...input, capacity: "0" }, "e1").ok).toBe(false);
  });
});

describe("community events — RSVPs", () => {
  it("keeps one reply per person when changed, and cancels", () => {
    let s = ok(setRsvp(withEvent(), "e1", "p-01", "maybe"));
    s = ok(setRsvp(s, "e1", "p-01", "going"));
    s = ok(setRsvp(s, "e1", "p-01", "going"));
    expect(s.rsvps).toHaveLength(1);
    expect(eventCounts(s, "e1")).toMatchObject({ going: 1, maybe: 0, spotsLeft: 1 });
    s = ok(cancelRsvp(s, "e1", "p-01"));
    expect(s.rsvps).toHaveLength(0);
  });
  it("enforces capacity for going only, and frees a spot on change", () => {
    let s = ok(setRsvp(withEvent(), "e1", "p-01", "going"));
    s = ok(setRsvp(s, "e1", "p-02", "going"));
    expect(setRsvp(s, "e1", "p-03", "going").ok).toBe(false);
    s = ok(setRsvp(s, "e1", "p-03", "maybe"));
    s = ok(setRsvp(s, "e1", "p-01", "declined"));
    s = ok(setRsvp(s, "e1", "p-03", "going"));
    expect(eventCounts(s, "e1")).toMatchObject({ going: 2, maybe: 0, declined: 1, spotsLeft: 0 });
  });
  it("refuses people outside the roster and unknown events", () => {
    expect(setRsvp(withEvent(), "e1", "stranger", "going").ok).toBe(false);
    expect(setRsvp(withEvent(), "missing", "p-01", "going").ok).toBe(false);
  });
});

describe("community events — check-in", () => {
  it("checks in a going guest once and allows a correction", () => {
    let s = ok(setRsvp(withEvent(), "e1", "p-01", "going"));
    s = ok(checkIn(s, "e1", "p-01", "t1"));
    expect(checkIn(s, "e1", "p-01", "t2").ok).toBe(false);
    expect(eventCounts(s, "e1").checkedIn).toBe(1);
    expect(setRsvp(s, "e1", "p-01", "declined").ok).toBe(false);
    expect(cancelRsvp(s, "e1", "p-01").ok).toBe(false);
    s = ok(undoCheckIn(s, "e1", "p-01"));
    expect(eventCounts(s, "e1").checkedIn).toBe(0);
    expect(ok(setRsvp(s, "e1", "p-01", "declined")).rsvps[0]?.status).toBe("declined");
  });
  it("refuses maybe, declined and people with no reply", () => {
    const s = ok(setRsvp(withEvent(), "e1", "p-01", "maybe"));
    expect(checkIn(s, "e1", "p-01", "t").ok).toBe(false);
    expect(checkIn(s, "e1", "p-02", "t").ok).toBe(false);
  });
});

describe("community events — leads", () => {
  const attended = () =>
    ok(checkIn(ok(setRsvp(withEvent(), "e1", "p-01", "going")), "e1", "p-01", "t1"));
  it("needs attendance and explicit opt-in", () => {
    expect(convertToLead(attended(), "e1", "p-01", "t2").ok).toBe(false);
    const notAttended = ok(
      setFollowUpOptIn(ok(setRsvp(withEvent(), "e1", "p-01", "going")), "e1", "p-01", true),
    );
    expect(convertToLead(notAttended, "e1", "p-01", "t2").ok).toBe(false);
  });
  it("links the lead to its event and person, and a retry adds nothing", () => {
    let s = ok(setFollowUpOptIn(attended(), "e1", "p-01", true));
    s = ok(convertToLead(s, "e1", "p-01", "t2"));
    s = ok(convertToLead(s, "e1", "p-01", "t3"));
    expect(s.leads).toEqual([
      { id: "lead:e1:p-01", eventId: "e1", personId: "p-01", createdAt: "t2", synthetic: true },
    ]);
    expect(eventCounts(s, "e1")).toMatchObject({ going: 1, checkedIn: 1, leads: 1 });
  });
  it("protects a lead's source until the lead is removed", () => {
    let s = ok(
      convertToLead(ok(setFollowUpOptIn(attended(), "e1", "p-01", true)), "e1", "p-01", "t2"),
    );
    expect(undoCheckIn(s, "e1", "p-01").ok).toBe(false);
    expect(setFollowUpOptIn(s, "e1", "p-01", false).ok).toBe(false);
    s = ok(removeLead(s, "lead:e1:p-01"));
    expect(ok(undoCheckIn(s, "e1", "p-01")).rsvps[0]?.checkedInAt).toBeNull();
  });
});

describe("community events — saved copy", () => {
  it("is scoped per person and organisation", () => {
    expect(storageKey("u1", "o1")).not.toBe(storageKey("u2", "o1"));
    expect(storageKey("u1", "o1")).not.toBe(storageKey("u1", "o2"));
  });
  it("round-trips, starts with labelled examples, and refuses damaged data", () => {
    const s = ok(setRsvp(withEvent(), "e1", "p-01", "going"));
    expect(parseSaved(serialise(s))).toEqual({ state: s, status: "saved" });
    const first = parseSaved(null);
    expect(first.status).toBe("first_open");
    expect(first.state.events.every((e) => e.demo)).toBe(true);
    expect(parseSaved("{not json").status).toBe("unreadable");
    expect(parseSaved(JSON.stringify({ version: 1, events: [{ id: 1 }] })).status).toBe(
      "unreadable",
    );
  });
  it("example counts are consistent", () => {
    expect(eventCounts(exampleState(), "demo-open-shed")).toEqual({
      going: 2,
      maybe: 1,
      declined: 0,
      checkedIn: 0,
      leads: 0,
      spotsLeft: 4,
    });
  });
});

describe("community events — individual changes", () => {
  const linked = () => {
    let s = ok(createEvent(exampleState(), input, "new"));
    s = ok(setRsvp(s, "new", "p-01", "going"));
    s = ok(setRsvp(s, "new", "p-02", "going"));
    s = ok(checkIn(s, "new", "p-01", input.startsAt));
    s = ok(setFollowUpOptIn(s, "new", "p-01", true));
    return ok(convertToLead(s, "new", "p-01", input.startsAt));
  };

  it("preserves identity, attendance, attribution and capacity on edit", () => {
    const s = linked();
    const next = ok(editEvent(s, "new", { ...input, title: "Revised", capacity: "2" }));
    expect(next.events.find((e) => e.id === "new")?.title).toBe("Revised");
    expect(next.rsvps).toEqual(s.rsvps);
    expect(next.leads).toEqual(s.leads);
    expect(eventCounts(next, "new")).toMatchObject({ going: 2, checkedIn: 1, leads: 1 });
  });

  it("rejects invalid edits and capacity below confirmed attendance", () => {
    const s = linked();
    for (const change of [{ title: "" }, { capacity: 1 }, { endsAt: input.startsAt }])
      expect(editEvent(s, "new", { ...input, ...change }).ok).toBe(false);
    expect(editEvent(s, "absent", input).ok).toBe(false);
  });

  it("removes only the selected event and its dependants, even after a retry", () => {
    const next = ok(deleteEvent(linked(), "new"));
    expect(next).toEqual(exampleState());
    expect(deleteEvent(next, "new").ok).toBe(false);
  });
});
