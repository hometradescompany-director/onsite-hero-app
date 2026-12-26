import { describe, expect, it, vi } from "vitest";
import { loadPortalPhoto, type PortalPhotoDeps } from "../portal-photo";

const TOKEN = "11111111-1111-4111-8111-111111111111";
const REVOKED = "22222222-2222-4222-8222-222222222222";
const MINE = "33333333-3333-4333-8333-333333333333";
const THEIRS = "44444444-4444-4444-8444-444444444444";

function deps(): PortalPhotoDeps & { download: ReturnType<typeof vi.fn> } {
  return {
    listPhotos: async (token) => (token === TOKEN ? [{ id: MINE, storage_path: "a/mine.jpg" }] : null),
    download: vi.fn(async () => new Blob(["img"], { type: "image/jpeg" })),
  };
}

describe("customer portal photo delivery", () => {
  it("serves a photo for a valid link", async () => {
    const d = deps();
    expect(await loadPortalPhoto({ token: TOKEN, photoId: MINE }, d)).toBeInstanceOf(Blob);
    expect(d.download).toHaveBeenCalledWith("a/mine.jpg");
  });

  it("serves nothing once the link is revoked, without touching storage", async () => {
    const d = deps();
    expect(await loadPortalPhoto({ token: REVOKED, photoId: MINE }, d)).toBeNull();
    expect(d.download).not.toHaveBeenCalled();
  });

  it("serves nothing for another customer's photo", async () => {
    const d = deps();
    expect(await loadPortalPhoto({ token: TOKEN, photoId: THEIRS }, d)).toBeNull();
    expect(d.download).not.toHaveBeenCalled();
  });

  it("refuses malformed identifiers before any lookup", async () => {
    const d = deps();
    const list = vi.spyOn(d, "listPhotos");
    expect(await loadPortalPhoto({ token: "../x", photoId: MINE }, d)).toBeNull();
    expect(await loadPortalPhoto({ token: TOKEN, photoId: "a/mine.jpg" }, d)).toBeNull();
    expect(list).not.toHaveBeenCalled();
  });
});
