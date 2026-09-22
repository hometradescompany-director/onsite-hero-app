import type { LucideIcon } from "lucide-react";
import { Lightbulb, Wrench, Building2, Users, Crown, Clock, Tag } from "lucide-react";
import type { IpArchiveItem, IpCategory, IpPriority } from "../types";

const categoryIcon: Record<IpCategory, LucideIcon> = {
  "Tool & Product Invention": Wrench,
  "Business Systems": Building2,
  "Brand Expansion": Crown,
  "Client Experience": Users,
};

const priorityStyles: Record<IpPriority, string> = {
  Low: "border-l-muted-foreground/40",
  Medium: "border-l-info",
  High: "border-l-warning",
  "Company-Changing": "border-l-primary ring-1 ring-primary/30 shadow-glow",
};

const priorityBadge: Record<IpPriority, string> = {
  Low: "bg-muted text-muted-foreground",
  Medium: "bg-info/15 text-info",
  High: "bg-warning/15 text-warning",
  "Company-Changing": "bg-primary/15 text-primary border border-primary/30",
};

const statusBadge: Record<string, string> = {
  "Raw Idea": "bg-muted text-muted-foreground",
  "Needs Research": "bg-info/15 text-info",
  "Worth Prototyping": "bg-warning/15 text-warning",
  "Future Product": "bg-success/15 text-success",
  Archived: "bg-muted text-muted-foreground line-through opacity-60",
};

export function IpArchiveCard({
  item,
  onClick,
}: {
  item: IpArchiveItem;
  onClick?: () => void;
}) {
  const Icon = categoryIcon[item.category] ?? Lightbulb;
  const isCompanyChanging = item.priority === "Company-Changing";

  return (
    <button
      onClick={onClick}
      className={`w-full text-left rounded-2xl border border-border bg-card p-5 transition hover:scale-[1.01] hover:bg-surface-elevated shadow-card border-l-[3px] ${priorityStyles[item.priority]}`}
    >
      <div className="flex items-start gap-3">
        <div
          className={`grid place-items-center h-10 w-10 rounded-xl shrink-0 ${
            isCompanyChanging
              ? "gradient-primary text-primary-foreground"
              : "bg-muted text-muted-foreground"
          }`}
        >
          <Icon className="h-5 w-5" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-semibold text-[15px] leading-snug truncate">{item.title}</h3>
            {isCompanyChanging && (
              <Crown className="h-4 w-4 text-primary shrink-0" />
            )}
          </div>
          <p className="text-xs text-muted-foreground line-clamp-2 mt-1">{item.summary}</p>

          <div className="flex items-center gap-2 mt-3 flex-wrap">
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${priorityBadge[item.priority]}`}
            >
              {item.priority}
            </span>
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${statusBadge[item.status] ?? "bg-muted text-muted-foreground"}`}
            >
              {item.status}
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
              <Clock className="h-3 w-3" />
              {formatReviewDate(item.reviewDate)}
            </span>
          </div>

          {item.tags.length > 0 && (
            <div className="flex items-center gap-1.5 mt-2 flex-wrap">
              <Tag className="h-3 w-3 text-muted-foreground" />
              {item.tags.slice(0, 3).map((t) => (
                <span
                  key={t}
                  className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded-md"
                >
                  {t}
                </span>
              ))}
              {item.tags.length > 3 && (
                <span className="text-[10px] text-muted-foreground">+{item.tags.length - 3}</span>
              )}
            </div>
          )}
        </div>
      </div>
    </button>
  );
}

function formatReviewDate(dateStr: string) {
  const d = new Date(dateStr);
  const now = new Date();
  const diffY = d.getFullYear() - now.getFullYear();
  if (diffY > 0) return `Review in ${diffY}yr`;
  const diffM = d.getMonth() - now.getMonth() + diffY * 12;
  if (diffM > 0) return `Review in ${diffM}mo`;
  return "Review soon";
}
