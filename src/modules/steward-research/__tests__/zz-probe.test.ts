import { describe, it, expect, vi } from "vitest";
import { fetchSource } from "@/modules/steward-research/lib/fetch-adapter.server";

describe("probe", () => {
  it("loop", async () => {
    const reads: string[] = [];
    vi.stubGlobal("fetch", (input: string) => {
      const url = String(input);
      if (url.startsWith("https://dns.google")) return Promise.resolve(new Response("x", { status: 404 }));
      const res = new Response("<html>r</html>", { status: 301, headers: { location: url, "content-type": "text/html" } });
      const stream = res.body!;
      const gr = stream.getReader.bind(stream);
      Object.defineProperty(stream, "getReader", { configurable: true, value: (...a: unknown[]) => { reads.push(url + " getReader"); console.log(new Error("getReader").stack); return (gr as any)(...a); } });
      const c = stream.cancel.bind(stream);
      Object.defineProperty(stream, "cancel", { configurable: true, value: (...a: unknown[]) => { reads.push(url + " cancel"); return (c as any)(...a); } });
      return Promise.resolve(res);
    });
    const r = await fetchSource("https://origin.example/0");
    console.log(r.error, reads);
    expect(true).toBe(true);
  });
});
