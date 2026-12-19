import { useState } from "react";
import { HtcCard } from "@/components/htc";
import { Button } from "@/components/ui/button";
import { inspectHeroRelease } from "@/modules/software/hero-release.functions";

export function HeroReleaseEvidence() {
  const [receipt, setReceipt] = useState<Awaited<ReturnType<typeof inspectHeroRelease>>>();
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  async function inspect() {
    setReceipt(undefined);
    setStatus("loading");
    try {
      setReceipt(await inspectHeroRelease());
      setStatus("idle");
    } catch {
      setStatus("error");
    }
  }
  return <HtcCard variant="quiet" className="space-y-2 p-3">
    <h2 className="text-sm font-semibold">Hero release evidence</h2>
    <Button onClick={inspect} disabled={status === "loading"}>Inspect historical merge #6</Button>
    {status === "error" && <p role="alert">Release evidence is unavailable for this session.</p>}
    {receipt && <div className="space-y-1 break-all text-xs" aria-live="polite">
      <p>Author {receipt.author} ? Merged by {receipt.merger}</p>
      <p>Merged revision <code>{receipt.mergedRevision}</code></p>
      <p>Observed editor revision <code>{receipt.editorRevision ?? "unknown"}</code></p>
      <p>Production HTTP {receipt.httpStatus ?? "unknown"} at {receipt.observedAt}. Served revision {receipt.servedRevision ?? "unknown"}.</p>
      <p>{receipt.jobCount} CI job observations. Evidence SHA-256 <code>{receipt.digest}</code></p>
      <p>Inspection log ID <code>{receipt.inspectionId}</code></p>
      <a href={receipt.source} className="underline">Read the observations and source links</a>
      <p><a className="underline" href="https://github.com/hometradescompany-director/onsite-hero-app/actions/workflows/federation-promotion-intake.yml">Inspect later release Witness runs</a></p>
    </div>}
  </HtcCard>;
}
