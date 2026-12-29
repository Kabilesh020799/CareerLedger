import { describe, expect, it } from "vitest";
import { findPostedDate, parsePostedDate } from "./job-posted-date";

const exact = (day: string) => ({ day, approximate: false });
const about = (day: string) => ({ day, approximate: true });

describe("findPostedDate", () => {
  it.each([
    ["Location: Toronto, ON (Full-time, posted Dec 21, 2026).", exact("2026-12-21")],
    ["Toronto, ON (posted Dec 22, 2026, closes Jan 22, 2027).", exact("2026-12-22")],
    ["Posted 1 hour ago (2026-12-08). R&D of engines.", exact("2026-12-08")],
    ["Date posted: 5 January 2026", exact("2026-01-05")],
    ["Posted 20 hours ago. Design and develop.", about("2026-12-23")],
    ["Ottawa, ON (posted ~6 days ago).", about("2026-12-17")],
    ["Posted 4 weeks ago", about("2026-11-25")],
    ["Contract via Kelly, posted on Levels.fyi. Later posted on Dec 14, 2026.", exact("2026-12-14")],
  ])("reads %j", (description, expected) => {
    expect(findPostedDate(description, "2026-12-23")).toEqual(expected);
  });

  it.each([
    "",
    "Application deadline: Nov 30, 2026",
    "Company (posted via scalr) building tools",
    "Reposted Dec 21, 2026",
    "Re-posted 2 days ago",
    "Posted Feb 30, 2026",
  ])("finds no posting date in %j", (description) => {
    expect(findPostedDate(description, "2026-12-23")).toBeNull();
  });
});

describe("parsePostedDate", () => {
  it("reads month-first spreadsheet dates for posting days and relative ages", () => {
    expect(parsePostedDate("12/20/2026", null)).toEqual(exact("2026-12-20"));
    expect(parsePostedDate("2 days ago", "1/2/2026 10:30")).toEqual(about("2025-12-31"));
    expect(parsePostedDate("2/29/2026", null)).toBeNull();
  });

  it("counts back across a year boundary and needs the day found for relative ages", () => {
    expect(parsePostedDate("3 days ago", "2026-01-01")).toEqual(about("2025-12-29"));
    expect(parsePostedDate("3 days ago", null)).toBeNull();
    expect(parsePostedDate("2026-12-20", null)).toEqual(exact("2026-12-20"));
  });
});
