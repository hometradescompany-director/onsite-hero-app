import { useEffect, useMemo, useRef, useState } from "react";

import { useAuth } from "@/features/auth/AuthProvider";
import { pacing, useBanterSettings } from "@/modules/companions/banter/banter-settings";
import { allowedByTopics } from "@/modules/companions/banter/content-filter";
import { buildFactVignettes, type MemoryFact } from "@/modules/companions/banter/fact-vignettes";
import { getGalleryMemory } from "@/modules/companions/memory/memory.functions";
import { personaBySlug } from "@/modules/companions/registry/personas";
import { pickSummonVignette } from "@/modules/companions/banter/summon-vignettes";
import { vignettes, type Vignette } from "@/modules/companions/banter/vignettes";

/**
 * The gallery talking amongst itself. Scripted, no model calls —
 * but seasoned with whatever Mnemosyne has written down about you.
 * When a companion is summoned, the hall reacts to that companion first.
 */
export function GalleryBanter({ summonedSlug }: { summonedSlug?: string | null }) {
  const { settings } = useBanterSettings();
  const { user } = useAuth();
  const [facts, setFacts] = useState<MemoryFact[]>([]);
  const [cursor, setCursor] = useState(0);
  const [summonBit, setSummonBit] = useState<Vignette | undefined>(undefined);
  const [lineIndex, setLineIndex] = useState(-1);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    if (!user) {
      setFacts([]);
      return;
    }
    let cancelled = false;
    void getGalleryMemory()
      .then((memory) => {
        if (!cancelled) setFacts(memory?.facts ?? []);
      })
      .catch(() => {
        if (!cancelled) setFacts([]);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const pool = useMemo(() => {
    const personal = buildFactVignettes(facts);
    const classic = vignettes;
    // Alternate personal and classic so the hall stays funny but stays relevant.
    const woven: Vignette[] = [];
    for (let i = 0; i < Math.max(personal.length, classic.length); i += 1) {
      if (personal[i]) woven.push(personal[i]!);
      if (classic[i]) woven.push(classic[i]!);
    }
    return woven.filter(
      (v) =>
        v.bite <= settings.humour &&
        allowedByTopics(v, settings.blockedTopics) &&
        v.lines.every((l) => settings.allowed.includes(l.speaker)),
    );
  }, [facts, settings.humour, settings.allowed, settings.blockedTopics]);

  // A summon interrupts the ambient chatter with something aimed at that portrait.
  useEffect(() => {
    if (!summonedSlug || settings.intensity === 0) {
      setSummonBit(undefined);
      return;
    }
    setSummonBit(
      pickSummonVignette(summonedSlug, settings.humour, settings.allowed, settings.blockedTopics),
    );
  }, [summonedSlug, settings.intensity, settings.humour, settings.allowed, settings.blockedTopics]);

  const ambient = pool.length ? pool[cursor % pool.length]! : undefined;
  const vignette = summonBit ?? ambient;
  const silent = settings.intensity === 0 || !vignette;

  useEffect(() => {
    setLineIndex(-1);
    const clear = () => {
      timers.current.forEach((t) => window.clearTimeout(t));
      timers.current = [];
    };
    clear();
    if (silent || !vignette) return clear;

    const targeted = vignette === summonBit;
    const { line, gap } = pacing(settings.intensity);
    const lead = targeted ? 350 : 1200;
    vignette.lines.forEach((_, i) => {
      timers.current.push(window.setTimeout(() => setLineIndex(i), lead + i * line));
    });
    timers.current.push(
      window.setTimeout(
        () => {
          setLineIndex(-1);
          timers.current.push(
            window.setTimeout(() => {
              if (targeted) setSummonBit(undefined);
              else setCursor((c) => c + 1);
            }, gap),
          );
        },
        lead + vignette.lines.length * line,
      ),
    );

    return clear;
  }, [vignette, summonBit, silent, settings.intensity]);

  const line = !silent && lineIndex >= 0 ? vignette?.lines[lineIndex] : undefined;
  const speaker = useMemo(() => (line ? personaBySlug[line.speaker] : undefined), [line]);

  if (!line || !speaker || !vignette) return null;

  return (
    <div
      className={`pointer-events-none fixed inset-x-0 bottom-24 flex justify-center px-4 md:bottom-6 ${
        summonBit ? "z-[60]" : "z-40"
      }`}
    >
      <figure
        key={`${vignette.id}-${lineIndex}`}
        className="flex max-w-xl animate-in fade-in slide-in-from-bottom-2 items-center gap-3 rounded-2xl border border-border/60 glass px-4 py-3 shadow-2xl duration-500"
      >
        <img
          src={speaker.portrait}
          alt=""
          width={640}
          height={800}
          loading="lazy"
          className="h-11 w-9 shrink-0 rounded-lg object-cover ring-1 ring-border/60"
        />
        <figcaption className="text-left">
          <span className="block text-[10px] uppercase tracking-[0.2em] text-primary/80">
            {speaker.name}
          </span>
          <span className="block text-[13px] italic leading-snug text-foreground/90">
            {line.text}
          </span>
        </figcaption>
      </figure>
    </div>
  );
}
