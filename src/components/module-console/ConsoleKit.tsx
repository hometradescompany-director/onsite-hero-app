// Small shared pieces for module consoles that run a pure evaluator in the
// browser. Presentation only: nothing here stores, fetches or grants anything.
import type { ReactNode } from "react";
import { CheckCircle2, CircleSlash, Info } from "lucide-react";
import { cn } from "@/lib/utils";

export function Panel({
  title,
  hint,
  children,
  className,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-2xl border border-border/60 glass p-4 space-y-3 min-w-0", className)}>
      <header>
        <h2 className="text-[13px] font-semibold tracking-tight">{title}</h2>
        {hint && <p className="text-[11px] text-muted-foreground leading-snug mt-0.5">{hint}</p>}
      </header>
      {children}
    </section>
  );
}

export function Chip({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "min-h-9 rounded-full border px-3 text-[11.5px] font-medium transition focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary/60",
        on
          ? "border-primary/50 bg-primary/15 text-foreground"
          : "border-border/60 text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

export function Verdict({
  ok,
  title,
  children,
  testId,
}: {
  ok: boolean;
  title: string;
  children?: ReactNode;
  testId?: string;
}) {
  const Icon = ok ? CheckCircle2 : CircleSlash;
  return (
    <div
      role="status"
      data-testid={testId}
      data-ok={ok ? "true" : "false"}
      className={cn(
        "rounded-xl border p-3 space-y-1.5",
        ok ? "border-success/40 bg-success/10" : "border-warning/40 bg-warning/10",
      )}
    >
      <p className="flex items-center gap-2 text-[12.5px] font-semibold">
        <Icon className={cn("h-4 w-4 shrink-0", ok ? "text-success" : "text-warning")} />
        {title}
      </p>
      {children && <div className="text-[11.5px] text-muted-foreground leading-snug">{children}</div>}
    </div>
  );
}

/** States plainly what the screen is and is not. */
export function Boundary({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-xl border border-info/30 bg-info/10 p-3 text-[11.5px] leading-snug text-muted-foreground">
      <Info className="h-4 w-4 shrink-0 text-info mt-0.5" />
      <span>{children}</span>
    </p>
  );
}

export function TagList({ items, tone = "muted" }: { items: readonly string[]; tone?: "muted" | "ok" | "stop" }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {items.map((i) => (
        <li
          key={i}
          className={cn(
            "rounded-md border px-2 py-1 text-[11px]",
            tone === "ok" && "border-success/30 bg-success/10",
            tone === "stop" && "border-warning/30 bg-warning/10",
            tone === "muted" && "border-border/60 text-muted-foreground",
          )}
        >
          {i}
        </li>
      ))}
    </ul>
  );
}

export const words = (s: string) => s.replace(/_/g, " ");

export function consoleHead(title: string, description: string) {
  return {
    meta: [
      { title: `${title} — Atlas` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} — Atlas` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  };
}
