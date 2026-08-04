// Steward Research — one metric contract across every refusal pathway.
//
// Each refusal pathway (URL admission, DNS, redirect resolution, redirect
// admission, caller abort, transport failure) previously proved its counter
// behaviour in isolation. This suite runs them all through the same shared
// harness, so a pathway cannot quietly acquire weaker accounting than its
// siblings: whatever the reason, the wire freezes once and stops counting.
import { describe, it, expect, afterEach } from "vitest";

import { MAX_REDIRECTS } from "@/modules/steward-research/lib/fetch-adapter.server";
import type { RefusalCode, RefusalStage } from "@/modules/steward-research/lib/fetch-adapter-errors";
import {
  assertMetricInvariants,
  chain,
  okResponse,
  redirectResponse,
  resetMetricHarness,
  runRefusalPathway,
  serve,
  splitAtFreeze,
  type PathwayOutcome,
} from "./helpers/metric-invariants";

afterEach(() => {
  resetMetricHarness();
});

/** A named refusal pathway, expressed only as "how to provoke it". */
interface Pathway {
  name: string;
  code: RefusalCode;
  stage?: RefusalStage;
  refused?: boolean;
  /** Admission refusals throw before the operation body runs. */
  throws?: boolean;
  run: () => Promise<PathwayOutcome>;
}

const privateDoh = () =>
  new Response(JSON.stringify({ Answer: [{ type: 1, data: "10.0.0.5" }] }), { status: 200 });

const PATHWAYS: Pathway[] = [
  {
    name: "invalid URL",
    code: "invalid_url",
    stage: "url_admission",
    throws: true,
    run: () => {
      serve({});
      return runRefusalPathway("not a url at all");
    },
  },
  {
    name: "unsupported scheme",
    code: "unsupported_scheme",
    stage: "url_admission",
    throws: true,
    run: () => {
      serve({});
      return runRefusalPathway("ftp://files.example/report.pdf");
    },
  },
  {
    name: "private host literal",
    code: "private_host",
    stage: "url_admission",
    throws: true,
    run: () => {
      serve({});
      return runRefusalPathway("https://127.0.0.1/secrets");
    },
  },
  {
    name: "DNS resolves to a private address",
    code: "dns_private_address",
    run: () => {
      serve({ "https://rebind.example/x": () => okResponse() }, { doh: privateDoh });
      return runRefusalPathway("https://rebind.example/x");
    },
  },
  {
    name: "redirect without a location header",
    code: "redirect_no_location",
    run: () => {
      serve({ "https://a.example/one": () => new Response(null, { status: 302 }) });
      return runRefusalPathway("https://a.example/one");
    },
  },
  {
    name: "redirect to an unsupported scheme",
    code: "unsupported_scheme",
    run: () => {
      serve({ "https://a.example/one": () => redirectResponse("ftp://a.example/two") });
      return runRefusalPathway("https://a.example/one");
    },
  },
  {
    name: "redirect downgrade to http",
    code: "redirect_downgrade",
    run: () => {
      serve({ "https://a.example/one": () => redirectResponse("http://a.example/two") });
      return runRefusalPathway("https://a.example/one");
    },
  },
  {
    name: "redirect loop",
    code: "redirect_loop",
    stage: "redirect_admission",
    run: () => {
      serve({
        "https://a.example/one": () => redirectResponse("https://a.example/two"),
        "https://a.example/two": () => redirectResponse("https://a.example/one"),
      });
      return runRefusalPathway("https://a.example/one");
    },
  },
  {
    name: "redirect limit exceeded",
    code: "redirect_limit",
    stage: "redirect_admission",
    run: () => {
      const { urls, routes } = chain(MAX_REDIRECTS + 3, okResponse, "limit");
      serve(routes);
      return runRefusalPathway(urls[0]!);
    },
  },
  {
    name: "redirect into a private address (rebinding mid-chain)",
    code: "dns_private_address",
    run: () => {
      let call = 0;
      serve(
        {
          "https://public.example/one": () => redirectResponse("https://rebound.example/two"),
          "https://rebound.example/two": () => okResponse(),
        },
        {
          doh: () => {
            // The origin resolves public; the redirect target does not.
            call += 1;
            return call === 1
              ? new Response(JSON.stringify({}), { status: 200 })
              : privateDoh();
          },
        },
      );
      return runRefusalPathway("https://public.example/one");
    },
  },
  {
    name: "caller aborts before the first dial",
    code: "caller_aborted",
    stage: "transport",
    run: () => {
      serve({ "https://slow.example/x": () => okResponse() });
      const controller = new AbortController();
      controller.abort();
      return runRefusalPathway("https://slow.example/x", { signal: controller.signal });
    },
  },
  {
    name: "caller aborts mid-chain",
    code: "caller_aborted",
    stage: "transport",
    run: () => {
      const controller = new AbortController();
      const { urls, routes } = chain(4, okResponse, "midabort");
      serve(routes, {
        onDial: (index) => {
          if (index === 1) controller.abort();
        },
      });
      return runRefusalPathway(urls[0]!, { signal: controller.signal });
    },
  },
  {
    name: "transport failure",
    code: "transport_error",
    refused: false,
    run: () => {
      serve({
        "https://broken.example/x": () => {
          throw new Error("socket hang up");
        },
      });
      return runRefusalPathway("https://broken.example/x");
    },
  },
];

describe("shared metric invariants: every refusal pathway obeys one contract", () => {
  for (const pathway of PATHWAYS) {
    it(`freezes counters on refusal — ${pathway.name}`, async () => {
      const outcome = await pathway.run();
      assertMetricInvariants(outcome, {
        code: pathway.code,
        stage: pathway.stage,
        throws: pathway.throws,
        refused: pathway.refused,
      });
    });
  }

  it("records at most one freeze per pathway", async () => {
    for (const pathway of PATHWAYS) {
      const outcome = await pathway.run();
      expect(splitAtFreeze(outcome.entries).freezes.length).toBeLessThanOrEqual(1);
      resetMetricHarness();
    }
  });

  it("never advances counters after the freeze, on any pathway", async () => {
    for (const pathway of PATHWAYS) {
      const outcome = await pathway.run();
      const { freeze, after } = splitAtFreeze(outcome.entries);
      if (freeze) {
        for (const entry of after) {
          expect(entry.snapshot.seq).toBe(freeze.snapshot.seq);
          expect(entry.snapshot.bytes).toBe(freeze.snapshot.bytes);
          expect(entry.snapshot.frames).toBe(freeze.snapshot.frames);
          expect(entry.snapshot.dials).toBe(freeze.snapshot.dials);
        }
      }
      resetMetricHarness();
    }
  });

  it("keeps a clean retrieval's latch open with counters that did advance", async () => {
    serve({ "https://clean.example/x": () => okResponse() });
    const outcome = await runRefusalPathway("https://clean.example/x");
    expect(outcome.result?.ok).toBe(true);
    expect(outcome.snapshot.state).toBe("open");
    expect(outcome.snapshot.dials).toBeGreaterThan(0);
    expect(outcome.snapshot.violations).toEqual([]);
  });
});
