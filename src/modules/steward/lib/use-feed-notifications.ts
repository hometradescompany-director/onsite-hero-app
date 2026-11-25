import { useEffect, useState, type RefObject } from "react";
import { useQueryClient, type QueryKey } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { createFeedRefreshController, stewardFeedTopic, STEWARD_REFRESH_EVENT } from "./feed-notifications";

interface FeedNotificationOptions {
  userId: string | undefined;
  accessToken: string | undefined;
  enabled: boolean;
  queryKey: QueryKey;
  element: RefObject<HTMLElement | null>;
}

/** Pilot only: disconnect off-screen/hidden feeds, including their socket heartbeat. */
export function useFeedNotifications({ userId, accessToken, enabled, queryKey, element }: FeedNotificationOptions) {
  const client = useQueryClient();
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    let intersects = true;
    const update = () => setVisible(intersects && document.visibilityState === "visible");
    const observer = new IntersectionObserver(([entry]) => {
      intersects = entry?.isIntersecting ?? false;
      update();
    });
    if (element.current) observer.observe(element.current);
    document.addEventListener("visibilitychange", update);
    update();
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, [element]);

  useEffect(() => {
    if (!enabled || !visible || !userId || !accessToken) return;
    let stopped = false;
    let channel: ReturnType<typeof supabase.channel> | undefined;
    const controller = createFeedRefreshController({
      isVisible: () => !stopped && document.visibilityState === "visible",
      isStale: () => {
        const state = client.getQueryState(queryKey);
        return state?.fetchStatus !== "fetching" && Date.now() - (state?.dataUpdatedAt ?? 0) > 10_000;
      },
      refresh: () => { void client.invalidateQueries({ queryKey, exact: true }); },
    });
    // Authenticate before joining; no additional authority or data read path.
    void supabase.realtime.setAuth(accessToken).then(() => {
      if (stopped) return;
      channel = supabase.channel(stewardFeedTopic(userId), { config: { private: true } })
        .on("broadcast", { event: STEWARD_REFRESH_EVENT }, controller.notify)
        .subscribe(controller.status);
    }).catch(() => { /* Quiet degradation; initial/focus/reconnect query remains. */ });
    return () => {
      stopped = true;
      controller.dispose();
      if (channel) void supabase.removeChannel(channel).then(() => {
        // The SDK otherwise keeps an empty socket alive during its idle grace.
        // Never disconnect a sibling feature's active channel.
        if (supabase.getChannels().length === 0) void supabase.realtime.disconnect();
      });
    };
  }, [client, userId, accessToken, enabled, visible, queryKey]);
}