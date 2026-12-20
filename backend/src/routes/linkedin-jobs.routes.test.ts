import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";
import { requireAuth } from "../middleware/require-auth";

const providerFetch = vi.fn<typeof fetch>();
const app = express();
app.use((req, _res, next) => {
  const email = req.header("x-test-email");
  if (email) req.user = { id: "user", email } as Express.User;
  req.isAuthenticated = (() => Boolean(email)) as typeof req.isAuthenticated;
  next();
});

beforeAll(async () => {
  vi.stubEnv("SEARCHAPI_API_KEY", "test-key");
  vi.stubEnv("SEARCHAPI_ALLOWED_ACCOUNT_EMAILS", "Owner@example.invalid");
  const { linkedInJobsRouter } = await import("./linkedin-jobs.routes");
  app.use("/api/linkedin-jobs", requireAuth, linkedInJobsRouter);
});

beforeEach(() => {
  providerFetch.mockReset();
  vi.stubGlobal("fetch", providerFetch);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const search = (query: Record<string, string>, email = "owner@example.invalid") =>
  request(app).get("/api/linkedin-jobs").query(query).set("x-test-email", email);

describe("GET /api/linkedin-jobs", () => {
  it("returns postings for an allowed account and keeps the key out of the URL", async () => {
    providerFetch.mockResolvedValueOnce(Response.json({
      jobs: [
        { job_id: "1", title: "Engineer", company_name: "Example", location: "Halifax", date: "2026-12-01", posted_at: "1 day ago", link: "https://www.linkedin.com/jobs/view/1" },
        { job_id: "2", title: "Designer", link: "javascript:alert(1)" },
      ],
      pagination: { current: 2, next: "https://www.linkedin.com/next" },
    }));

    const response = await search({ q: " software engineer ", location: "Canada", postedWithin: "week", page: "2" });

    expect(response.status).toBe(200);
    expect(response.headers["cache-control"]).toBe("private, no-store");
    expect(response.body).toEqual({
      jobs: [
        { id: "1", title: "Engineer", company: "Example", location: "Halifax", postedOn: "2026-12-01", postedAgo: "1 day ago", url: "https://www.linkedin.com/jobs/view/1" },
        { id: "2", title: "Designer", company: null, location: null, postedOn: null, postedAgo: null, url: null },
      ],
      page: 2,
      hasNextPage: true,
    });
    const [url, init] = providerFetch.mock.calls[0]!;
    expect(Object.fromEntries(new URL(String(url)).searchParams)).toEqual({
      engine: "linkedin_jobs", q: "software engineer", location: "Canada", time_period: "last_week", page: "2",
    });
    expect(init?.headers).toEqual({ Authorization: "Bearer test-key" });
  });

  it("treats a response without postings as an empty last page", async () => {
    providerFetch.mockResolvedValueOnce(Response.json({}));
    const response = await search({ q: "nothing" });
    expect(response.body).toEqual({ jobs: [], page: 1, hasNextPage: false });
  });

  it("does not offer a page beyond the provider limit", async () => {
    providerFetch.mockResolvedValueOnce(Response.json({ jobs: [], pagination: { next: "https://www.linkedin.com/next" } }));
    const response = await search({ q: "engineer", page: "95" });
    expect(response.body.hasNextPage).toBe(false);
  });

  it("does not spend a search on visitors, other accounts, or invalid queries", async () => {
    await request(app).get("/api/linkedin-jobs").query({ q: "engineer" }).expect(401);
    await search({ q: "engineer" }, "other@example.invalid").expect(404);
    await search({ q: " " }).expect(400);
    await search({ q: "engineer", page: "96" }).expect(400);
    await search({ q: "engineer", postedWithin: "year" }).expect(400);
    expect(providerFetch).not.toHaveBeenCalled();
  });

  it("hides provider details when a search fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    providerFetch.mockResolvedValueOnce(Response.json({ error: "Invalid API key." }, { status: 401 }));
    providerFetch.mockResolvedValueOnce(Response.json({ jobs: "unexpected" }));
    providerFetch.mockRejectedValueOnce(new Error("timeout"));

    for (const attempt of [1, 2, 3]) {
      const response = await search({ q: "engineer" });
      expect(response.status, `attempt ${attempt}`).toBe(502);
      expect(response.body).toEqual({ error: "Unable to search LinkedIn jobs" });
    }
    expect(log.mock.calls.flat().join(" ")).not.toContain("test-key");
  });
});
