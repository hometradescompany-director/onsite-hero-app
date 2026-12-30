import { beforeEach, expect, it, vi } from "vitest";
import { createUploadRecord } from "../db";

const db = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: db }));

const upload = {
  storagePath: "staff/test.pdf",
  filename: "test.pdf",
  mimeType: "application/pdf",
  sizeBytes: 17,
  uploadedBy: "staff",
};

beforeEach(() => {
  vi.resetAllMocks();
});

it("scopes the pending upload to the uploader's active organisation", async () => {
  db.rpc.mockResolvedValue({ data: "active", error: null });
  const insert = vi.fn(() => ({
    select: () => ({ single: async () => ({ data: { id: "doc" }, error: null }) }),
  }));
  db.from.mockReturnValue({ insert });
  await createUploadRecord(upload);
  expect(db.rpc).toHaveBeenCalledWith("active_organisation_id", { _user_id: "staff" });
  expect(db.from).toHaveBeenCalledWith("document_uploads");
  expect(insert).toHaveBeenCalledWith(
    expect.objectContaining({ organisation_id: "active", uploaded_by: "staff", status: "pending" }),
  );
});

it.each([
  { data: null, error: null },
  { data: "active", error: new Error("lookup failed") },
])("refuses inserts without confirmed organisation scope", async (result) => {
  db.rpc.mockResolvedValue(result);
  await expect(createUploadRecord(upload)).rejects.toThrow();
  expect(db.from).not.toHaveBeenCalled();
});

it("requires an uploader before looking up organisation scope", async () => {
  await expect(createUploadRecord({ ...upload, uploadedBy: null })).rejects.toThrow();
  expect(db.rpc).not.toHaveBeenCalled();
  expect(db.from).not.toHaveBeenCalled();
});
