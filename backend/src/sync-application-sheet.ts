import "dotenv/config";
import { prisma } from "./config/prisma";
import { syncApplicationSheet } from "./services/application-sheet.service";

/**
 * Runs one application sheet sync now: copies the configured account's
 * applications that are not yet in the tab and reconciles statuses in both
 * directions. Safe to repeat: rows already in the tab are skipped.
 */
async function main() {
  const result = await syncApplicationSheet();
  if (result === null) {
    console.error("Application sheet sync is not configured. Set APPLICATION_SHEET_TAB and the Job Scan settings.");
    process.exitCode = 1;
    return;
  }
  console.log(`Application sheet sync completed: ${result.added} added, ${result.updated} statuses updated from the sheet, ${result.written} sheet statuses updated from CareerLedger.`);
}

main()
  .catch((error: unknown) => {
    const status = (error as { response?: { status?: unknown } } | null)?.response?.status;
    console.error(`Application sheet sync could not be completed${status ? ` (Google Sheets status ${status})` : ""}.`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
