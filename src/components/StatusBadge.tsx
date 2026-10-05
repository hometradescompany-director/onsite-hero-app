type Tone = "default" | "success" | "warning" | "info" | "destructive" | "muted";

const toneClass: Record<Tone, string> = {
  default: "bg-primary/15 text-primary border-primary/30",
  success: "bg-success/15 text-success border-success/30",
  warning: "bg-warning/15 text-warning border-warning/30",
  info: "bg-info/15 text-info border-info/30",
  destructive: "bg-destructive/15 text-destructive border-destructive/30",
  muted: "bg-muted text-muted-foreground border-border",
};

export interface StatusBadgeProps {
  children: React.ReactNode;
  tone?: Tone;
}

export function StatusBadge({ children, tone = "default" }: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${toneClass[tone]}`}
    >
      {children}
    </span>
  );
}

export const toneForJob = (s: string): Tone =>
  s === "Completed" || s === "Invoiced"
    ? "success"
    : s === "In progress"
    ? "info"
    : s === "On hold"
    ? "warning"
    : "muted";

export const toneForLead = (s: string): Tone =>
  s === "Won" ? "success" : s === "Lost" ? "destructive" : s === "Quoted" ? "info" : s === "Contacted" ? "warning" : "muted";
