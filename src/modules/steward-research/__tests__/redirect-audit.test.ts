// Steward Research — redirect hop audit assertions.
//
// A redirect chain is only trustworthy if it is attributable: every hop the
// adapter observes must surface as exactly one auditable event naming the hop
// URL, and a refused hop must name the reason it was stopped.
import { describe, it, expect, vi, afterEach } from "vitest";

import { fetchSource, MAX_REDIRECTS } from "@/modules/steward-research/lib/fetch-adapter.server";
import {
  redirectHopEvents,
  REDIRECT_FOLLOWED_EVENT,
  REDIRECT_REFUSED_EVENT,
} from "@/modules/steward-research/lib/redirect-audit";
import { RESEARCH_EVENT_NAMES } from "@/modules/steward-research/registry";

afterEach(() => {
  vi.restoreAllMocks();
});

const redirect = (location: string, status = 302) =>
  new Response(null, { status, headers: { location } });

const ok = (body = "<html><title>Report</title></html>") =>
  new Response(body, { status: 200, headers: { "content-type": "text/html" } });

function serve(routes: Record<string, () => Response>) {
  vi.stubGlobal("fetch", (input: string) => {
    const route = routes[String(input)];
    return Promise.resolve(route ? route() : new Response("no route", { status: 404 }));
  });
}

const MISSION = "mission-1";

/** Audit events for one retrieval, in hop order. */
async function auditFor(url: string) {
  const result = await fetchSource(url);
  return { result, events: redirectHopEvents(MISSION, url, result.hops) };
}

// -------------------------------------------------------- 1. Allowed hops
describe("audit: allowed redirect hops", () => {
  it("emits one followed event per hop, in order, naming both hop URLs", async () => {
    serve({
      "https://a.example/start": () => redirect("https://a.example/mid", 301),
      "https://a.example/mid": () => redirect("https://b.example/final", 308),
      "https://b.example/final": () => ok(),
    });
    const { result, events } = await auditFor("https://a.example/start");

    expect(result.ok).toBe(true);
    expect(events).toHaveLength(2);
    expect(events.map((e) => e.name)).toEqual([
      REDIRECT_FOLLOWED_EVENT,
      REDIRECT_FOLLOWED_EVENT,
    ]);
    expect(events[0]!.payload).toMatchObject({
      hopIndex: 0,
      from: "https://a.example/start",
      to: "https://a.example/mid",
      status: 301,
      outcome: "followed",
      reason: null,
    });
    expect(events[1]!.payload).toMatchObject({
      hopIndex: 1,
      from: "https://a.example/mid",
      to: "https://b.example/final",
      status: 308,
      outcome: "followed",
    });
  });

  it("records the resolved absolute target for a relative Location", async () => {
    serve({
      "https://a.example/dir/doc": () => redirect("/other"),
      "https://a.example/other": () => ok(),
    });
    const { events } = await auditFor("https://a.example/dir/doc");
    expect(events[0]!.payload).toMatchObject({
      location: "/other",
      to: "https://a.example/other",
    });
  });

  it("emits nothing when no redirect occurred", async () => {
    serve({ "https://a.example/doc": () => ok() });
    const { events } = await auditFor("https://a.example/doc");
    expect(events).toEqual([]);
  });

  it("scopes every event to the mission and the origin URL", async () => {
    serve({
      "https://a.example/start": () => redirect("https://a.example/mid"),
      "https://a.example/mid": () => ok(),
    });
    const { events } = await auditFor("https://a.example/start");
    for (const e of events) {
      expect(e.pillar).toBe("steward");
      expect(e.cellKind).toBe("research_mission");
      expect(e.cellId).toBe(MISSION);
      expect(e.payload).toMatchObject({ originUrl: "https://a.example/start" });
    }
  });
});

