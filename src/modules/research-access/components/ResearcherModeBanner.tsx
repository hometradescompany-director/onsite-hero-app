import { Eye } from "lucide-react";
import { useAuth } from "@/features/auth/AuthProvider";

/** Persistent "Researcher Mode · Read Only" marker. Renders for researchers only. */
export function ResearcherModeBanner() {
  const { isResearcher, isStaff } = useAuth();
  if (!isResearcher || isStaff) return null;
  return (
    <div className="sticky top-0 z-50 w-full border-b border-primary/30 bg-primary/10 backdrop-blur-xl">
      <div className="max-w-md mx-auto px-3 py-1.5 flex items-center justify-center gap-1.5">
        <Eye className="h-3.5 w-3.5 text-primary" />
        <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">
          Researcher Mode · Read Only
        </span>
      </div>
    </div>
  );
}
