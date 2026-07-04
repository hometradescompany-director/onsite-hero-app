// HTC Hub — universal section header.
// Consistent typography for every module: uppercase eyebrow + optional
// live indicator + action link.
import { type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { LivePulse } from "./LivePulse";
import { cn } from "@/lib/utils";

interface Props {
  eyebrow?: string;
  title: string;
  action?: { to: string; label: string };
  live?: boolean;
  right?: ReactNode;
  className?: string;
}

export function SectionHeader({ eyebrow, title, action, live, right, className }: Props) {
  return (
    <div className={cn("flex items-end justify-between gap-3 px-1 mb-2.5", className)}>
      <div className="min-w-0">
        {eyebrow && (
          <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground/80 font-medium">
            {eyebrow}
          </p>
        )}
        <div className="flex items-center gap-2">
          <h2 className="text-[15px] font-semibold tracking-tight truncate">{title}</h2>
          {live && <LivePulse />}
        </div>
      </div>
      {right}
      {action && (
        <Link to={action.to} className="text-[11px] font-semibold text-primary inline-flex items-center gap-0.5 shrink-0">
          {action.label} <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      )}
    </div>
  );
}
