// Universal command palette (Ctrl/Cmd+K). Mounted globally by AppShell.
// Registers all top-level HTC Hub destinations; extend as new modules ship.

import * as React from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Home, Hammer, Users, FileText, Package, Layers, GitBranch, Activity,
  Boxes, Building2, TrendingUp, Radio, BookOpen, MessageSquare,
} from "lucide-react";

interface Entry {
  label: string;
  hint?: string;
  to: string;
  /** Search params for the destination, when the entry opens something on arrival. */
  search?: Record<string, string>;
  icon: React.ComponentType<{ className?: string }>;
  group: string;
}

const ENTRIES: Entry[] = [
  { label: "Today", to: "/dashboard", icon: Home, group: "Workbench" },
  { label: "Jobs", to: "/jobs", icon: Hammer, group: "Workbench" },
  { label: "Customers", to: "/customers", icon: Users, group: "Workbench" },
  { label: "Quotes", to: "/quotes", icon: FileText, group: "Workbench" },

  { label: "Materials", hint: "Library · virtualized", to: "/more/materials", icon: Package, group: "Libraries" },
  { label: "Smart Templates", to: "/more/library", icon: BookOpen, group: "Libraries" },
  { label: "Task Library", to: "/more/task-library", icon: Layers, group: "Libraries" },
  { label: "Template Library", to: "/more/template-library", icon: Layers, group: "Libraries" },
  { label: "Services", to: "/more/services", icon: Boxes, group: "Libraries" },

  { label: "Properties", to: "/more/properties", icon: Building2, group: "Property OS" },

  { label: "Cost Review", to: "/more/cost-review", icon: TrendingUp, group: "Intelligence" },
  { label: "Knowledge Graph", to: "/more/knowledge-graph", icon: GitBranch, group: "Intelligence" },
  { label: "System Events", to: "/more/system-events", icon: Activity, group: "Intelligence" },
  { label: "Intelligence", to: "/more/intelligence", icon: Radio, group: "Intelligence" },
  { label: "System Map", to: "/more/system-map", icon: GitBranch, group: "Intelligence" },

  // "Companions" is kept in the search value so the historical name still finds the successor.
  { label: "Holons", hint: "formerly Companions · occupational identities", to: "/atlas/holons", icon: Users, group: "Intelligence" },
  { label: "Talk to Alice", hint: "Holons · chat with Alice · no delegated authority", to: "/atlas/holons", search: { chat: "alice" }, icon: MessageSquare, group: "Intelligence" },

  { label: "Communications", to: "/more/communications", icon: MessageSquare, group: "Comms" },
  { label: "Messages", to: "/more/messages", icon: MessageSquare, group: "Comms" },
];

export function CommandPalette() {
  const [open, setOpen] = React.useState(false);
  const navigate = useNavigate();

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const grouped = React.useMemo(() => {
    const m = new Map<string, Entry[]>();
    for (const e of ENTRIES) {
      const arr = m.get(e.group) ?? [];
      arr.push(e);
      m.set(e.group, arr);
    }
    return Array.from(m.entries());
  }, []);

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput placeholder="Jump to anything… (⌘K)" />
      <CommandList>
        <CommandEmpty>No matches.</CommandEmpty>
        {grouped.map(([group, entries]) => (
          <CommandGroup key={group} heading={group}>
            {entries.map((e) => {
              const Icon = e.icon;
              return (
                <CommandItem
                  key={`${e.to}:${e.label}`}
                  value={`${e.label} ${e.hint ?? ""} ${e.group}`}
                  onSelect={() => {
                    setOpen(false);
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    navigate({ to: e.to as any, ...(e.search ? { search: e.search as any } : {}) });
                  }}
                >
                  <Icon className="h-4 w-4" />
                  <span>{e.label}</span>
                  {e.hint && <span className="ml-auto text-[10px] text-muted-foreground">{e.hint}</span>}
                </CommandItem>
              );
            })}
          </CommandGroup>
        ))}
      </CommandList>
    </CommandDialog>
  );
}
