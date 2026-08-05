import { useCallback, useEffect, useState } from "react";

import {
  contentLevelBiteCeiling,
  contentLevelBlocked,
  levelForBlocked,
  type ContentLevel,
} from "@/modules/companions/banter/content-filter";
import { personas } from "@/modules/companions/registry/personas";
import type { VignetteBite } from "@/modules/companions/banter/vignettes";

export type BanterSettings = {
  /** 0 = silent, 1 = rare, 2 = normal, 3 = lively */
  intensity: 0 | 1 | 2 | 3;
  /** Highest bite allowed: 1 dry, 2 teasing, 3 full roast */
  humour: VignetteBite;
  /** Persona slugs allowed to appear in banter. */
  allowed: string[];
  /** Subject matter opted out of. See VignetteTopic. */
  blockedTopics: string[];
};

const STORAGE_KEY = "atlas.companions.banter";
const EVENT = "atlas-companions-banter";

export const defaultBanterSettings: BanterSettings = {
  intensity: 2,
  humour: 2,
  allowed: personas.map((p) => p.slug),
  blockedTopics: [...contentLevelBlocked.standard],
};

export const intensityLabels = ["Silent", "Rare", "Measured", "Lively"] as const;
export const humourLabels: Record<VignetteBite, string> = {
  1: "Dry wit",
  2: "Teasing",
  3: "Full roast",
};

/** Pacing in ms for a single vignette line, and the gap between vignettes. */
export function pacing(intensity: BanterSettings["intensity"]) {
  switch (intensity) {
    case 1:
      return { line: 5200, gap: 26000 };
    case 3:
      return { line: 3400, gap: 3000 };
    default:
      return { line: 4200, gap: 9000 };
  }
}

function read(): BanterSettings {
  if (typeof window === "undefined") return defaultBanterSettings;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultBanterSettings;
    const parsed = JSON.parse(raw) as Partial<BanterSettings>;
    return {
      intensity: (parsed.intensity ?? defaultBanterSettings.intensity) as BanterSettings["intensity"],
      humour: (parsed.humour ?? defaultBanterSettings.humour) as VignetteBite,
      allowed: Array.isArray(parsed.allowed) ? parsed.allowed : defaultBanterSettings.allowed,
      blockedTopics: Array.isArray(parsed.blockedTopics)
        ? parsed.blockedTopics
        : defaultBanterSettings.blockedTopics,
    };
  } catch {
    return defaultBanterSettings;
  }
}

export function useBanterSettings() {
  const [settings, setSettings] = useState<BanterSettings>(defaultBanterSettings);

  useEffect(() => {
    setSettings(read());
    const sync = () => setSettings(read());
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const update = useCallback((patch: Partial<BanterSettings>) => {
    const next = { ...read(), ...patch };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(EVENT));
    setSettings(next);
  }, []);

  /**
   * Applying a named content level sets the blocked subjects and pulls the
   * humour slider down to that level's ceiling if it sits above it.
   */
  const setContentLevel = useCallback(
    (level: Exclude<ContentLevel, "custom">) => {
      const current = read();
      const ceiling = contentLevelBiteCeiling[level];
      update({
        blockedTopics: [...contentLevelBlocked[level]],
        humour: (current.humour > ceiling ? ceiling : current.humour) as VignetteBite,
      });
    },
    [update],
  );

  const contentLevel = levelForBlocked(settings.blockedTopics);

  return { settings, update, contentLevel, setContentLevel };
}
