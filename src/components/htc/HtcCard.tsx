// HTC Hub — universal card primitive.
// Every entity page and dashboard tile composes from this.
// Variants control the visual register (glass, elevated, quiet).
import { forwardRef, type HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Variant = "glass" | "elevated" | "quiet" | "flat";

const variants: Record<Variant, string> = {
  glass: "glass rounded-2xl shadow-card",
  elevated: "surface-elevated rounded-2xl border border-border shadow-elev",
  quiet: "surface rounded-2xl border border-border shadow-card",
  flat: "rounded-2xl border border-border",
};

interface Props extends HTMLAttributes<HTMLDivElement> {
  variant?: Variant;
  interactive?: boolean;
  breathing?: boolean;
}

export const HtcCard = forwardRef<HTMLDivElement, Props>(function HtcCard(
  { className, variant = "quiet", interactive, breathing, children, ...rest }, ref,
) {
  return (
    <div
      ref={ref}
      className={cn(
        variants[variant],
        "transition-all duration-300",
        interactive && "hover:-translate-y-0.5 hover:shadow-glow active:scale-[0.995]",
        breathing && "animate-breathe",
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
});
