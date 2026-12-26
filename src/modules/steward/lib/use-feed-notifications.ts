import { useEffect, useRef, useState, type RefObject } from "react";
import { useQueryClient, type QueryKey } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  createFeedRefreshController,
  reconcileFeedQuery,
  stewardFeedTelemetry,
  stewardFeedTopic,
  STEWARD_REFRESH_EVENT,
} from "./feed-notifications";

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
  const visibleRef = useRef(false);
  const awaitingFocusRead = useRef(false);
  useEffect(() => {
    stewardFeedTelemetry.reset();
    return () => stewardFeedTelemetry.reset();
  }, [userId]);
  useEffect(() => client.getQueryCache().subscribe((event) => {
    if (event.type !== "updated" || event.action.type !== "fetch") return;
    if (JSON.stringify(event.query.queryKey) !== JSON.stringify(queryKey)) return;
    if (document.visibilityState !== "visible") stewardFeedTelemetry.recordBackgroundRead();
    if (awaitingFocusRead.current && document.visibilityState === "visible") {
      awaitingFocusRead.current = false;
      stewardFeedTelemetry.recordRefresh("focus");
    }
  }), [client, queryKey]);
  useEffect(() => {
    let intersects = false;
    const update = () => {
      const isVis = intersects && document.visibilityState === "visible";
      if (document.visibilityState !== "visible") awaitingFocusRead.current = true;
      visibleRef.current = isVis;
      setVisible(isVis);
    };
    const observer = new IntersectionObserver(([entry]) => {
      intersects = entry?.isIntersecting ?? false;
      update();
    });
    if (element.current) observer.observe(element.current);
    document.addEventListener("visibilitychange", update);
    update();
    return () => {
      visibleRef.current = false;
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, [element]);

  useEffect(() => {
    if (!enabled || !userId || !accessToken) {
      stewardFeedTelemetry.setStatus("idle");
      return;
    }
    if (!visible) {
      stewardFeedTelemetry.setStatus("paused");
      return;
    }
    let stopped = false;
    let channel: ReturnType<typeof supabase.channel> | undefined;
    stewardFeedTelemetry.setStatus("connecting");
    const controller = createFeedRefreshController({
      isVisible: () => !stopped && visibleRef.current && document.visibilityState === "visible",
      refresh: () => {
        void reconcileFeedQuery(client, queryKey, () => !stopped && visibleRef.current && document.visibilityState === "visible");
      },
      onNotification: (coalesced) => stewardFeedTelemetry.recordNotification(coalesced),
      onRefresh: (reason) => stewardFeedTelemetry.recordRefresh(reason),
      onStatusChange: (status, isRecovery) => {
        if (status === "connected") stewardFeedTelemetry.recordJoin(isRecovery);
        else stewardFeedTelemetry.setStatus(status);
      },
    });
    // Authenticate before joining; no additional authority or data read path.
    void supabase.realtime.setAuth(accessToken).then(() => {
      if (stopped) return;
      channel = supabase.channel(stewardFeedTopic(userId), { config: { private: true } })
        .on("broadcast", { event: STEWARD_REFRESH_EVENT }, controller.notify)
        .subscribe(controller.status);
    }).catch(() => {
      if (stopped) return;
      stewardFeedTelemetry.setStatus("error");
      /* Quiet degradation; initial/focus/reconnect query remains. */
    });
    return () => {
      stopped = true;
      controller.dispose();
      stewardFeedTelemetry.setStatus("paused");
      if (channel) void supabase.removeChannel(channel).then(() => {
        // The SDK otherwise keeps an empty socket alive during its idle grace.
        // Never disconnect a sibling feature's active channel.
        if (supabase.getChannels().length === 0) void supabase.realtime.disconnect();
      });
    };
  }, [client, userId, accessToken, enabled, visible, queryKey]);
}