// -------------------------------------------------------- 2. Refused hops
describe("audit: refused redirect hops", () => {
  it("emits a refusal naming the hop and the private-host reason", async () => {
    serve({ "https://a.example/doc": () => redirect("http://169.254.169.254/latest/") });
    const { result, events } = await auditFor("https://a.example/doc");

    expect(result.ok).toBe(false);
    expect(events).toHaveLength(1);
    expect(events[0]!.name).toBe(REDIRECT_REFUSED_EVENT);
    expect(events[0]!.payload).toMatchObject({
      from: "https://a.example/doc",
      location: "http://169.254.169.254/latest/",
      outcome: "refused",
      status: 302,
    });
    expect(String((events[0]!.payload as { reason: string }).reason))
      .toMatch(/private or internal|downgrade/i);
  });

  it("emits a refusal for an https -> http downgrade", async () => {
    serve({ "https://a.example/doc": () => redirect("http://a.example/doc") });
    const { events } = await auditFor("https://a.example/doc");
    expect(events).toHaveLength(1);
    expect((events[0]!.payload as { reason: string }).reason).toMatch(/downgrade|private/i);
  });

  it("emits a refusal for a missing Location header", async () => {
    serve({ "https://a.example/doc": () => new Response(null, { status: 302 }) });
    const { events } = await auditFor("https://a.example/doc");
    expect(events[0]!.name).toBe(REDIRECT_REFUSED_EVENT);
    expect(events[0]!.payload).toMatchObject({ location: null, to: null });
    expect((events[0]!.payload as { reason: string }).reason).toMatch(/no Location header/i);
  });

  it("audits the followed hops before the refused one on a mixed chain", async () => {
    serve({
      "https://a.example/one": () => redirect("https://b.example/two"),
      "https://b.example/two": () => redirect("https://metadata.internal/creds"),
    });
    const { events } = await auditFor("https://a.example/one");
    expect(events.map((e) => e.name)).toEqual([
      REDIRECT_FOLLOWED_EVENT,
      REDIRECT_REFUSED_EVENT,
    ]);
    expect(events[1]!.payload).toMatchObject({ hopIndex: 1, from: "https://b.example/two" });
  });

  it("emits a refusal naming the loop target", async () => {
    serve({
      "https://a.example/one": () => redirect("https://a.example/two"),
      "https://a.example/two": () => redirect("https://a.example/one"),
    });
    const { events } = await auditFor("https://a.example/one");
    const last = events.at(-1)!;
    expect(last.name).toBe(REDIRECT_REFUSED_EVENT);
    expect(last.payload).toMatchObject({ to: "https://a.example/one" });
    expect((last.payload as { reason: string }).reason).toMatch(/redirect loop/i);
  });

  it("emits MAX_REDIRECTS followed events then one budget refusal", async () => {
    const routes: Record<string, () => Response> = {};
    for (let i = 0; i < 20; i++) {
      routes[`https://a.example/${i}`] = () => redirect(`https://a.example/${i + 1}`);
    }
    serve(routes);
    const { events } = await auditFor("https://a.example/0");

    expect(events).toHaveLength(MAX_REDIRECTS + 1);
    expect(events.slice(0, MAX_REDIRECTS).every((e) => e.name === REDIRECT_FOLLOWED_EVENT)).toBe(true);
    const last = events.at(-1)!;
    expect(last.name).toBe(REDIRECT_REFUSED_EVENT);
    expect((last.payload as { reason: string }).reason)
      .toMatch(new RegExp(`more than ${MAX_REDIRECTS} redirects`, "i"));
  });
});

// -------------------------------------------------------- 3. Registry contract
describe("audit: event names are canonical", () => {
  it("registers both hop events in the research registry", () => {
    expect(RESEARCH_EVENT_NAMES).toContain(REDIRECT_FOLLOWED_EVENT);
    expect(RESEARCH_EVENT_NAMES).toContain(REDIRECT_REFUSED_EVENT);
  });

  it("never emits a followed event without a target or a refusal without a reason", () => {
    const events = redirectHopEvents(MISSION, "https://a.example/x", [
      { from: "https://a.example/x", location: "/y", to: "https://a.example/y", status: 302, outcome: "followed", reason: null },
      { from: "https://a.example/y", location: "http://127.0.0.1/", to: null, status: 302, outcome: "refused", reason: "Refused: private or internal hosts cannot be retrieved." },
    ]);
    for (const e of events) {
      const p = e.payload as { to: string | null; reason: string | null; outcome: string };
      if (p.outcome === "followed") {
        expect(p.to).toBeTruthy();
        expect(p.reason).toBeNull();
      } else {
        expect(p.reason).toBeTruthy();
      }
    }
  });
});
