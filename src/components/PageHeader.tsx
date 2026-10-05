import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";

export type PageHeaderProps = {
  title: string;
  subtitle?: string;
  back?: string;
  right?: ReactNode;
};

export function PageHeader({ title, subtitle, back, right }: PageHeaderProps) {
  return (
    <header className="safe-top sticky top-0 z-30 bg-background/85 backdrop-blur-xl border-b border-border">
      <div className="px-4 pt-3 pb-3 flex items-center gap-3">
        {back ? (
          <Link
            to={back}
            className="grid place-items-center h-9 w-9 -ml-1.5 rounded-full hover:bg-accent text-muted-foreground"
            aria-label="Back"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
        ) : null}
        <div className="flex-1 min-w-0">
          <h1 className="text-[22px] font-semibold leading-tight truncate">{title}</h1>
          {subtitle ? <p className="text-xs text-muted-foreground truncate">{subtitle}</p> : null}
        </div>
        {right}
      </div>
    </header>
  );
}
