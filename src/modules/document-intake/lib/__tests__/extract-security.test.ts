import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { validateIntakeStoragePath } from "../extract.functions";

const UPLOADER = "11111111-1111-4111-8111-111111111111";
const OTHER_USER = "22222222-2222-4222-8222-222222222222";
const FILE_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

describe("document extraction storage-path & org hardening (lov_finding_cf7e941fa89f8e64)", () => {
  it("accepts canonical <uploaded_by>/<uuid>.<ext> paths", () => {
    expect(validateIntakeStoragePath(`${UPLOADER}/${FILE_ID}.pdf`, UPLOADER)).toBe(true);
    expect(validateIntakeStoragePath(`${UPLOADER}/${FILE_ID}.jpg`, UPLOADER)).toBe(true);
  });

  it("rejects mismatched uploader, path traversal, nested paths, and missing uploader", () => {
    expect(validateIntakeStoragePath(`${OTHER_USER}/${FILE_ID}.pdf`, UPLOADER)).toBe(false);
    expect(validateIntakeStoragePath(`${UPLOADER}/../${OTHER_USER}/${FILE_ID}.pdf`, UPLOADER)).toBe(false);
    expect(validateIntakeStoragePath(`/${UPLOADER}/${FILE_ID}.pdf`, UPLOADER)).toBe(false);
    expect(validateIntakeStoragePath(`${UPLOADER}/sub/${FILE_ID}.pdf`, UPLOADER)).toBe(false);
    expect(validateIntakeStoragePath(`${UPLOADER}/${FILE_ID}.pdf`, null)).toBe(false);
    expect(validateIntakeStoragePath("arbitrary/file.pdf", UPLOADER)).toBe(false);
  });

  it("checks staff role, active org, caller ownership and storage_path before caller-scoped download", () => {
    const src = readFileSync(
      resolve(process.cwd(), "src/modules/document-intake/lib/extract.functions.ts"),
      "utf8",
    );
    const downloadIdx = src.indexOf("await supabase.storage");
    expect(src).not.toContain("supabaseAdmin");
    expect(downloadIdx).toBeGreaterThan(0);
    expect(src.indexOf('rpc("is_staff"')).toBeGreaterThan(0);
    expect(src.indexOf('rpc("is_staff"')).toBeLessThan(downloadIdx);
    expect(src.indexOf('rpc("in_active_org"')).toBeGreaterThan(0);
    expect(src.indexOf('rpc("in_active_org"')).toBeLessThan(downloadIdx);
    expect(src.indexOf("doc.uploaded_by !== context.userId")).toBeLessThan(downloadIdx);
    expect(src).toContain("validateIntakeStoragePath(doc.storage_path, context.userId)");
    expect(src.indexOf("validateIntakeStoragePath(")).toBeGreaterThan(0);
    expect(src.indexOf("validateIntakeStoragePath(")).toBeLessThan(downloadIdx);
  });

  it("enforces immutable storage_path, uploaded_by, and organisation_id in migration 0007", () => {
    const sql = readFileSync(
      resolve(process.cwd(), "drizzle/migrations/0007_harden_portal_otp_and_document_uploads.sql"),
      "utf8",
    );
    expect(sql).toContain("guard_document_upload_immutable_fields");
    expect(sql).toContain("NEW.storage_path IS DISTINCT FROM OLD.storage_path");
    expect(sql).toContain("NEW.uploaded_by IS DISTINCT FROM OLD.uploaded_by");
    expect(sql).toContain("NEW.organisation_id IS DISTINCT FROM OLD.organisation_id");
  });
});