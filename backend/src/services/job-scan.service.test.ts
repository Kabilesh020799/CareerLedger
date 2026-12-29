import { describe, expect, it } from "vitest";
import { parseScanTabs } from "./job-scan.service";

const header = ["Date Found", "Company", "Role", "Location", "Source URL"];

function grid(sheetId: number, title: string, rows: (string | { text: string; link: string })[][]) {
  return {
    properties: { sheetId, title, sheetType: "GRID" },
    data: [{ rowData: rows.map((cells) => ({ values: cells.map((cell) => typeof cell === "string"
      ? { formattedValue: cell }
      : { formattedValue: cell.text, hyperlink: cell.link }) })) }],
  };
}

describe("parseScanTabs", () => {
  it("accepts an empty spreadsheet, an empty tab and a tab with only its headers", () => {
    expect(parseScanTabs({})).toEqual([]);
    expect(parseScanTabs({ sheets: [grid(1, "Empty", [])] })).toEqual([]);
    expect(parseScanTabs({ sheets: [grid(1, "Feed", [header])] })).toEqual([{ id: 1, title: "Feed", jobs: [] }]);
  });

  it("keeps rows in sheet order and omits source links that cannot be safely opened", () => {
    const rows = [
      header,
      ["2026-12-02", "Acme", "Developer", "Halifax", "https://example.invalid/jobs/1"],
      ["2026-12-01", "Acme", "Designer", "", "https://user:pass@example.invalid"],
      ["2026-12-01", "Acme", "Engineer", "", "https://"],
      ["2026-12-01", "Acme", "Linked", "", { text: "View Listing", link: "https://example.invalid/jobs/2" }],
    ];
    const [tab] = parseScanTabs({ sheets: [grid(1, "Feed", rows)] });
    expect(tab.jobs.map(({ role, sourceUrl }) => [role, sourceUrl])).toEqual([
      ["Developer", "https://example.invalid/jobs/1"],
      ["Designer", null],
      ["Engineer", null],
      ["Linked", "https://example.invalid/jobs/2"],
    ]);
  });

  it("matches columns by header name and reads fit scores between 0 and 5", () => {
    const rows = [
      ["Role", "fit score (1–5)", "Company", "Date Added", "Location & Mode"],
      ["Developer", "4.5", "Acme", "2026-11-29", "Remote"],
      ["Tester", "not rated", "Acme", "", ""],
      ["Lead", "-1", "Acme", "", ""],
    ];
    const [tab] = parseScanTabs({ sheets: [grid(1, "Tracker", rows)] });
    expect(tab.jobs).toEqual([
      { row: 2, role: "Developer", company: "Acme", dateFound: "2026-11-29", postedOn: null, postedOnApproximate: false, location: "Remote", sourceUrl: null, fitScore: 4.5 },
      { row: 3, role: "Tester", company: "Acme", dateFound: null, postedOn: null, postedOnApproximate: false, location: null, sourceUrl: null, fitScore: null },
      { row: 4, role: "Lead", company: "Acme", dateFound: null, postedOn: null, postedOnApproximate: false, location: null, sourceUrl: null, fitScore: null },
    ]);
  });

  it("prefers a posting date column and falls back to the job description", () => {
    const rows = [
      ["Date Found", "Company", "Role", "Date Posted", "Job Description"],
      ["2026-12-23", "Acme", "Column", "2026-12-20", "Posted Dec 1, 2026."],
      ["2026-12-23", "Acme", "Description", "", "Remote (posted ~2 days ago)."],
      ["2026-12-23", "Acme", "Neither", "unknown", "Apply by Jan 5, 2027."],
    ];
    const [tab] = parseScanTabs({ sheets: [grid(1, "Feed", rows)] });
    expect(tab.jobs.map((job) => [job.role, job.postedOn, job.postedOnApproximate])).toEqual([
      ["Column", "2026-12-20", false],
      ["Description", "2026-12-21", true],
      ["Neither", null, false],
    ]);
  });
});
