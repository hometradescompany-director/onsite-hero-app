import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import {
  humourLabels,
  intensityLabels,
  useBanterSettings,
  type BanterSettings,
} from "@/modules/companions/banter/banter-settings";
import {
  contentLevelBiteCeiling,
  contentLevelDescriptions,
  contentLevelLabels,
  topicDescriptions,
  topicLabels,
  topicOrder,
  type ContentLevel,
} from "@/modules/companions/banter/content-filter";
import { personas } from "@/modules/companions/registry/personas";
import type { VignetteBite } from "@/modules/companions/banter/vignettes";

/**
 * Controls for how loud, how cruel, and whose the gallery's banter is.
 */
export function BanterControls() {
  const { settings, update, contentLevel, setContentLevel } = useBanterSettings();

  const toggleTopic = (topic: string, on: boolean) =>
    update({
      blockedTopics: on
        ? settings.blockedTopics.filter((t) => t !== topic)
        : Array.from(new Set([...settings.blockedTopics, topic])),
    });

  const toggle = (slug: string, on: boolean) =>
    update({
      allowed: on
        ? Array.from(new Set([...settings.allowed, slug]))
        : settings.allowed.filter((s) => s !== slug),
    });

  return (
    <Popover>
      <PopoverTrigger className="text-[12px] italic text-muted-foreground underline-offset-4 hover:text-primary hover:underline">
        Quiet the hall
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="max-h-[80vh] w-80 overflow-y-auto rounded-2xl border-border/60"
      >
        <p className="text-[10px] uppercase tracking-[0.25em] text-primary/80">Banter</p>

        <div className="mt-5 space-y-2">
          <div className="flex items-baseline justify-between">
            <span className="text-[13px] text-foreground/90">Intensity</span>
            <span className="text-[11px] italic text-muted-foreground">
              {intensityLabels[settings.intensity]}
            </span>
          </div>
          <Slider
            value={[settings.intensity]}
            min={0}
            max={3}
            step={1}
            aria-label="Banter intensity"
            onValueChange={([v]) => update({ intensity: (v ?? 0) as BanterSettings["intensity"] })}
          />
        </div>

        <div className="mt-6 space-y-2">
          <div className="flex items-baseline justify-between">
            <span className="text-[13px] text-foreground/90">Humour</span>
            <span className="text-[11px] italic text-muted-foreground">
              {humourLabels[settings.humour]}
            </span>
          </div>
          <Slider
            value={[settings.humour]}
            min={1}
            max={3}
            step={1}
            aria-label="Humour level"
            onValueChange={([v]) => update({ humour: (v ?? 1) as VignetteBite })}
          />
        </div>

        <div className="mt-6">
          <p className="text-[13px] text-foreground/90">Content level</p>
          <div className="mt-3 grid grid-cols-3 gap-1.5">
            {(["gentle", "standard", "unfiltered"] as const).map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => setContentLevel(level)}
                aria-pressed={contentLevel === level}
                className={`rounded-lg border px-2 py-1.5 text-[10px] uppercase tracking-[0.14em] transition-colors ${
                  contentLevel === level
                    ? "border-primary/70 bg-primary/15 text-primary"
                    : "border-border/60 text-muted-foreground hover:border-primary/50 hover:text-foreground/90"
                }`}
              >
                {contentLevelLabels[level]}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[11px] italic leading-snug text-muted-foreground">
            {contentLevel === "custom"
              ? contentLevelDescriptions.custom
              : `${contentLevelDescriptions[contentLevel]} Humour capped at ${
                  contentLevelBiteCeiling[contentLevel as Exclude<ContentLevel, "custom">]
                }.`}
          </p>
        </div>

        <div className="mt-6">
          <p className="text-[13px] text-foreground/90">Permitted subjects</p>
          <ul className="mt-3 space-y-2.5">
            {topicOrder.map((topic) => (
              <li key={topic} className="flex items-start justify-between gap-3">
                <span className="text-[13px] text-muted-foreground">
                  {topicLabels[topic]}
                  <span className="block text-[11px] italic text-muted-foreground/70">
                    {topicDescriptions[topic]}
                  </span>
                </span>
                <Switch
                  className="mt-0.5"
                  checked={!settings.blockedTopics.includes(topic)}
                  aria-label={`Allow jokes about ${topicLabels[topic].toLowerCase()}`}
                  onCheckedChange={(on) => toggleTopic(topic, on)}
                />
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-6">
          <p className="text-[13px] text-foreground/90">Who may joke</p>
          <ul className="mt-3 max-h-56 space-y-2 overflow-y-auto pr-1">
            {personas.map((persona) => (
              <li key={persona.slug} className="flex items-center justify-between gap-3">
                <span className="text-[13px] italic text-muted-foreground">{persona.name}</span>
                <Switch
                  checked={settings.allowed.includes(persona.slug)}
                  aria-label={`Let ${persona.name} join the banter`}
                  onCheckedChange={(on) => toggle(persona.slug, on)}
                />
              </li>
            ))}
          </ul>
        </div>
      </PopoverContent>
    </Popover>
  );
}
