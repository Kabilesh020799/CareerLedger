import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const transactionMock = vi.hoisted(() => ({
  application: { updateMany: vi.fn() },
  applicationEvent: { create: vi.fn() },
}));
const prismaMock = vi.hoisted(() => ({
  application: { findMany: vi.fn(), updateMany: vi.fn() },
  $transaction: vi.fn(),
}));
const queueMock = vi.hoisted(() => ({ enqueue: vi.fn(), schedule: vi.fn() }));
const googleRequest = vi.hoisted(() => vi.fn());
const jwtOptions = vi.hoisted(() => vi.fn());

vi.mock("../config/prisma", () => ({ prisma: prismaMock }));
vi.mock("./application-sheet-queue.service", () => ({ applicationSheetQueueService: queueMock }));
vi.mock("google-auth-library", () => ({
  JWT: class {
    request = googleRequest;
    constructor(options: unknown) { jwtOptions(options); }
  },
}));

import {
  applicationSheetEnabled,
  applicationSheetHeaders,
  applicationSheetRow,
  parseSheetStatus,
  processApplicationSheetJob,
  scheduleApplicationSheetSync,
  syncApplicationSheet,
} from "./application-sheet.service";

const tab = "CareerLedger Applications";
const sheetBase = "https://sheets.googleapis.com/v4/spreadsheets/test-sheet";

function application(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    company: "Acme",
    jobTitle: "Engineer",
    status: "APPLIED",
    sheetStatus: "APPLIED",
    location: "Remote",
    source: "LinkedIn",
    jobUrl: "https://example.invalid/job",
    appliedAt: new Date("2026-12-02T15:00:00Z"),
    createdAt: new Date("2026-12-01T10:00:00Z"),
    ...overrides,
  };
}

/** Answers Google requests: the tab list, the tab's ID and status columns, then any writes. */
function sheetWith(titles: string[], rows: [string, string][]) {
  googleRequest.mockImplementation(async ({ url, method }: { url: string; method?: string }) => {
    if (!method && url === sheetBase) return { data: { sheets: titles.map((title) => ({ properties: { title } })) } };
    if (!method && url.includes("/values/")) {
      return { data: { values: rows.map(([id, status]) => [id, "2026-12-01", "Acme", "Engineer", status]) } };
    }
    return { data: {} };
  });
}

function calls(method: string) {
  return googleRequest.mock.calls.map(([options]) => options).filter((options) => options.method === method);
}

