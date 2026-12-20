import type { JWT } from "google-auth-library";
import { z } from "zod";
import { prisma } from "../config/prisma";
import { ApplicationStatus, type Prisma } from "../generated/prisma/client";
import { applicationSheetQueueService } from "./application-sheet-queue.service";
import { createSheetsClient, googleSheetsConfig, sheetsReadWriteScope, spreadsheetUrl } from "./google-sheets-auth";

/**
 * Columns of the application tab. "Job Title" (not "Role") keeps the tab out of
 * Job Scan, which lists only tabs with Company and Role columns.
 */
export const applicationSheetHeaders = [
  "Application ID",
  "Added",
  "Company",
  "Job Title",
  "Status",
  "Location",
  "Source",
  "Job URL",
  "Applied Date",
] as const;
const statusColumn = applicationSheetHeaders.indexOf("Status");

const applicationSelect = {
  id: true,
  company: true,
  jobTitle: true,
  status: true,
  sheetStatus: true,
  location: true,
  source: true,
  jobUrl: true,
  appliedAt: true,
  createdAt: true,
} as const;
type SheetApplication = Prisma.ApplicationGetPayload<{ select: typeof applicationSelect }>;

const sheetList = z.object({
  sheets: z.array(z.object({ properties: z.object({ title: z.string() }) })).default([]),
});
const valueRange = z.object({ values: z.array(z.array(z.unknown())).default([]) });
const statuses = new Set<string>(Object.values(ApplicationStatus));

let client: JWT | undefined;

/** The tab name, when application syncing is turned on with APPLICATION_SHEET_TAB. */
function sheetTab() {
  return process.env.APPLICATION_SHEET_TAB?.trim() || null;
}

/** Whether syncing is configured; used to schedule or remove the recurring job. */
export function applicationSheetEnabled() {
  return Boolean(googleSheetsConfig() && sheetTab());
}

function quotedTab(tab: string) {
  return `'${tab.replaceAll("'", "''")}'`;
}

function isoDate(value: Date | null) {
  return value ? value.toISOString().slice(0, 10) : "";
}

function cellText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

/** Reads a Status cell, ignoring case and surrounding spaces; anything else is not a status. */
export function parseSheetStatus(value: unknown): ApplicationStatus | null {
  const status = cellText(value).toUpperCase();
  return statuses.has(status) ? (status as ApplicationStatus) : null;
}

/** One sheet row per application, in header order. Values are written as plain text, never as formulas. */
export function applicationSheetRow(application: Omit<SheetApplication, "sheetStatus">) {
  return [
    application.id,
    isoDate(application.createdAt),
    application.company,
    application.jobTitle,
    application.status,
    application.location ?? "",
    application.source ?? "",
    application.jobUrl ?? "",
    isoDate(application.appliedAt),
  ];
}

/**
 * Applications that belong in the owner's sheet: ones the configured account
 * created itself, outside shared team workspaces.
 */
function ownerApplicationsWhere(ownerId: string): Prisma.ApplicationWhereInput {
  return { userId: ownerId, OR: [{ workspaceId: null }, { workspace: { isPersonal: true } }] };
}

async function ensureTab(sheets: JWT, spreadsheetId: string, tab: string) {
  const { data } = await sheets.request<unknown>({
    url: spreadsheetUrl(spreadsheetId),
    params: { fields: "sheets.properties.title" },
    timeout: 8_000,
  });
  if (sheetList.parse(data).sheets.some(({ properties }) => properties.title === tab)) return;

  await sheets.request({
    url: spreadsheetUrl(spreadsheetId, ":batchUpdate"),
    method: "POST",
    data: { requests: [{ addSheet: { properties: { title: tab, gridProperties: { frozenRowCount: 1 } } } }] },
    timeout: 8_000,
  });
  await sheets.request({
    url: spreadsheetUrl(spreadsheetId, `/values/${encodeURIComponent(`${quotedTab(tab)}!A1`)}`),
    method: "PUT",
    params: { valueInputOption: "RAW" },
    data: { values: [applicationSheetHeaders] },
    timeout: 8_000,
  });
}

/** Sheet row number and Status cell of each application, keyed by Application ID; the first row wins if an ID repeats. */
async function sheetStatuses(sheets: JWT, spreadsheetId: string, tab: string) {
  const { data } = await sheets.request<unknown>({
    url: spreadsheetUrl(spreadsheetId, `/values/${encodeURIComponent(`${quotedTab(tab)}!A2:E`)}`),
    timeout: 8_000,
  });
  const rows = new Map<string, { row: number; status: unknown }>();
  valueRange.parse(data).values.forEach((cells, index) => {
    const id = cellText(cells[0]);
    if (id && !rows.has(id)) rows.set(id, { row: index + 2, status: cells[statusColumn] });
  });
  return rows;
}

/** Overwrites Status cells in one request, as plain text. */
async function writeSheetStatuses(sheets: JWT, spreadsheetId: string, tab: string, cells: { row: number; status: ApplicationStatus }[]) {
  const column = String.fromCharCode("A".charCodeAt(0) + statusColumn);
  await sheets.request({
    url: spreadsheetUrl(spreadsheetId, "/values:batchUpdate"),
    method: "POST",
    data: {
      valueInputOption: "RAW",
      data: cells.map(({ row, status }) => ({ range: `${quotedTab(tab)}!${column}${row}`, values: [[status]] })),
    },
    timeout: 15_000,
  });
}

