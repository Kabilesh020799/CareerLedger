import "dotenv/config";
import { parseAllowedAccountEmails } from "./openai";

/** Optional server-side settings for LinkedIn job search through SearchApi. */
export const searchApiConfig = {
  apiKey: process.env.SEARCHAPI_API_KEY?.trim() ?? "",
  allowedAccountEmails: parseAllowedAccountEmails(
    process.env.SEARCHAPI_ALLOWED_ACCOUNT_EMAILS,
  ),
};
