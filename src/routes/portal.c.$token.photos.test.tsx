import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  load: vi.fn(),
  refetch: vi.fn(),
  query: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => () => ({ useParams: () => ({ token: "customer-token" }) }),
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => mocks.load }));
vi.mock("@tanstack/react-query", () => ({ useSuspenseQuery: mocks.query }));
vi.mock("@/modules/customer-portal/lib/portal.functions", () => ({ getCustomerPortalPhotos: {} }));
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useMemo: (factory: () => unknown) => factory(),
}));

import { createPhotoRenewalController, PhotosGrid } from "./portal.c.$token.photos";

describe("portal photo renewal", () => {
  beforeEach(() => vi.clearAllMocks());

  it("renews through the token-gated query when a lazy image fails", async () => {
    mocks.query.mockReturnValue({
      data: [{ id: "photo-1", signed_url: "expired", caption: null, job_title: null }],
      refetch: mocks.refetch,
    });
    mocks.refetch.mockRejectedValue(new Error("expired or unavailable"));
    const tree = PhotosGrid({ token: "customer-token" });
    const grid = tree.props.children[1];
    const image = grid.props.children[0].props.children[0];
    expect(image.props.loading).toBe("lazy");
    const options = mocks.query.mock.calls[0][0];
    await options.queryFn();
    expect(mocks.load).toHaveBeenCalledWith({ data: { token: "customer-token" } });
    expect(options.refetchInterval).toBe(false);
    expect(options.refetchIntervalInBackground).toBe(false);
    expect(options.retry).toBe(false);

    image.props.onError();
    await Promise.resolve();
    expect(mocks.refetch).toHaveBeenCalledWith({ cancelRefetch: false });
    await new Promise((resolve) => setTimeout(resolve, 0));
    image.props.onError();
    await Promise.resolve();
    expect(mocks.refetch).toHaveBeenCalledTimes(1);
  });

  it("coalesces failures and limits retries until each image loads", async () => {
    let finish!: () => void;
    const renew = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            finish = resolve;
          }),
      )
      .mockRejectedValue(new Error("unavailable"));
    const controller = createPhotoRenewalController(renew);
    controller.failed("a");
    controller.failed("a");
    controller.failed("b");
    await Promise.resolve();
    expect(renew).toHaveBeenCalledTimes(1);
    finish();
    await new Promise((resolve) => setTimeout(resolve, 0));
    controller.failed("c");
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(renew).toHaveBeenCalledTimes(2);
    controller.failed("a");
    controller.failed("b");
    controller.failed("c");
    expect(renew).toHaveBeenCalledTimes(2);
    controller.loaded("a");
    controller.failed("a");
    await vi.waitFor(() => expect(renew).toHaveBeenCalledTimes(3));
  });
});
