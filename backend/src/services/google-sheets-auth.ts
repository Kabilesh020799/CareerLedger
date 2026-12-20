import { JWT } from "google-auth-library";
import { z } from "zod";

export const sheetsReadOnlyScope = "https://www.googleapis.com/auth/spreadsheets.readonly";
export const sheetsReadWriteScope = "https://www.googleapis.com/auth/spreadsheets";

const credentials = z.object({
  type: z.literal("service_account"),
  client_email: z.email(),
  private_key: z.string().min(1),
});

/** Spreadsheet and account shared by Job Scan and the application sheet. */
export function googleSheetsConfig() {
  const spreadsheetId = process.env.JOB_SCAN_SPREADSHEET_ID?.trim();
  const ownerId = process.env.JOB_SCAN_USER_ID?.trim();
  const serviceAccount = process.env.JOB_SCAN_GOOGLE_CREDENTIALS_BASE64?.trim();
  return spreadsheetId && ownerId && serviceAccount ? { spreadsheetId, ownerId, serviceAccount } : null;
}

/** Builds a service-account client from the base64-encoded key JSON for one OAuth scope. */
export function createSheetsClient(serviceAccount: string, scope: string) {
  const account = credentials.parse(JSON.parse(Buffer.from(serviceAccount, "base64").toString("utf8")));
  return new JWT({ email: account.client_email, key: account.private_key, scopes: [scope] });
}

export function spreadsheetUrl(spreadsheetId: string, path = "") {
  return `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}${path}`;
}
