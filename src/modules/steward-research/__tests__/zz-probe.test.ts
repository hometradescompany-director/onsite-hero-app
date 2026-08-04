import { describe, it, expect, vi } from "vitest";
import { fetchSource } from "@/modules/steward-research/lib/fetch-adapter.server";
it("probe", async () => {
  vi.stubGlobal("fetch", (input: any) => {
    const url = String(input);
    if (url.startsWith("https://dns.google/resolve")) return Promise.resolve(new Response("{}", { status: 200 }));
    if (url === "https://hostile.example/a") return Promise.resolve(new Response("r", { status: 302, headers: { location: "https://LOCALHOST./admin" } }));
    return Promise.resolve(new Response("x", { status: 200, headers: { "content-type": "text/html" } }));
  });
  const r = await fetchSource("https://hostile.example/a", {});
  console.log(JSON.stringify({ refused: (r as any).refused, diag: (r as any).diagnostics, hops: (r as any).hops }, null, 1));
});
