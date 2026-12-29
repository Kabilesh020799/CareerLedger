import type { JWT } from "google-auth-library";
import { z } from "zod";
import { createSheetsClient, googleSheetsConfig, sheetsReadOnlyScope, spreadsheetUrl } from "./google-sheets-auth";
import { findPostedDate, parsePostedDate } from "./job-posted-date";

/** Header names accepted for each job field, compared case-insensitively. */
const columnAliases = {
  dateFound: ["date found", "date added"],
  company: ["company"],
  role: ["role"],
  location: ["location", "location & mode"],
  sourceUrl: ["source url"],
  postedOn: ["date posted", "posted date", "posting date", "posted on", "posted"],
  description: ["job description"],
} as const;
type JobField = keyof typeof columnAliases | "fitScore";
/** Matches "Fit Score", "Fit Score (1–5)" and similar headers. */
const fitScoreHeader = /^fit score\b/;

const gridCell = z.object({
  formattedValue: z.string().optional(),
  hyperlink: z.string().optional(),
}).loose();
const spreadsheet = z.object({
  sheets: z.array(z.object({
    properties: z.object({
      sheetId: z.number().int(),
      title: z.string(),
      sheetType: z.string().optional(),
      hidden: z.boolean().optional(),
    }),
    data: z.array(z.object({
      rowData: z.array(z.object({ values: z.array(gridCell).default([]) }).loose()).default([]),
    }).loose()).default([]),
  })).default([]),
});
type GridCell = z.infer<typeof gridCell>;

const spreadsheetFields = [
  "sheets.properties(sheetId,title,sheetType,hidden)",
  "sheets.data.rowData.values(formattedValue,hyperlink)",
].join(",");
let client: JWT | undefined;

/** Read-only posting from one row of a spreadsheet tab. */
export type ScanJob = {
  row: number;
  company: string;
  role: string;
  dateFound: string | null;
  /** Day the posting went live (`YYYY-MM-DD`), when the row states one. */
  postedOn: string | null;
  /** Whether `postedOn` was worked out from wording such as "2 days ago". */
  postedOnApproximate: boolean;
  location: string | null;
  sourceUrl: string | null;
  /** Fit score from 0 to 5 when the tab has a Fit Score column and the row has a number. */
  fitScore: number | null;
};

/** A spreadsheet tab that holds job rows, in sheet order. */
export type ScanTab = { id: number; title: string; jobs: ScanJob[] };

function text(cell: GridCell | undefined) {
  return cell?.formattedValue?.trim() ?? "";
}

function fitScore(value: string) {
  if (!value) return null;
  const score = Number(value);
  return Number.isFinite(score) && score >= 0 && score <= 5 ? score : null;
}

function sourceUrl(value: string) {
  if (!/^https?:\/\//i.test(value)) return null;
  const url = URL.parse(value);
  return url && !url.username && !url.password ? url.href : null;
}

/** Maps job fields to column positions, or returns null when the tab is not a job list. */
function columnsFor(header: GridCell[]) {
  const names = header.map((cell) => text(cell).toLowerCase());
  const columns = {} as Record<JobField, number>;
  for (const field of Object.keys(columnAliases) as (keyof typeof columnAliases)[]) {
    columns[field] = names.findIndex((name) => (columnAliases[field] as readonly string[]).includes(name));
  }
  columns.fitScore = names.findIndex((name) => fitScoreHeader.test(name));
  return columns.company >= 0 && columns.role >= 0 ? columns : null;
}

/**
 * Converts a Sheets `spreadsheets.get` payload into job tabs. Only visible grid
 * tabs whose header row names Company and Role columns are kept; chart and
 * dashboard tabs are skipped. Rows keep sheet order, and incomplete rows are dropped.
 */
export function parseScanTabs(payload: unknown): ScanTab[] {
  return spreadsheet.parse(payload).sheets.flatMap(({ properties, data }) => {
    if (properties.hidden || (properties.sheetType && properties.sheetType !== "GRID")) return [];
    const [header, ...rows] = data[0]?.rowData ?? [];
    const columns = header && columnsFor(header.values);
    if (!columns) return [];

    const at = (cells: GridCell[], field: JobField) => (columns[field] >= 0 ? cells[columns[field]] : undefined);
    const jobs = rows.flatMap(({ values }, index) => {
      const company = text(at(values, "company"));
      const role = text(at(values, "role"));
      if (!company || !role) return [];
      const link = at(values, "sourceUrl");
      const dateFound = text(at(values, "dateFound")) || null;
      const posted = parsePostedDate(text(at(values, "postedOn")), dateFound)
        ?? findPostedDate(text(at(values, "description")), dateFound);
      return [{
        row: index + 2,
        company,
        role,
        dateFound,
        postedOn: posted?.day ?? null,
        postedOnApproximate: posted?.approximate ?? false,
        location: text(at(values, "location")) || null,
        sourceUrl: sourceUrl(link?.hyperlink?.trim() || text(link)),
        fitScore: fitScore(text(at(values, "fitScore"))),
      }];
    });
    return [{ id: properties.sheetId, title: properties.title, jobs }];
  });
}

/** Reads the configured spreadsheet only for its designated CareerLedger account. */
export async function listScanTabs(userId: string) {
  const config = googleSheetsConfig();
  if (!config || userId !== config.ownerId) return null;

  client ??= createSheetsClient(config.serviceAccount, sheetsReadOnlyScope);
  const { data } = await client.request<unknown>({
    url: spreadsheetUrl(config.spreadsheetId),
    params: { includeGridData: true, fields: spreadsheetFields },
    timeout: 8_000,
  });
  return parseScanTabs(data);
}
