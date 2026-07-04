// HTC Hub — LivePulse: animated status dot + label.
// Used anywhere a stream/subscription/entity is "alive".
import { cn } from "@/lib/utils";

interface Props {
  label?: string;
  tone?: "primary" | "success" | "warning" | "info";
  className?: string;
}

const tones = {
  primary: "bg-primary",
  success: "bg-success",
  warning: "bg-warning",
  info: "bg-info",
} as const;

export function LivePulse({ label = "Live", tone = "primary", className }: Props) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] font-semibold text-muted-foreground", className)}>
      <span className={cn("h-1.5 w-1.5 rounded-full pulse-dot", tones[tone])} />
      {label}
    </span>
  );
}
