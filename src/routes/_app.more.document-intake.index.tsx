import { pageHead } from "@/lib/site";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { UploadDropzone } from "@/modules/document-intake/components/UploadDropzone";
import { listIntakeDocs } from "@/modules/document-intake";
import type { DocumentUploadRow } from "@/modules/document-intake";
import { FileText, Clock, CheckCircle2, AlertTriangle } from "lucide-react";

export const Route = createFileRoute("/_app/more/document-intake/")({
  head: () => pageHead("Document intake", "Upload documents and track their extraction and review status."), component: IntakePage });

const STATUS_META: Record<string, { icon: any; tone: string; label: string }> = {
  pending: { icon: Clock, tone: "text-muted-foreground", label: "Pending" },
  extracting: { icon: Clock, tone: "text-[var(--info)]", label: "Extracting" },
  review: { icon: AlertTriangle, tone: "text-[var(--warning)]", label: "Needs review" },
  committed: { icon: CheckCircle2, tone: "text-[var(--success)]", label: "Imported" },
  failed: { icon: AlertTriangle, tone: "text-destructive", label: "Failed" },
  ignored: { icon: FileText, tone: "text-muted-foreground", label: "Ignored" },
};

function IntakePage() {
  const [docs, setDocs] = useState<DocumentUploadRow[]>([]);
  useEffect(() => { listIntakeDocs().then(setDocs).catch(() => {}); }, []);

  return (
    <div>
      <PageHeader title="Document Intake" subtitle="Drop quotes, invoices & receipts — auto-extract & route" back="/more" />
      <div className="px-4 pt-4 space-y-4">
        <UploadDropzone />

        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground mb-2">Recent uploads</p>
          {docs.length === 0 && <p className="text-sm text-muted-foreground">No uploads yet.</p>}
          <div className="space-y-2">
            {docs.map((d) => {
              const meta = STATUS_META[d.status] ?? STATUS_META.pending;
              const Icon = meta.icon;
              return (
                <Link
                  key={d.id}
                  to="/more/document-intake/$id"
                  params={{ id: d.id } as any}
                  className="flex items-center gap-3 surface rounded-xl p-3 border border-border"
                >
                  <Icon className={`h-4 w-4 ${meta.tone}`} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{d.original_filename ?? d.doc_number ?? "Document"}</p>
                    <p className="text-xs text-muted-foreground">
                      {meta.label}{d.vendor_name ? ` · ${d.vendor_name}` : ""}{d.total_amount ? ` · $${d.total_amount}` : ""}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
