import { useState } from "react";
import type { LucideIcon } from "lucide-react";
import { Shield, Lightbulb, Clock, Crown } from "lucide-react";
import { useIpArchive } from "../hooks/use-ip-archive";
import { IpArchiveCard } from "./IpArchiveCard";
import { IpArchiveDetailView } from "./IpArchiveDetailView";
import { IpArchiveFilterBar } from "./IpArchiveFilterBar";
import { PageHeader } from "@/components/PageHeader";

export function IpArchiveDashboard() {
  const {
    filtered,
    companyChanging,
    reviewQueue,
    query,
    setQuery,
    selectedCategories,
    setSelectedCategories,
    selectedStatuses,
    setSelectedStatuses,
    selectedPriorities,
    setSelectedPriorities,
    reviewHorizon,
    setReviewHorizon,
  } = useIpArchive();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"all" | "company-changing" | "review-queue">("all");

  const selectedItem = selectedId ? filtered.find((i) => i.id === selectedId) ?? null : null;

  if (selectedItem) {
    return <IpArchiveDetailView item={selectedItem} onBack={() => setSelectedId(null)} />;
  }

  const displayItems =
    activeTab === "company-changing"
      ? companyChanging
      : activeTab === "review-queue"
      ? reviewQueue
      : filtered;

  const toggleInArray = <T,>(arr: T[], val: T, setter: (v: T[]) => void) => {
    if (arr.includes(val)) {
      setter(arr.filter((v) => v !== val));
    } else {
      setter([...arr, val]);
    }
  };

  return (
    <div>
      <PageHeader title="Future Systems & IP Archive" subtitle="Strategic vault for company assets" />

      {/* Intro panel */}
      <div className="px-4 pt-4">
        <div className="rounded-2xl border border-border bg-card p-4 shadow-card">
          <div className="flex items-start gap-3">
            <div className="grid place-items-center h-10 w-10 rounded-xl bg-primary/10 text-primary shrink-0">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-medium">Innovation Vault</p>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                This archive stores future systems, inventions, product ideas, process improvements,
                and strategic IP for Home Trades Co. Not every idea needs to be built today — but no
                valuable idea should be lost.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="px-4 pt-4">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <TabButton
            active={activeTab === "all"}
            onClick={() => setActiveTab("all")}
            icon={Lightbulb}
            label={`All (${filtered.length})`}
          />
          <TabButton
            active={activeTab === "company-changing"}
            onClick={() => setActiveTab("company-changing")}
            icon={Crown}
            label={`Company-Changing (${companyChanging.length})`}
            highlight
          />
          <TabButton
            active={activeTab === "review-queue"}
            onClick={() => setActiveTab("review-queue")}
            icon={Clock}
            label={`Review Queue (${reviewQueue.length})`}
          />
        </div>
      </div>

      {/* Filters */}
      <div className="px-4 pt-3">
        <IpArchiveFilterBar
          query={query}
          onQueryChange={setQuery}
          selectedCategories={selectedCategories}
          onCategoryToggle={(c) => toggleInArray(selectedCategories, c, setSelectedCategories)}
          selectedStatuses={selectedStatuses}
          onStatusToggle={(s) => toggleInArray(selectedStatuses, s, setSelectedStatuses)}
          selectedPriorities={selectedPriorities}
          onPriorityToggle={(p) => toggleInArray(selectedPriorities, p, setSelectedPriorities)}
          reviewHorizon={reviewHorizon}
          onReviewHorizonChange={setReviewHorizon}
        />
      </div>

      {/* Results */}
      <div className="px-4 pt-4 pb-8 space-y-3">
        {displayItems.length === 0 ? (
          <div className="text-center py-12">
            <Lightbulb className="h-10 w-10 text-muted-foreground/40 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">No ideas match your filters.</p>
            <button
              onClick={() => {
                setQuery("");
                setSelectedCategories([]);
                setSelectedStatuses([]);
                setSelectedPriorities([]);
                setReviewHorizon("all");
              }}
              className="text-xs text-primary mt-2 underline"
            >
              Clear filters
            </button>
          </div>
        ) : (
          displayItems.map((item) => (
            <IpArchiveCard key={item.id} item={item} onClick={() => setSelectedId(item.id)} />
          ))
        )}
      </div>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  icon: Icon,
  label,
  highlight,
}: {
  active: boolean;
  onClick: () => void;
  icon: LucideIcon;
  label: string;
  highlight?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-colors border ${
        active
          ? highlight
            ? "bg-primary/10 text-primary border-primary/30"
            : "bg-secondary text-secondary-foreground border-secondary"
          : "bg-background text-muted-foreground border-border hover:bg-muted"
      }`}
    >
      <Icon className="h-3.5 w-3.5" />
      {label}
    </button>
  );
}
