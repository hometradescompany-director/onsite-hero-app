// Atlas — continuity spine rail.
// Renders an industry's spine as a horizontal flow of stages. The spine is a
// Projection of Event + Time + Relationship — never a new primitive.
import { ChevronRight } from "lucide-react";
import { HtcCard } from "@/components/htc";
import { cn } from "@/lib/utils";
import type { SpineStage } from "@/atlas";

export function SpineRail({
  spine,
  activeId,
  onSelect,
  className,
}: {
  spine: SpineStage[];
  activeId?: string | null;
  onSelect?: (id: string) => void;
  className?: string;
}) {
  return (
    <div className={cn("-mx-4 px-4 overflow-x-auto no-scrollbar", className)}>
      <div className="flex items-stretch gap-1.5 min-w-max pb-1">
        {spine.map((stage, i) => {
          const active = activeId === stage.id;
          return (
            <div key={stage.id} className="flex items-center gap-1.5">
              <button
                onClick={() => onSelect?.(stage.id)}
                className={cn(
                  "text-left rounded-xl border px-2.5 py-2 transition-all w-[132px]",
                  active
                    ? "border-primary/40 bg-primary/10 shadow-glow"
                    : "border-border/60 glass hover:border-primary/25",
                )}
              >
                <p className="text-[9px] font-mono text-muted-foreground">
                  {String(i + 1).padStart(2, "0")}
                </p>
                <p className="text-[12.5px] font-semibold leading-tight truncate">{stage.name}</p>
                <p className="text-[9.5px] text-muted-foreground leading-snug line-clamp-2 mt-0.5">
                  {stage.owns}
                </p>
              </button>
              {i < spine.length - 1 && (
                <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/50 shrink-0" />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function SpineStageDetail({ stage }: { stage: SpineStage }) {
  return (
    <HtcCard variant="glass" className="p-4">
      <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Stage owns</p>
      <p className="text-[13px] font-medium mt-1">{stage.owns}</p>
      <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground mt-3 mb-1.5">
        Emits
      </p>
      <div className="flex flex-wrap gap-1.5">
        {stage.emits.map((e) => (
          <span
            key={e}
            className="num text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-muted/50 border border-border/60 text-muted-foreground"
          >
            {e}
          </span>
        ))}
      </div>
    </HtcCard>
  );
}
