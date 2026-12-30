// Browser-side DB helpers for the Document Intake module.
import { supabase } from "@/integrations/supabase/client";
import type { DocumentUploadRow } from "../types";
import { containsPattern, mergeById } from "./customer-dedup";

export const INTAKE_BUCKET = "document-intake";

export async function createUploadRecord(args: {
  storagePath: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  uploadedBy: string | null;
}): Promise<DocumentUploadRow> {
  if (!args.uploadedBy) throw new Error("Sign in before uploading a document");
  const { data: organisationId, error: orgError } = await supabase.rpc("active_organisation_id", {
    _user_id: args.uploadedBy,
  });
  if (orgError || !organisationId) throw new Error("Could not confirm active organisation");

  const { data, error } = await supabase
    .from("document_uploads")
    .insert({
      organisation_id: organisationId,
      storage_path: args.storagePath,
      original_filename: args.filename,
      mime_type: args.mimeType,
      size_bytes: args.sizeBytes,
      uploaded_by: args.uploadedBy,
      status: "pending",
    })
    .select("*")
    .single();
  if (error) throw error;
  return data as unknown as DocumentUploadRow;
}

export async function listIntakeDocs() {
  const { data, error } = await supabase
    .from("document_uploads")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data ?? []) as unknown as DocumentUploadRow[];
}

export async function getIntakeDoc(id: string) {
  const { data, error } = await supabase
    .from("document_uploads")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data as unknown as DocumentUploadRow | null;
}

export async function searchCustomers(q: string) {
  if (!q.trim()) return [];
  // Typed text is passed as one bound value per column, never as filter syntax.
  const pattern = containsPattern(q);
  if (!pattern) return [];
  const [byName, byAddress] = await Promise.all(
    (["name", "address"] as const).map((column) =>
      supabase
        .from("customers")
        .select("id,name,address,phone,email")
        .ilike(column, pattern)
        .limit(8),
    ),
  );
  if (byName.error) throw byName.error;
  if (byAddress.error) throw byAddress.error;
  return mergeById([byName.data ?? [], byAddress.data ?? []]).slice(0, 8);
}

export async function jobsForCustomer(customerId: string) {
  const { data, error } = await supabase
    .from("jobs")
    .select("id,title,address,status")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw error;
  return data ?? [];
}

export async function uploadFile(file: File, userId: string | null) {
  const ext = file.name.split(".").pop() ?? "bin";
  const path = `${userId ?? "anon"}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(INTAKE_BUCKET).upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (error) throw error;
  return path;
}

export async function getSignedUrl(path: string) {
  const { data, error } = await supabase.storage.from(INTAKE_BUCKET).createSignedUrl(path, 60 * 10);
  if (error) throw error;
  return data.signedUrl;
}
