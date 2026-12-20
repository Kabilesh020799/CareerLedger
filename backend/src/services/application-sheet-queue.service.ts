import { Queue } from "bullmq";
import { createRedisConnection } from "../config/redis";

export const applicationSheetQueueName = "application-sheet";
export const applicationSheetJobName = "sync-application-sheet";
const schedulerId = "application-sheet-sync";
/** Scheduled syncs run once when the backend starts and then daily. */
export const applicationSheetSyncIntervalMs = 24 * 60 * 60 * 1000;
let queue: Queue | undefined;

function getQueue() {
  queue ??= new Queue(applicationSheetQueueName, {
    connection: createRedisConnection(),
    defaultJobOptions: { attempts: 3, backoff: { type: "exponential", delay: 30_000 }, removeOnComplete: 100, removeOnFail: 200 },
  });
  return queue;
}

/**
 * Application sheet jobs run one at a time in the background worker, so the
 * scheduled daily sync and syncs requested after application changes never
 * write to the sheet at the same time.
 */
export const applicationSheetQueueService = {
  /**
   * Called when the backend starts. When enabled, recreates the recurring sync
   * so it runs right away and then every 24 hours from this start; otherwise
   * removes it. A new `every` scheduler runs its first job immediately.
   */
  async schedule(enabled: boolean) {
    await getQueue().removeJobScheduler(schedulerId);
    if (!enabled) return null;
    return getQueue().upsertJobScheduler(schedulerId, { every: applicationSheetSyncIntervalMs }, { name: applicationSheetJobName, data: {} });
  },

  /** Requests a sync soon, for example right after applications are added. */
  enqueue() {
    return getQueue().add(applicationSheetJobName, {});
  },
};
