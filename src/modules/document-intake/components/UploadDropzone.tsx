import { useRef, useState } from "react";
import { Upload, FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/features/auth/AuthProvider";
import { useServerFn } from "@tanstack/react-start";
import { uploadFile, createUploadRecord } from "../lib/db";
import { extractDocument } from "../lib/extract.functions";

export function UploadDropzone() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string>("");
  const inputRef = useRef<HTMLInputElement>(null);
  const extract = useServerFn(extractDocument);

  const handleFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      const file = files[0];
      if (file.size > 20 * 1024 * 1024) throw new Error("File too large (20MB max)");
      setProgress("Uploading…");
      const path = await uploadFile(file, user?.id ?? null);
      const row = await createUploadRecord({
        storagePath: path,
        filename: file.name,
        mimeType: file.type || "application/octet-stream",
        sizeBytes: file.size,
        uploadedBy: user?.id ?? null,
      });
      setProgress("Extracting with AI…");
      const result = await extract({ data: { documentId: row.id } });
      if (!result.ok) throw new Error(result.error);
      toast.success("Extraction complete — review below");
      nav({ to: "/more/document-intake/$id", params: { id: row.id } as any });
    } catch (e: any) {
      toast.error(e.message ?? "Upload failed");
    } finally {
      setBusy(false);
      setProgress("");
    }
  };

  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => { e.preventDefault(); handleFiles(e.dataTransfer.files); }}
      className="border-2 border-dashed border-border rounded-2xl p-8 text-center bg-[var(--surface)] hover:border-primary transition-colors"
    >
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        accept="image/*,application/pdf"
        onChange={(e) => handleFiles(e.target.files)}
      />
      <div className="grid place-items-center h-14 w-14 mx-auto rounded-2xl gradient-primary text-primary-foreground shadow-glow mb-4">
        {busy ? <Loader2 className="h-6 w-6 animate-spin" /> : <Upload className="h-6 w-6" />}
      </div>
      <p className="font-semibold">{busy ? progress || "Working…" : "Drop a quote, invoice or receipt"}</p>
      <p className="text-xs text-muted-foreground mt-1">PDF or image · auto-detected & extracted</p>
      <button
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold disabled:opacity-50"
      >
        <FileText className="h-4 w-4" /> Choose file
      </button>
    </div>
  );
}