describe("application sheet sync", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("JOB_SCAN_USER_ID", "owner");
    vi.stubEnv("JOB_SCAN_SPREADSHEET_ID", "test-sheet");
    vi.stubEnv("JOB_SCAN_GOOGLE_CREDENTIALS_BASE64", Buffer.from(JSON.stringify({
      type: "service_account",
      client_email: "writer@example.invalid",
      private_key: "test-key",
    })).toString("base64"));
    vi.stubEnv("APPLICATION_SHEET_TAB", tab);
    prismaMock.$transaction.mockImplementation((callback: (transaction: typeof transactionMock) => unknown) => callback(transactionMock));
    prismaMock.application.updateMany.mockResolvedValue({ count: 1 });
    transactionMock.application.updateMany.mockResolvedValue({ count: 1 });
    queueMock.enqueue.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("writes rows as plain text in header order and reads statuses in any case", () => {
    expect(applicationSheetHeaders).toEqual(["Application ID", "Added", "Company", "Job Title", "Status", "Location", "Source", "Job URL", "Applied Date"]);
    expect(applicationSheetRow(application("a1", { company: "=IMPORTXML()", location: null, appliedAt: null })))
      .toEqual(["a1", "2026-12-01", "=IMPORTXML()", "Engineer", "APPLIED", "", "LinkedIn", "https://example.invalid/job", ""]);
    expect(parseSheetStatus(" rejected ")).toBe("REJECTED");
    expect(parseSheetStatus("Interview")).toBe("INTERVIEW");
    expect(parseSheetStatus("Ghosted")).toBeNull();
    expect(parseSheetStatus("")).toBeNull();
    expect(parseSheetStatus(3)).toBeNull();
  });

  it("creates the tab, appends the owner's missing applications and remembers their sheet status", async () => {
    sheetWith(["Scan Feed"], []);
    prismaMock.application.findMany.mockResolvedValue([
      application("a1", { sheetStatus: null }),
      application("a2", { company: "Beta", status: "SAVED", sheetStatus: null }),
    ]);

    await expect(syncApplicationSheet()).resolves.toEqual({ added: 2, updated: 0, written: 0 });

    expect(jwtOptions).toHaveBeenCalledWith(expect.objectContaining({ scopes: ["https://www.googleapis.com/auth/spreadsheets"] }));
    expect(prismaMock.application.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId: "owner", OR: [{ workspaceId: null }, { workspace: { isPersonal: true } }] },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    }));
    const [addSheet, append] = calls("POST");
    expect(addSheet.data).toEqual({ requests: [{ addSheet: { properties: { title: tab, gridProperties: { frozenRowCount: 1 } } } }] });
    expect(calls("PUT")[0]).toEqual(expect.objectContaining({ params: { valueInputOption: "RAW" }, data: { values: [applicationSheetHeaders] } }));
    expect(append.url).toBe(`${sheetBase}/values/${encodeURIComponent(`'${tab}'!A1`)}:append`);
    expect(append.params).toEqual({ valueInputOption: "RAW", insertDataOption: "INSERT_ROWS" });
    expect(append.data.values.map((row: string[]) => row[0])).toEqual(["a1", "a2"]);
    expect(prismaMock.application.updateMany).toHaveBeenCalledWith({ where: { id: { in: ["a1"] } }, data: { sheetStatus: "APPLIED" } });
    expect(prismaMock.application.updateMany).toHaveBeenCalledWith({ where: { id: { in: ["a2"] } }, data: { sheetStatus: "SAVED" } });
  });

  it("skips rows already in the tab so repeated syncs add no duplicates", async () => {
    sheetWith([tab], [["a1", "APPLIED"], ["a2", "APPLIED"]]);
    prismaMock.application.findMany.mockResolvedValue([application("a1"), application("a2"), application("a3", { sheetStatus: null })]);

    await expect(syncApplicationSheet()).resolves.toEqual({ added: 1, updated: 0, written: 0 });
    expect(calls("PUT")).toHaveLength(0);
    expect(calls("POST")).toHaveLength(1);
    expect(calls("POST")[0].data.values.map((row: string[]) => row[0])).toEqual(["a3"]);
  });

  it("applies a status edited in the sheet with a timeline event in one transaction", async () => {
    sheetWith([tab], [["a1", "Rejected"]]);
    prismaMock.application.findMany.mockResolvedValue([application("a1")]);

    await expect(syncApplicationSheet()).resolves.toEqual({ added: 0, updated: 1, written: 0 });
    expect(transactionMock.application.updateMany).toHaveBeenCalledWith({
      where: { id: "a1", status: "APPLIED" },
      data: { status: "REJECTED", sheetStatus: "REJECTED" },
    });
    expect(transactionMock.applicationEvent.create).toHaveBeenCalledWith({ data: {
      applicationId: "a1",
      type: "STATUS_CHANGE",
      description: "Status changed from APPLIED to REJECTED in Google Sheets",
      fromStatus: "APPLIED",
      toStatus: "REJECTED",
    } });
    expect(calls("POST")).toHaveLength(0);
  });

  it("writes a status changed in CareerLedger to an unedited row instead of undoing it", async () => {
    sheetWith([tab], [["a0", "APPLIED"], ["a1", "APPLIED"]]);
    prismaMock.application.findMany.mockResolvedValue([application("a0"), application("a1", { status: "INTERVIEW", sheetStatus: "APPLIED" })]);

    await expect(syncApplicationSheet()).resolves.toEqual({ added: 0, updated: 0, written: 1 });
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
    const [write] = calls("POST");
    expect(write.url).toBe(`${sheetBase}/values:batchUpdate`);
    expect(write.data).toEqual({ valueInputOption: "RAW", data: [{ range: `'${tab}'!E3`, values: [["INTERVIEW"]] }] });
    expect(prismaMock.application.updateMany).toHaveBeenCalledWith({ where: { id: { in: ["a1"] } }, data: { sheetStatus: "INTERVIEW" } });
  });

  it("keeps the newer CareerLedger status when both sides changed since the last sync", async () => {
    sheetWith([tab], [["a1", "OFFER"]]);
    prismaMock.application.findMany.mockResolvedValue([application("a1", { status: "INTERVIEW", sheetStatus: "APPLIED" })]);

    await expect(syncApplicationSheet()).resolves.toEqual({ added: 0, updated: 0, written: 1 });
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
    expect(calls("POST")[0].data.data).toEqual([{ range: `'${tab}'!E2`, values: [["INTERVIEW"]] }]);
    expect(prismaMock.application.updateMany).toHaveBeenCalledWith({ where: { id: { in: ["a1"] } }, data: { sheetStatus: "INTERVIEW" } });
  });

  it("records a first-seen or already-matching sheet status without changing the application", async () => {
    sheetWith([tab], [["a1", "OFFER"], ["a2", "INTERVIEW"]]);
    prismaMock.application.findMany.mockResolvedValue([
      application("a1", { status: "APPLIED", sheetStatus: null }),
      application("a2", { status: "INTERVIEW", sheetStatus: "APPLIED" }),
    ]);

    await expect(syncApplicationSheet()).resolves.toEqual({ added: 0, updated: 0, written: 0 });
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
    expect(prismaMock.application.updateMany).toHaveBeenCalledWith({ where: { id: { in: ["a1"] } }, data: { sheetStatus: "OFFER" } });
    expect(prismaMock.application.updateMany).toHaveBeenCalledWith({ where: { id: { in: ["a2"] } }, data: { sheetStatus: "INTERVIEW" } });
  });

  it("replaces blank or unrecognized status cells with the application status", async () => {
    sheetWith([tab], [["a1", ""], ["a2", "Ghosted"]]);
    prismaMock.application.findMany.mockResolvedValue([application("a1"), application("a2", { status: "OFFER", sheetStatus: null })]);

    await expect(syncApplicationSheet()).resolves.toEqual({ added: 0, updated: 0, written: 2 });
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
    expect(calls("POST")[0].data.data).toEqual([
      { range: `'${tab}'!E2`, values: [["APPLIED"]] },
      { range: `'${tab}'!E3`, values: [["OFFER"]] },
    ]);
  });

  it("leaves a sheet edit for the next sync when the application changed during this one", async () => {
    sheetWith([tab], [["a3", "OFFER"]]);
    prismaMock.application.findMany.mockResolvedValue([application("a3")]);
    transactionMock.application.updateMany.mockResolvedValue({ count: 0 });

    await expect(syncApplicationSheet()).resolves.toEqual({ added: 0, updated: 0, written: 0 });
    expect(transactionMock.application.updateMany).toHaveBeenCalledTimes(1);
    expect(transactionMock.applicationEvent.create).not.toHaveBeenCalled();
    expect(calls("POST")).toHaveLength(0);
  });

  it("does nothing until the tab is configured, and only queues syncs for the owner", async () => {
    vi.stubEnv("APPLICATION_SHEET_TAB", "");
    expect(applicationSheetEnabled()).toBe(false);
    await expect(syncApplicationSheet()).resolves.toBeNull();
    scheduleApplicationSheetSync("owner");

    vi.stubEnv("APPLICATION_SHEET_TAB", tab);
    expect(applicationSheetEnabled()).toBe(true);
    scheduleApplicationSheetSync("someone-else");
    expect(queueMock.enqueue).not.toHaveBeenCalled();
    scheduleApplicationSheetSync("owner");
    expect(queueMock.enqueue).toHaveBeenCalledTimes(1);
    expect(googleRequest).not.toHaveBeenCalled();
  });

  it("logs a completed worker run with counts only", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    sheetWith([tab], [["a1", "APPLIED"]]);
    prismaMock.application.findMany.mockResolvedValue([application("a1")]);

    await expect(processApplicationSheetJob()).resolves.toEqual({ added: 0, updated: 0, written: 0 });
    expect(info).toHaveBeenCalledWith(JSON.stringify({ event: "application_sheet.sync_completed", added: 0, updated: 0, written: 0 }));
    info.mockRestore();
  });

  it("logs worker failures without application data and rethrows for retry", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    googleRequest.mockRejectedValueOnce(Object.assign(new Error("Acme Engineer secret"), { response: { status: 403 } }));

    await expect(processApplicationSheetJob()).rejects.toThrow();
    expect(warn).toHaveBeenCalledWith(JSON.stringify({ event: "application_sheet.sync_failed", reason: "Error", status: 403 }));
    warn.mockRestore();
  });
});
