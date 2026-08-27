import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { createSyntheticAdapter, DEMO_PROFILES } from "../adapters/synthetic-console";
import { runEyes, type EyesProjection } from "../engine";

/**
 * V0 runs entirely client-side over synthetic adapters. Nothing is persisted
 * and no source system is contacted — see ../DOCTRINE.md ("Storage").
 *
 * `now` is frozen per mount so the double-down reading is stable while the
 * panel is open; re-opening re-reads the clock.
 */
export function useEyesProjection(trigger: "unsolicited" | "requested" = "unsolicited") {
  const now = useMemo(() => new Date().toISOString(), []);
  const window = useMemo(
    () => ({
      from: new Date(Date.parse(now) - 60 * 24 * 3600_000).toISOString(),
      to: now,
    }),
    [now],
  );

  return useQuery<EyesProjection>({
    queryKey: ["eyes", "projection", trigger, now],
    queryFn: () =>
      runEyes({
        adapters: DEMO_PROFILES.map(createSyntheticAdapter),
        window,
        now,
        trigger,
      }),
    staleTime: 5 * 60_000,
  });
}
