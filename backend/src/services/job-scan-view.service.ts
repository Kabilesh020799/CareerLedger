import { createHash } from "node:crypto";
import { prisma } from "../config/prisma";

/** Most recent views returned to the client; older marks stay stored. */
export const jobScanViewListLimit = 5_000;

/** When the signed-in user last opened a Job Scan posting. */
export type JobScanViewRecord = { url: string; viewedAt: Date };

const select = { url: true, viewedAt: true } as const;

/** Stable key for a normalized posting URL, short enough for a unique index. */
export function postingUrlHash(url: string) {
  return createHash("sha256").update(url).digest("hex");
}

/**
 * Viewed-state for Job Scan postings. Views belong to one user and are keyed
 * by posting URL rather than spreadsheet row, so they survive rows being
 * reordered, edited, or moved to another tab.
 */
export const jobScanViewService = {
  /** The user's viewed postings, most recently opened first. */
  list(userId: string): Promise<JobScanViewRecord[]> {
    return prisma.jobScanView.findMany({
      where: { userId },
      orderBy: { viewedAt: "desc" },
      take: jobScanViewListLimit,
      select,
    });
  },

  /** Records that the user opened a posting now; repeat opens refresh the time. */
  markViewed(userId: string, url: string): Promise<JobScanViewRecord> {
    const urlHash = postingUrlHash(url);
    const viewedAt = new Date();
    return prisma.jobScanView.upsert({
      where: { userId_urlHash: { userId, urlHash } },
      create: { userId, urlHash, url, viewedAt },
      update: { viewedAt },
      select,
    });
  },

  /** Clears a posting's viewed mark. Clearing an unviewed posting is a no-op. */
  async markUnviewed(userId: string, url: string): Promise<void> {
    await prisma.jobScanView.deleteMany({ where: { userId, urlHash: postingUrlHash(url) } });
  },
};
