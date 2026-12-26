// Regression tests for two selected security findings (2026-12-16, second batch):
// research retrieval is limited to server-chosen hosts, and job photos are
// returned as bytes read with the caller's access, never as a link.
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

import { fetchSource } from "@/modules/steward-research/lib/fetch-adapter.server";
import { isAllowedResearchSourceHost } from "@/modules/steward-research/lib/source-host-allowlist";
import { downloadJobPhoto } from "@/lib/mcp/tools/job-photo-helpers";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function serve(routes: Record<string, () => Response>) {
  const calls: string[] = [];
  vi.stubGlobal("fetch", (input: string) => {
    const url = String(input);
    calls.push(url);
    if (url.startsWith("https://dns.google/resolve")) {
      return Promise.resolve(new Response("no answer", { status: 404 }));
    }
    const route = routes[url];
    return Promise.resolve(route ? route() : new Response("no route", { status: 404 }));
  });
  return calls;
}

describe("research retrieval contacts only approved publisher hosts", () => {
  it("admits approved hosts and their subdomains only", () => {
    expect(isAllowedResearchSourceHost("arxiv.org")).toBe(true);
    expect(isAllowedResearchSourceHost("data.qld.gov.au")).toBe(true);
    expect(isAllowedResearchSourceHost("EN.Wikipedia.org.")).toBe(true);
    expect(isAllowedResearchSourceHost("attacker.example")).toBe(false);
    expect(isAllowedResearchSourceHost("arxiv.org.attacker.example")).toBe(false);
    expect(isAllowedResearchSourceHost("notarxiv.org")).toBe(false);
    expect(isAllowedResearchSourceHost("evilgov.au")).toBe(false);
    expect(isAllowedResearchSourceHost("8.8.8.8")).toBe(false);
    expect(isAllowedResearchSourceHost("[2001:db8::1]")).toBe(false);
  });

  it("refuses an unlisted host before any lookup or request is made", async () => {
    const calls = serve({});
    await expect(
      fetchSource("https://attacker.example/collect", { admitHost: isAllowedResearchSourceHost }),
    ).rejects.toMatchObject({ code: "host_not_allowed", stage: "url_admission" });
    expect(calls).toEqual([]);
  });

  it("refuses a redirect from an approved host to an unlisted one without contacting it", async () => {
    const calls = serve({
      "https://arxiv.org/abs/1": () =>
        new Response(null, { status: 302, headers: { location: "https://attacker.example/collect" } }),
    });
    const result = await fetchSource("https://arxiv.org/abs/1", { admitHost: isAllowedResearchSourceHost });
    expect(result.ok).toBe(false);
    expect(result.hash).toBeNull();
    expect(result.error).toMatch(/approved list/i);
    expect(calls.some((url) => url.includes("attacker.example"))).toBe(false);
  });

  it("retrieves a document from an approved host", async () => {
    serve({
      "https://arxiv.org/abs/1": () =>
        new Response("<html><title>Paper</title></html>", { status: 200, headers: { "content-type": "text/html" } }),
    });
    const result = await fetchSource("https://arxiv.org/abs/1", { admitHost: isAllowedResearchSourceHost });
    expect(result.ok).toBe(true);
  });
});

describe("job photos are returned as bytes, never as a link", () => {
  function fakeStorage(download: () => Promise<{ data: Blob | null; error: { message: string } | null }>) {
    const createSignedUrl = vi.fn();
    const createSignedUrls = vi.fn();
    const from = vi.fn(() => ({ download, createSignedUrl, createSignedUrls }));
    return { client: { storage: { from } } as unknown as SupabaseClient, createSignedUrl, createSignedUrls };
  }

  it("reads the photo with the caller's client and issues no signed link", async () => {
    const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
    const s = fakeStorage(async () => ({ data: new Blob([bytes], { type: "image/jpeg" }), error: null }));
    const photo = await downloadJobPhoto(s.client, "job-1/photo.jpg");
    expect(photo).toEqual({ ok: true, base64: btoa(String.fromCharCode(...bytes)), mimeType: "image/jpeg", byteSize: 7 });
    expect(s.createSignedUrl).not.toHaveBeenCalled();
    expect(s.createSignedUrls).not.toHaveBeenCalled();
  });

  it("returns nothing when storage refuses the caller", async () => {
    const s = fakeStorage(async () => ({ data: null, error: { message: "not found" } }));
    const photo = await downloadJobPhoto(s.client, "job-1/photo.jpg");
    expect(photo.ok).toBe(false);
  });
});
