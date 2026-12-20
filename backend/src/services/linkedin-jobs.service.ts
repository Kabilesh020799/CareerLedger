import { z } from "zod";
import { searchApiConfig } from "../config/searchapi";
import { isHttpOrHttpsUrl } from "../validators/http-url.validator";
import { maxLinkedInJobsPage, type LinkedInJobsQuery } from "../validators/linkedin-jobs.validator";

const searchUrl = "https://www.searchapi.io/api/v1/search";
const timeoutMs = 20_000;

const text = z.string().trim().nullish().transform((value) => value || null);
const searchResponse = z.object({
  jobs: z.array(z.object({
    job_id: z.coerce.string(),
    title: z.string(),
    company_name: text,
    location: text,
    date: text,
    posted_at: text,
    link: text,
  })).default([]),
  pagination: z.object({ next: z.string().nullish() }).nullish(),
});

/** Searches LinkedIn postings, or returns null when the account may not use the paid provider. */
export async function searchLinkedInJobs(
  accountEmail: string,
  { q, location, postedWithin, page }: LinkedInJobsQuery,
  config = searchApiConfig,
) {
  const allowed = config.allowedAccountEmails.has(accountEmail.trim().toLocaleLowerCase("en-US"));
  if (!config.apiKey || !allowed) return null;

  const params = new URLSearchParams({ engine: "linkedin_jobs", q, page: String(page) });
  if (location) params.set("location", location);
  if (postedWithin) params.set("time_period", `last_${postedWithin}`);
  const response = await fetch(`${searchUrl}?${params}`, {
    headers: { Authorization: `Bearer ${config.apiKey}` },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error(`SearchApi responded with status ${response.status}`);

  const { jobs, pagination } = searchResponse.parse(await response.json());
  return {
    jobs: jobs.map((job) => ({
      id: job.job_id,
      title: job.title,
      company: job.company_name,
      location: job.location,
      postedOn: job.date,
      postedAgo: job.posted_at,
      url: job.link && isHttpOrHttpsUrl(job.link) ? job.link : null,
    })),
    page,
    hasNextPage: Boolean(pagination?.next) && page < maxLinkedInJobsPage,
  };
}
