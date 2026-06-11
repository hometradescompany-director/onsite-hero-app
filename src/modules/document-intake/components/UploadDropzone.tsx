import { useRef, useState } from "react";
import { Upload, FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/features/auth/AuthProvider";
import { useServerFn } from "@tanstack/react-start";
import { uploadFile, createUploadRecord } from "../lib/db";
import { extractDocument } from "../lib/extract.functions";

// Supports single-file review flow AND bulk historical import: drop or pick
// multiple quotes / invoices / receipts and the dropzone uploads + extracts
// each one in sequence. After a bulk run we drop the user back at the intake
// list so they can review the queue rather than only the first document.
export function UploadDropzone() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string>("");
  const [done, setDone] = useState(0);
  const [total, setTotal] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const extract = useServerFn(extractDocument);

  const handleFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const list = Array.from(files);
    setBusy(true);
    setTotal(list.length);
    setDone(0);

    let lastId: string | null = null;
    let failed = 0;

    for (let i = 0; i < list.length; i++) {
      const file = list[i];
      try {
        if (file.size > 20 * 1024 * 1024) throw new Error(`${file.name}: file too large (20MB max)`);
        setProgress(`Uploading ${file.name}…`);
        const path = await uploadFile(file, user?.id ?? null);
        const row = await createUploadRecord({
          storagePath: path,
          filename: file.name,
          mimeType: file.type || "application/octet-stream",
          sizeBytes: file.size,
          uploadedBy: user?.id ?? null,
        });
        setProgress(`Extracting ${file.name}…`);
        const result = await extract({ data: { documentId: row.id } });
        if (!result.ok) throw new Error(result.error);
        lastId = row.id;
      } catch (e: any) {
        failed++;
        toast.error(e.message ?? `Failed: ${file.name}`);
      } finally {
        setDone((d) => d + 1);
      }
    }

    setBusy(false);
    setProgress("");
    setTotal(0);

    if (list.length === 1 && lastId) {
      nav({ to: "/more/document-intake/$id", params: { id: lastId } as any });
    } else {
      toast.success(`Imported ${list.length - failed} of ${list.length} documents — review queue below`);
      // Refresh the list view.
      nav({ to: "/more/document-intake" });
    }
  };

  const label = busy
    ? (total > 1 ? `${done}/${total} · ${progress || "Working…"}` : progress || "Working…")
    : "Drop quotes, invoices, receipts or reports";

  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => { e.preventDefault(); handleFiles(e.dataTransfer.files); }}
      className="border-2 border-dashed border-border rounded-2xl p-8 text-center bg-[var(--surface)] hover:border-primary transition-colors"
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        className="hidden"
        accept="image/*,application/pdf"
        onChange={(e) => handleFiles(e.target.files)}
      />
      <div className="grid place-items-center h-14 w-14 mx-auto rounded-2xl gradient-primary text-primary-foreground shadow-glow mb-4">
        {busy ? <Loader2 className="h-6 w-6 animate-spin" /> : <Upload className="h-6 w-6" />}
      </div>
      <p className="font-semibold">{label}</p>
      <p className="text-xs text-muted-foreground mt-1">
        Single file or bulk historical import · PDF or image · auto-extracted & matched
      </p>
      <button
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold disabled:opacity-50"
      >
        <FileText className="h-4 w-4" /> Choose files
      </button>
    </div>
  );
}
