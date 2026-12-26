import { afterEach, describe, expect, it, vi } from "vitest";
import {
  clearAtlasObservation,
  listAtlasObservations,
  observationsFingerprint,
  OVERLAY_LIVENESS,
  recordAtlasObservation,
  resetAtlasObservations,
  subscribeAtlasObservations,
} from "../observation";
import { buildAtlasHome as buildDeclaredAtlasHome, applyObservations, attentionQueue, attentionSource } from "../model.server";
import { layoutAtlasSpace } from "../spatial";
import { projectionFingerprint } from "../live";

const buildAtlasHome = () => applyObservations(buildDeclaredAtlasHome(), listAtlasObservations());

afterEach(() => resetAtlasObservations());

/** An object id the declared manifests really contain. */
function anyObjectId(): string {
  const model = buildAtlasHome();
  const hub = model.objects.find((o) => o.kind === "hub");
  if (!hub) throw new Error("no declared hub to observe");
  return hub.id;
}

describe("Atlas observation channel", () => {
  it("notifies subscribers when an observation is recorded and withdrawn", () => {
    const seen: string[] = [];
    const off = subscribeAtlasObservations((reason) => seen.push(reason));
    recordAtlasObservation({
      id: "test:hb",
      objectId: anyObjectId(),
      source: "heartbeat probe",
      signal: {
        label: "probe failed",
        detail: "no response",
        tone: "attention",
        basis: "runtime health probe",
      },
    });
    clearAtlasObservation("test:hb");
    off();
    recordAtlasObservation({ id: "test:after", objectId: anyObjectId(), source: "x" });
    expect(seen).toEqual(["record:test:hb", "clear:test:hb"]);
  });

  it("changes the projection fingerprint, so a mounted map re-renders", () => {
    const before = projectionFingerprint(buildAtlasHome());
    recordAtlasObservation({
      id: "test:strained",
      objectId: anyObjectId(),
      source: "registry read",
      signal: {
        label: "registry unreachable",
        detail: "read failed",
        tone: "attention",
        basis: "RegistryDefinition.status · runtime read",
      },
    });
    expect(projectionFingerprint(buildAtlasHome())).not.toBe(before);
    clearAtlasObservation("test:strained");
    expect(projectionFingerprint(buildAtlasHome())).toBe(before);
  });

  it("drives attention, strained edges and luminosity from the observation", () => {
    const id = anyObjectId();
    const beforeSpace = layoutAtlasSpace(buildAtlasHome());
    const beforeBody = beforeSpace.bodies.find((b) => b.object.id === id)!;

    recordAtlasObservation({
      id: "test:health",
      objectId: id,
      standing: "known-not-registered",
      source: "heartbeat probe",
      signal: {
        label: "heartbeat degraded",
        detail: "two consecutive probes failed",
        tone: "attention",
        basis: "runtime health probe",
      },
    });

    const model = buildAtlasHome();
    const space = layoutAtlasSpace(model);
    const body = space.bodies.find((b) => b.object.id === id)!;
    const edge = space.edges.find((e) => e.toId === id)!;

    expect(body.tone).toBe("attention");
    expect(edge.strained).toBe(true);
    expect(body.luminosity).not.toBe(beforeBody.luminosity);
    expect(body.object.source).toContain("heartbeat probe");
    expect(attentionQueue(model).some((a) => a.label === "heartbeat degraded")).toBe(true);
    expect(attentionSource("runtime health probe")).toBe("heartbeat");
  });

  it("never invents an object for an unknown id", () => {
    const before = buildAtlasHome().objects.length;
    recordAtlasObservation({ id: "test:ghost", objectId: "not-a-declared-object", source: "x" });
    const model = buildAtlasHome();
    expect(model.objects).toHaveLength(before);
    expect(model.signals.some((s) => s.objectId === "not-a-declared-object")).toBe(false);
  });

  it("keeps a stable fingerprint and newest-first ordering", () => {
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    recordAtlasObservation({ id: "a", objectId: anyObjectId(), source: "s", at: 1 });
    recordAtlasObservation({ id: "b", objectId: anyObjectId(), source: "s", at: 2 });
    expect(listAtlasObservations().map((o) => o.id)).toEqual(["b", "a"]);
    const print = observationsFingerprint();
    expect(observationsFingerprint()).toBe(print);
    vi.useRealTimers();
  });

  it("declares which overlay categories are event-driven and which are re-observed", () => {
    expect(OVERLAY_LIVENESS.filter((l) => l.liveness === "event-driven")).toHaveLength(3);
    expect(OVERLAY_LIVENESS.some((l) => l.liveness === "re-observed")).toBe(true);
  });
});
