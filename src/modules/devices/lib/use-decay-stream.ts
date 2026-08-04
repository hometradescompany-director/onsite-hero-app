// Devices — live decay transition stream.
//
// Subscribes to inserts on the event spine and reports the moment a
// `device.stale` / `device.silent` transition lands, so review surfaces can
// refresh without polling. Read-only: no storage, no emission.
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { DECAY_EVENT_NAMES } from "./decay-audit";

const DECAY_NAMES = new Set<string>(DECAY_EVENT_NAMES);

export interface DecayStreamState {
  /** Realtime channel connected and receiving. */
  live: boolean;
  /** ISO timestamp of the most recent decay event seen on the wire. */
  lastEventAt: string | null;
}

/**
 * Calls `onDecayEvent` whenever a decay transition is inserted on the spine.
 * The channel is torn down on unmount; the callback is held in a ref so a
 * changing handler identity never re-subscribes.
 */
export function useDecayStream(onDecayEvent: () => void): DecayStreamState {
  const handler = useRef(onDecayEvent);
  handler.current = onDecayEvent;

  const [live, setLive] = useState(false);
  const [lastEventAt, setLastEventAt] = useState<string | null>(null);

  useEffect(() => {
    const channel = supabase
      .channel("devices.decay-audit.stream")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "system_events" },
        (payload) => {
          const row = payload.new as { name?: string; occurred_at?: string } | null;
          if (!row?.name || !DECAY_NAMES.has(row.name)) return;
          setLastEventAt(row.occurred_at ?? new Date().toISOString());
          handler.current();
        },
      )
      .subscribe((status) => {
        setLive(status === "SUBSCRIBED");
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  return { live, lastEventAt };
}
