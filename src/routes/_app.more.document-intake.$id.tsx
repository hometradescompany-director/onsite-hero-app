import { pageHead } from "@/lib/site";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { ReviewPanel } from "@/modules/document-intake/components/ReviewPanel";
import { getIntakeDoc } from "@/modules/document-intake";
import type { DocumentUploadRow } from "@/modules/document-intake";

export const Route = createFileRoute("/_app/more/document-intake/$id")({
  head: () => pageHead("Document review", "Review one uploaded document's extracted details before they are saved."),
  component: ReviewRoute,
  notFoundComponent: () => <div className="p-6 text-center text-muted-foreground">Document not found.</div>,
  errorComponent: ({ error }) => <div className="p-6 text-center text-destructive">{(error as Error).message}</div>,
});

function ReviewRoute() {
  const { id } = Route.useParams();
  const [doc, setDoc] = useState<DocumentUploadRow | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getIntakeDoc(id).then((d) => { setDoc(d); setLoading(false); });
  }, [id]);

  if (loading) return <div className="p-6 text-center text-muted-foreground">Loading…</div>;
  if (!doc) { throw notFound(); }

  return (
    <div>
      <PageHeader title="Review extracted data" subtitle={doc.original_filename ?? "Document"} back="/more/document-intake" />
      <div className="px-4 pt-4">
        <ReviewPanel doc={doc} />
      </div>
    </div>
  );
}
