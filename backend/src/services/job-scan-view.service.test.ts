import { beforeEach, describe, expect, it, vi } from "vitest";

const prismaMock = vi.hoisted(() => ({
  jobScanView: { findMany: vi.fn(), upsert: vi.fn(), deleteMany: vi.fn() },
}));
vi.mock("../config/prisma", () => ({ prisma: prismaMock }));

import { jobScanViewListLimit, jobScanViewService, postingUrlHash } from "./job-scan-view.service";

const url = "https://example.invalid/jobs/1";

describe("jobScanViewService", () => {
  beforeEach(() => vi.clearAllMocks());

  it("hashes posting URLs to a stable 64-character key", () => {
    expect(postingUrlHash(url)).toMatch(/^[0-9a-f]{64}$/);
    expect(postingUrlHash(url)).toBe(postingUrlHash(url));
    expect(postingUrlHash(url)).not.toBe(postingUrlHash(`${url}?ref=2`));
  });

  it("lists only the user's views, most recent first, within the limit", async () => {
    const views = [{ url, viewedAt: new Date("2026-12-21T10:00:00Z") }];
    prismaMock.jobScanView.findMany.mockResolvedValue(views);

    await expect(jobScanViewService.list("user-1")).resolves.toBe(views);
    expect(prismaMock.jobScanView.findMany).toHaveBeenCalledWith({
      where: { userId: "user-1" },
      orderBy: { viewedAt: "desc" },
      take: jobScanViewListLimit,
      select: { url: true, viewedAt: true },
    });
  });

  it("creates a view or refreshes its time for the same user and posting", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-21T12:00:00Z") });
    prismaMock.jobScanView.upsert.mockResolvedValue({ url, viewedAt: new Date() });

    await jobScanViewService.markViewed("user-1", url);
    const viewedAt = new Date("2026-12-21T12:00:00Z");
    expect(prismaMock.jobScanView.upsert).toHaveBeenCalledWith({
      where: { userId_urlHash: { userId: "user-1", urlHash: postingUrlHash(url) } },
      create: { userId: "user-1", urlHash: postingUrlHash(url), url, viewedAt },
      update: { viewedAt },
      select: { url: true, viewedAt: true },
    });
    vi.useRealTimers();
  });

  it("clears only the user's view of a posting", async () => {
    prismaMock.jobScanView.deleteMany.mockResolvedValue({ count: 0 });

    await expect(jobScanViewService.markUnviewed("user-1", url)).resolves.toBeUndefined();
    expect(prismaMock.jobScanView.deleteMany).toHaveBeenCalledWith({
      where: { userId: "user-1", urlHash: postingUrlHash(url) },
    });
  });
});
