// Decorative ambient layer nested behind the Atlas spatial stage's SVG.
// aria-hidden, non-interactive, subordinate in opacity. Static when the user
// prefers reduced motion.
import { useEffect, useRef } from "react";
import { drawMotionFrame } from "@/atlas/home/motion-field";

export function AtlasMotionField({ reducedMotion }: { reducedMotion: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let t = 0;
    let raf = 0;
    const fit = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w > 0 && h > 0 && (canvas.width !== w || canvas.height !== h)) {
        canvas.width = w;
        canvas.height = h;
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, w, h);
      }
    };
    const frame = () => {
      t = drawMotionFrame(ctx, canvas.width, canvas.height, t);
      raf = window.requestAnimationFrame(frame);
    };
    fit();
    let ro: ResizeObserver | undefined;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(fit);
      ro.observe(canvas);
    }
    if (reducedMotion) {
      // One still frame, no animation loop.
      drawMotionFrame(ctx, canvas.width, canvas.height, t);
    } else {
      raf = window.requestAnimationFrame(frame);
    }
    return () => {
      window.cancelAnimationFrame(raf);
      ro?.disconnect();
    };
  }, [reducedMotion]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      data-testid="atlas-motion-field"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
    />
  );
}
