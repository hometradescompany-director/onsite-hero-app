import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import {
  ATLAS_HOME_QUERY_POLICY,
  ATLAS_HOME_REVALIDATE_MS,
  atlasHomeQueryKey,
  forgetOtherAtlasHomes,
  visibleAtlasHome,
} from "../home-query";

// Synthetic accounts only; nothing here touches a real user or role.
const STAFF = "synthetic-staff";
const RESEARCHER = "synthetic-researcher";

describe("Atlas overview browser cache", () => {
  it("keeps each account's projection under its own key", () => {
    const client = new QueryClient();
    client.setQueryData(atlasHomeQueryKey(STAFF), { owner: STAFF });
    expect(client.getQueryData(atlasHomeQueryKey(RESEARCHER))).toBeUndefined();
    expect(atlasHomeQueryKey(STAFF)).not.toEqual(atlasHomeQueryKey(RESEARCHER));
  });
  it("drops the previous account's projection on an identity change, keeping only the current one", () => {
    const client = new QueryClient();
    client.setQueryData(atlasHomeQueryKey(STAFF), { owner: STAFF });
    client.setQueryData(atlasHomeQueryKey(RESEARCHER), { owner: RESEARCHER });
    client.setQueryData(["unrelated"], 1);
    forgetOtherAtlasHomes(client, RESEARCHER);
    expect(client.getQueryData(atlasHomeQueryKey(STAFF))).toBeUndefined();
    expect(client.getQueryData(atlasHomeQueryKey(RESEARCHER))).toEqual({ owner: RESEARCHER });
    expect(client.getQueryData(["unrelated"])).toBe(1);
  });
  it("drops every projection on sign-out", () => {
    const client = new QueryClient();
    client.setQueryData(atlasHomeQueryKey(STAFF), { owner: STAFF });
    forgetOtherAtlasHomes(client, undefined);
    expect(client.getQueryCache().findAll({ queryKey: ["atlas-home"] })).toHaveLength(0);
  });
  it("cancels the previous account's read in flight", async () => {
    const client = new QueryClient();
    let aborted = false;
    const pending = client
      .fetchQuery({
        queryKey: atlasHomeQueryKey(STAFF),
        queryFn: ({ signal }) =>
          new Promise((_, reject) => signal.addEventListener("abort", () => { aborted = true; reject(new Error("aborted")); })),
        retry: false,
      })
      .catch(() => "cancelled");
    forgetOtherAtlasHomes(client, RESEARCHER);
    await expect(pending).resolves.toBe("cancelled");
    expect(aborted).toBe(true);
    expect(client.getQueryData(atlasHomeQueryKey(STAFF))).toBeUndefined();
  });
  it("hides data the cache still holds once the server refuses", () => {
    const stale = { owner: STAFF };
    expect(visibleAtlasHome(STAFF, { isError: false, data: stale })).toBe(stale);
    expect(visibleAtlasHome(STAFF, { isError: true, data: stale })).toBeNull();
    expect(visibleAtlasHome(undefined, { isError: false, data: stale })).toBeNull();
    expect(visibleAtlasHome(STAFF, { isError: false, data: undefined })).toBeNull();
  });
  it("revalidates on a bounded interval while visible and never from a hidden tab", () => {
    expect(ATLAS_HOME_QUERY_POLICY.refetchInterval).toBe(ATLAS_HOME_REVALIDATE_MS);
    expect(ATLAS_HOME_REVALIDATE_MS).toBeGreaterThanOrEqual(15_000);
    expect(ATLAS_HOME_REVALIDATE_MS).toBeLessThanOrEqual(5 * 60_000);
    expect(ATLAS_HOME_QUERY_POLICY.refetchIntervalInBackground).toBe(false);
    expect(ATLAS_HOME_QUERY_POLICY.gcTime).toBe(0);
    expect(ATLAS_HOME_QUERY_POLICY.retry).toBe(false);
    expect(ATLAS_HOME_QUERY_POLICY.refetchOnWindowFocus).toBe("always");
  });
});
