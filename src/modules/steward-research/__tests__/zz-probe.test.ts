import { describe, it, vi, expect } from "vitest";
import { fetchSource } from "@/modules/steward-research/lib/fetch-adapter.server";

describe("probe2", () => {
  it("loop with full probe", async () => {
    const reads: string[] = [];
    const make = (url: string, init: ResponseInit, body: string) => {
      const res = new Response(body, init);
      for (const m of ["text", "json", "arrayBuffer", "blob", "formData"] as const) {
        const o = (res as any)[m].bind(res);
        Object.defineProperty(res, m, { configurable: true, value: (...a: unknown[]) => { reads.push(`${url} ${m}`); console.log(new Error(m).stack); return o(...a); } });
      }
      const st = res.body;
      if (st) {
        const gr = st.getReader.bind(st);
        Object.defineProperty(st, "getReader", { configurable: true, value: (...a: unknown[]) => { reads.push(`${url} getReader`); console.log(new Error("getReader").stack); return (gr as any)(...a); } });
      }
      return res;
    };
    vi.stubGlobal("fetch", (input: string) => {
      const url = String(input);
      if (url.startsWith("https://dns.google")) return Promise.resolve(new Response(JSON.stringify({ Answer: [{ type: 1, data: "93.184.216.34" }] }), { status: 200 }));
      return Promise.resolve(make(url, { status: 301, headers: { location: url, "content-type": "text/html" } }, "<html>r</html>"));
    });
    const r = await fetchSource("https://origin.example/0");
    console.log("ERR", r.error, "READS", reads);
    expect(true).toBe(true);
  });
});
