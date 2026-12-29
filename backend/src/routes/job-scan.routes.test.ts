import { beforeAll, describe, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";
import { requireAuth } from "../middleware/require-auth";

const googleRequest = vi.fn();

const app = express();
app.use((req, _res, next) => {
  const id = req.header("x-test-user");
  if (id) req.user = { id } as Express.User;
  req.isAuthenticated = (() => Boolean(id)) as typeof req.isAuthenticated;
  next();
});

beforeAll(async () => {
  vi.doMock("google-auth-library", () => ({
    JWT: class { request = googleRequest; },
  }));
  vi.stubEnv("JOB_SCAN_USER_ID", "owner");
  vi.stubEnv("JOB_SCAN_SPREADSHEET_ID", "test-sheet");
  vi.stubEnv("JOB_SCAN_GOOGLE_CREDENTIALS_BASE64", Buffer.from(JSON.stringify({
    type: "service_account",
    client_email: "reader@example.invalid",
    private_key: "test-key",
  })).toString("base64"));
  const { jobScanRouter } = await import("./job-scan.routes");
  app.use("/api/job-scan", requireAuth, jobScanRouter);
});

type Cell = string | { text: string; link: string };

function row(cells: Cell[]) {
  return { values: cells.map((cell) => typeof cell === "string"
    ? { formattedValue: cell }
    : { formattedValue: cell.text, hyperlink: cell.link }) };
}

function tab(sheetId: number, title: string, rows: Cell[][], extra: Record<string, unknown> = {}) {
  return { properties: { sheetId, title, sheetType: "GRID", ...extra }, data: [{ rowData: rows.map(row) }] };
}

const feedHeaders = ["Date Found", "Company", "Role", "Location", "Source URL"];
const trackerHeaders = ["Date Added", "Role", "Company", "Location & Mode", "Compensation", "Source URL", "Job Description", "Fit Score (1–5)"];

describe("GET /api/job-scan", () => {
  it("returns each job tab to the allowed account and fetches fresh data on refresh", async () => {
    googleRequest.mockResolvedValueOnce({ data: { sheets: [
      tab(7, "Ontario", [
        trackerHeaders,
        ["2026-11-29", "Developer", "Example", "Toronto (Hybrid)", "$100k", { text: "View Listing", link: "https://example.invalid/ontario" }, "Build tools. Location: Toronto (posted Nov 27, 2026).", "4.3"],
        ["2026-11-29", "Unscored", "Example", "", "", "", "", ""],
        ["2026-11-29", "Out of range", "Example", "", "", "", "", "9"],
      ]),
      { properties: { sheetId: 8, title: "Dashboard", sheetType: "OBJECT" } },
      tab(9, "Hidden", [feedHeaders, ["", "Example", "Hidden role"]], { hidden: true }),
      tab(10, "Notes", [["Idea", "Owner"], ["Write", "Me"]]),
      tab(11, "Scan Feed", [
        feedHeaders,
        ["2026-12-01", " Example ", "Software Engineer", "Remote", "https://example.invalid/post"],
        [],
        ["", "Example", "Staff Engineer", "", "javascript:alert(1)"],
        ["", "Incomplete"],
      ]),
    ] } });
    googleRequest.mockResolvedValueOnce({ data: { sheets: [tab(11, "Scan Feed", [feedHeaders])] } });

    const response = await request(app).get("/api/job-scan").set("x-test-user", "owner");
    expect(response.status).toBe(200);
    expect(response.headers["cache-control"]).toBe("private, no-store");
    expect(response.body.tabs).toEqual([
      { id: 7, title: "Ontario", jobs: [
        { row: 2, dateFound: "2026-11-29", postedOn: "2026-11-27", postedOnApproximate: false, company: "Example", role: "Developer", location: "Toronto (Hybrid)", sourceUrl: "https://example.invalid/ontario", fitScore: 4.3 },
        { row: 3, dateFound: "2026-11-29", postedOn: null, postedOnApproximate: false, company: "Example", role: "Unscored", location: null, sourceUrl: null, fitScore: null },
        { row: 4, dateFound: "2026-11-29", postedOn: null, postedOnApproximate: false, company: "Example", role: "Out of range", location: null, sourceUrl: null, fitScore: null },
      ] },
      { id: 11, title: "Scan Feed", jobs: [
        { row: 2, dateFound: "2026-12-01", postedOn: null, postedOnApproximate: false, company: "Example", role: "Software Engineer", location: "Remote", sourceUrl: "https://example.invalid/post", fitScore: null },
        { row: 4, dateFound: null, postedOn: null, postedOnApproximate: false, company: "Example", role: "Staff Engineer", location: null, sourceUrl: null, fitScore: null },
      ] },
    ]);
    expect(googleRequest).toHaveBeenCalledWith(expect.objectContaining({
      url: "https://sheets.googleapis.com/v4/spreadsheets/test-sheet",
      params: expect.objectContaining({ includeGridData: true }),
    }));
    const refreshed = await request(app).get("/api/job-scan").set("x-test-user", "owner");
    expect(refreshed.body).toEqual({ tabs: [{ id: 11, title: "Scan Feed", jobs: [] }] });
  });

  it("does not fetch the spreadsheet for visitors or other signed-in accounts", async () => {
    googleRequest.mockClear();

    await request(app).get("/api/job-scan").expect(401);
    await request(app).get("/api/job-scan").set("x-test-user", "other").expect(404);
    expect(googleRequest).not.toHaveBeenCalled();
  });

  it("returns a recoverable error for Google failures and malformed responses", async () => {
    googleRequest.mockRejectedValueOnce(new Error("private upstream diagnostics"));
    googleRequest.mockResolvedValueOnce({ data: { sheets: "unexpected" } });

    for (const attempt of [1, 2]) {
      const response = await request(app).get("/api/job-scan").set("x-test-user", "owner");
      expect(response.status, `attempt ${attempt}`).toBe(502);
      expect(response.body).toEqual({ error: "Unable to load jobs from Google Sheets" });
    }
  });
});
