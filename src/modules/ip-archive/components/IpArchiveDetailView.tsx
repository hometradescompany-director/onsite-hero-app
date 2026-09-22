import { useState } from "react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { ArrowLeft, Lightbulb, Wrench, Building2, Users, Crown, Tag, Calendar, FileText, Copy, Check, Box, FlaskConical, Bookmark, ArrowRightCircle } from "lucide-react";
import type { IpArchiveItem, IpCategory } from "../types";
import { StatusBadge } from "@/components/StatusBadge";

const categoryIcon: Record<IpCategory, LucideIcon> = {
  "Tool & Product Invention": Wrench,
  "Business Systems": Building2,
  "Brand Expansion": Crown,
  "Client Experience": Users,
};

const statusTone = (s: string) =>
  s === "Future Product"
    ? "success"
    : s === "Worth Prototyping"
    ? "warning"
    : s === "Needs Research"
    ? "info"
    : "muted";

const priorityTone = (p: string) =>
  p === "Company-Changing" ? "warning" : p === "High" ? "info" : "muted";

export function IpArchiveDetailView({
  item,
  onBack,
}: {
  item: IpArchiveItem;
  onBack: () => void;
}) {
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const Icon = categoryIcon[item.category] ?? Lightbulb;

  const handleCopy = (field: string, text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1500);
    });
  };

  const isCompanyChanging = item.priority === "Company-Changing";

  return (
    <div className="min-h-full bg-background">
      {/* Header */}
      <header className="safe-top sticky top-0 z-30 bg-background/85 backdrop-blur-xl border-b border-border">
        <div className="px-4 pt-3 pb-3 flex items-center gap-3">
          <button
            onClick={onBack}
            className="grid place-items-center h-9 w-9 -ml-1.5 rounded-full hover:bg-accent text-muted-foreground"
            aria-label="Back"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="text-[18px] font-semibold leading-tight truncate">{item.title}</h1>
          </div>
        </div>
      </header>

      <div className="px-4 py-5 space-y-5 max-w-3xl mx-auto">
        {/* Hero card */}
        <div
          className={`rounded-2xl border border-border p-5 bg-card shadow-card ${
            isCompanyChanging ? "ring-1 ring-primary/20" : ""
          }`}
        >
          <div className="flex items-center gap-3 mb-3">
            <div
              className={`grid place-items-center h-11 w-11 rounded-xl ${
                isCompanyChanging
                  ? "gradient-primary text-primary-foreground shadow-glow"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              <Icon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{item.category}</p>
              <div className="flex items-center gap-2 mt-0.5">
                <StatusBadge tone={statusTone(item.status)}>{item.status}</StatusBadge>
                <StatusBadge tone={priorityTone(item.priority)}>{item.priority}</StatusBadge>
              </div>
            </div>
          </div>

          <p className="text-sm leading-relaxed text-foreground/90">{item.summary}</p>

          {item.tags.length > 0 && (
            <div className="flex items-center gap-1.5 mt-3 flex-wrap">
              <Tag className="h-3.5 w-3.5 text-muted-foreground" />
              {item.tags.map((t) => (
                <span
                  key={t}
                  className="text-[11px] text-muted-foreground bg-muted px-2 py-0.5 rounded-md"
                >
                  {t}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Description */}
        <Section title="Full Description" icon={FileText}>
          <p className="text-sm leading-relaxed text-foreground/80">{item.description}</p>
        </Section>

        {/* Problem Solved */}
        <Section title="Problem Solved" icon={Lightbulb}>
          <p className="text-sm leading-relaxed text-foreground/80">{item.problemSolved}</p>
        </Section>

        {/* Commercial Value */}
        <Section title="Commercial Value" icon={Bookmark}>
          <p className="text-sm leading-relaxed text-foreground/80">{item.commercialValue}</p>
        </Section>

        {/* Required Resources */}
        <Section title="Required Resources" icon={Box}>
          <p className="text-sm leading-relaxed text-foreground/80">{item.requiredResources}</p>
        </Section>

        {/* Related Services */}
        {item.relatedServices.length > 0 && (
          <Section title="Related Trade Areas" icon={FlaskConical}>
            <div className="flex flex-wrap gap-2">
              {item.relatedServices.map((s) => (
                <span
                  key={s}
                  className="text-xs px-2.5 py-1 rounded-lg bg-secondary text-secondary-foreground border border-border"
                >
                  {s}
                </span>
              ))}
            </div>
          </Section>
        )}

        {/* Review date */}
        <div className="flex items-center gap-2 rounded-xl border border-border bg-muted/30 p-3">
          <Calendar className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm text-muted-foreground">
            Scheduled review: <strong className="text-foreground">{item.reviewDate}</strong>
          </span>
        </div>

        {/* Notes */}
        {item.notes && (
          <Section title="Internal Notes" icon={FileText}>
            <p className="text-sm leading-relaxed text-foreground/70 italic">{item.notes}</p>
          </Section>
        )}

        {/* Action buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <ActionButton label="Convert to Project" icon={ArrowRightCircle} />
          <ActionButton label="Convert to Product" icon={Box} />
          <ActionButton label="Convert to SOP" icon={FileText} />
        </div>

        {/* Copy text */}
        <div className="pt-4 pb-8">
          <button
            onClick={() => handleCopy("full", `${item.title}\n\n${item.summary}\n\n${item.description}`)}
            className="flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            {copiedField === "full" ? (
              <Check className="h-3.5 w-3.5 text-success" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copiedField === "full" ? "Copied!" : "Copy full pitch"}
          </button>
        </div>
      </div>
    </div>
  );
}

function Section({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-card">
      <div className="flex items-center gap-2 mb-3">
        <Icon className="h-4 w-4 text-muted-foreground" />
        <h3 className="text-sm font-semibold">{title}</h3>
      </div>
      {children}
    </div>
  );
}

function ActionButton({ label, icon: Icon }: { label: string; icon: LucideIcon }) {
  return (
    <button className="flex items-center justify-center gap-2 rounded-xl border border-border bg-background hover:bg-muted transition-colors py-3 text-sm font-medium text-muted-foreground">
      <Icon className="h-4 w-4" />
      {label}
      <span className="text-[10px] bg-muted-foreground/10 px-1.5 py-0.5 rounded">Soon</span>
    </button>
  );
}
