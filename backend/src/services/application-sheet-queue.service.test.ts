import { beforeEach, describe, expect, it, vi } from "vitest";

const queueMock = vi.hoisted(() => ({ removeJobScheduler: vi.fn(), upsertJobScheduler: vi.fn(), add: vi.fn() }));
vi.mock("bullmq", () => ({ Queue: class { constructor() { return queueMock; } } }));
vi.mock("../config/redis", () => ({ createRedisConnection: () => ({}) }));

import { applicationSheetJobName, applicationSheetQueueService, applicationSheetSyncIntervalMs } from "./application-sheet-queue.service";

describe("applicationSheetQueueService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    queueMock.removeJobScheduler.mockResolvedValue(true);
    queueMock.upsertJobScheduler.mockResolvedValue({ id: "job-1" });
  });

  it("recreates the daily sync on startup so it runs now and then every 24 hours", async () => {
    await applicationSheetQueueService.schedule(true);

    expect(applicationSheetSyncIntervalMs).toBe(86_400_000);
    expect(queueMock.removeJobScheduler).toHaveBeenCalledWith("application-sheet-sync");
    expect(queueMock.upsertJobScheduler).toHaveBeenCalledWith(
      "application-sheet-sync",
      { every: 86_400_000 },
      { name: applicationSheetJobName, data: {} },
    );
    expect(queueMock.removeJobScheduler.mock.invocationCallOrder[0])
      .toBeLessThan(queueMock.upsertJobScheduler.mock.invocationCallOrder[0]);
  });

  it("removes the schedule when syncing is not configured", async () => {
    await expect(applicationSheetQueueService.schedule(false)).resolves.toBeNull();
    expect(queueMock.removeJobScheduler).toHaveBeenCalledWith("application-sheet-sync");
    expect(queueMock.upsertJobScheduler).not.toHaveBeenCalled();
  });

  it("queues an immediate sync on request", async () => {
    await applicationSheetQueueService.enqueue();
    expect(queueMock.add).toHaveBeenCalledWith(applicationSheetJobName, {});
  });
});