/** Remembers the status now in the sheet for each application, grouped into one update per status. */
async function recordSheetStatuses(entries: { id: string; status: ApplicationStatus }[]) {
  const byStatus = new Map<ApplicationStatus, string[]>();
  for (const { id, status } of entries) byStatus.set(status, [...(byStatus.get(status) ?? []), id]);
  for (const [status, ids] of byStatus) {
    await prisma.application.updateMany({ where: { id: { in: ids } }, data: { sheetStatus: status } });
  }
}

/**
 * Applies a Status cell the user changed in the sheet. The status and its
 * timeline event are written together, and only if the application's status
 * has not changed since it was read; otherwise the next sync retries.
 */
async function applySheetStatus(application: SheetApplication, status: ApplicationStatus) {
  return prisma.$transaction(async (transaction) => {
    const { count } = await transaction.application.updateMany({
      where: { id: application.id, status: application.status },
      data: { status, sheetStatus: status },
    });
    if (count === 0) return false;
    await transaction.applicationEvent.create({
      data: {
        applicationId: application.id,
        type: "STATUS_CHANGE",
        description: `Status changed from ${application.status} to ${status} in Google Sheets`,
        fromStatus: application.status,
        toStatus: status,
      },
    });
    return true;
  });
}

/**
 * Keeps the application tab and the owner's applications in step, creating the
 * tab with its header row when needed:
 *
 * 1. Appends the owner's applications that have no row yet, oldest first.
 *    Rows are matched by Application ID, so repeated runs add no duplicates.
 * 2. Reconciles each row's Status cell with the application. Each application
 *    remembers the status last seen in its row (`sheetStatus`):
 *    - A valid status different from `sheetStatus` is a sheet edit and is
 *      applied to the application, unless the application also changed since
 *      the last sync. Changes in CareerLedger trigger an immediate sync, so a
 *      pending sheet edit is older and CareerLedger's status wins.
 *    - Otherwise a status changed in CareerLedger is written to the cell.
 *      Blank or unrecognized cells are replaced the same way.
 *    - The first sync of a row with no remembered status only records a valid
 *      cell value.
 *
 * Returns the rows added, applications updated from the sheet, and cells
 * updated from CareerLedger, or null when syncing is not configured.
 */
export async function syncApplicationSheet() {
  const config = googleSheetsConfig();
  const tab = sheetTab();
  if (!config || !tab) return null;

  client ??= createSheetsClient(config.serviceAccount, sheetsReadWriteScope);
  await ensureTab(client, config.spreadsheetId, tab);
  const rows = await sheetStatuses(client, config.spreadsheetId, tab);
  const applications = await prisma.application.findMany({
    where: ownerApplicationsWhere(config.ownerId),
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: applicationSelect,
  });

  const missing = applications.filter((application) => !rows.has(application.id));
  if (missing.length > 0) {
    await client.request({
      url: spreadsheetUrl(config.spreadsheetId, `/values/${encodeURIComponent(`${quotedTab(tab)}!A1`)}:append`),
      method: "POST",
      params: { valueInputOption: "RAW", insertDataOption: "INSERT_ROWS" },
      data: { values: missing.map(applicationSheetRow) },
      timeout: 15_000,
    });
    await recordSheetStatuses(missing.map(({ id, status }) => ({ id, status })));
  }

  const seen: { id: string; status: ApplicationStatus }[] = [];
  const outdated: { id: string; row: number; status: ApplicationStatus }[] = [];
  let updated = 0;
  for (const application of applications) {
    const cell = rows.get(application.id);
    if (!cell) continue;
    const status = parseSheetStatus(cell.status);
    const edited = status !== null && status !== application.sheetStatus;
    if (edited && (application.sheetStatus === null || status === application.status)) {
      seen.push({ id: application.id, status });
    } else if (edited && application.status === application.sheetStatus) {
      if (await applySheetStatus(application, status)) updated += 1;
    } else if (status !== application.status) {
      outdated.push({ id: application.id, row: cell.row, status: application.status });
    }
  }
  await recordSheetStatuses(seen);
  if (outdated.length > 0) {
    await writeSheetStatuses(client, config.spreadsheetId, tab, outdated);
    await recordSheetStatuses(outdated);
  }

  return { added: missing.length, updated, written: outdated.length };
}

/**
 * Requests a background sync after the given account adds applications or
 * changes a status. Only
 * the configured owner triggers one; a failed request is logged and the
 * scheduled sync adds the rows shortly after.
 */
export function scheduleApplicationSheetSync(userId: string) {
  const config = googleSheetsConfig();
  if (!config || !sheetTab() || userId !== config.ownerId) return;
  void applicationSheetQueueService.enqueue().catch(() => {
    console.warn(JSON.stringify({ event: "application_sheet.enqueue_failed" }));
  });
}

/** Runs one queued sync in the worker, logging counts or failures without application data; failures are retried. */
export async function processApplicationSheetJob() {
  try {
    const result = await syncApplicationSheet();
    if (result) console.info(JSON.stringify({ event: "application_sheet.sync_completed", ...result }));
    return result;
  } catch (error) {
    console.warn(JSON.stringify({
      event: "application_sheet.sync_failed",
      reason: error instanceof Error ? error.name : "unknown",
      status: (error as { response?: { status?: unknown } } | null)?.response?.status ?? null,
    }));
    throw error;
  }
}
